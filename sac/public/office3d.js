// Văn phòng AI 3D của SAC (Three.js qua CDN, chỉ code, không tốn phí).
// Mỗi trưởng phòng là một nhân vật low-poly màu theo phòng: ngồi gõ máy ở bàn, đi sang bàn người được hỏi khi bàn giao, vào phòng họp khi giao ban.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const W = 44, D = 28; // kích thước sàn (đơn vị thế giới)
const toWorld = ([px, py]) => new THREE.Vector3((px / 100 - 0.5) * W, 0, (py / 100 - 0.5) * D);

function textTexture(text, { bg = "#1f2937", fg = "#fff", w = 512, h = 96, font = "bold 44px Segoe UI, Arial" } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; }

function plant(x, z) {
  const g = new THREE.Group();
  g.add(box(0.7, 0.8, 0.7, mat("#f3f4f6"), 0, 0.4, 0));
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), mat("#22a447", { flatShading: true }));
  leaves.position.y = 1.7; leaves.castShadow = true; g.add(leaves);
  g.position.set(x, 0, z); return g;
}

function person(color, female) {
  const g = new THREE.Group(), skin = mat("#f2c9a0"), hairM = mat(female ? "#3b2416" : "#151515"), pants = mat("#1f2a44");
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.add(box(0.28, 0.8, 0.3, pants, 0, -0.4, 0)); legR.add(box(0.28, 0.8, 0.3, pants, 0, -0.4, 0));
  legL.position.set(-0.18, 0.85, 0); legR.position.set(0.18, 0.85, 0);
  const body = box(0.8, 0.9, 0.5, mat(color), 0, 1.3, 0);
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.add(box(0.2, 0.75, 0.22, mat(color), 0, -0.35, 0)); armR.add(box(0.2, 0.75, 0.22, mat(color), 0, -0.35, 0));
  armL.position.set(-0.52, 1.7, 0); armR.position.set(0.52, 1.7, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), skin); head.position.y = 2.1; head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.39, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hairM); hair.position.y = 2.14;
  g.add(legL, legR, body, armL, armR, head, hair);
  if (female) g.add(box(0.7, 0.6, 0.2, hairM, 0, 1.9, -0.25));
  g.userData = { legL, legR, armL, armR };
  return g;
}

export function createOffice(el, { desks, colors, people, deptName }) {
  el.innerHTML = "";
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  if (!el.clientWidth || !el.clientHeight) throw new Error("Khung 3D chưa có kích thước");
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
  renderer.setSize(el.clientWidth, el.clientHeight, false); renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; el.appendChild(renderer.domElement);
  const labels = document.createElement("div"); labels.className = "o3-labels"; el.appendChild(labels);

  const scene = new THREE.Scene(); scene.background = new THREE.Color("#eef1f5");
  const aspect = el.clientWidth / el.clientHeight, S = 17;
  const cam = new THREE.OrthographicCamera(-S * aspect, S * aspect, S, -S, 0.1, 500);
  const HOME_CAM = new THREE.Vector3(30, 32, 30); cam.position.copy(HOME_CAM); cam.zoom = 1.1; cam.updateProjectionMatrix();
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.3; controls.minZoom = 0.6; controls.maxZoom = 4; controls.autoRotateSpeed = 0.6;

  scene.add(new THREE.HemisphereLight("#ffffff", "#b8c2d6", 1.6));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6); sun.position.set(20, 40, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 }); scene.add(sun);

  // Sàn, tường kính, cây, sảnh, pantry, phòng họp
  scene.add(box(W + 2, 0.4, D + 2, mat("#e5e7eb"), 0, -0.2, 0));
  const glass = new THREE.MeshStandardMaterial({ color: "#a9c7e8", transparent: true, opacity: 0.25, roughness: 0.1 });
  scene.add(box(W + 2, 3, 0.1, glass, 0, 1.5, -D / 2 - 1), box(0.1, 3, D + 2, glass, -W / 2 - 1, 1.5, 0));
  scene.add(box(W + 2, 0.15, 0.15, mat("#111827"), 0, 3, -D / 2 - 1), box(0.15, 0.15, D + 2, mat("#111827"), -W / 2 - 1, 3, 0));
  for (let i = 0; i < 9; i++) scene.add(plant(-W / 2 + 2 + i * 5.2, -D / 2 - 2.2));
  [[-W / 2 + 1, 4], [W / 2 - 1, -D / 2 + 6], [W / 2 - 1, 0], [-3, D / 2 - 1]].forEach(([x, z]) => scene.add(plant(x, z)));
  // Biển SAC ở sảnh
  const sign = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 0.3), [mat("#111827"), mat("#111827"), mat("#111827"), mat("#111827"),
    new THREE.MeshStandardMaterial({ map: textTexture("SAC 2.0 · AI OS", { bg: "#ee4d2d", font: "bold 56px Segoe UI, Arial" }) }), mat("#111827")]);
  sign.position.set(W / 2 - 6, 1.6, -D / 2 + 1); sign.castShadow = true; scene.add(sign);
  scene.add(box(5, 1, 1.4, mat("#f5f5f4"), W / 2 - 6, 0.5, -D / 2 + 3.2)); // quầy lễ tân
  // Pantry góc trái trên
  const pz = toWorld([7, 16]);
  scene.add(box(4, 1, 1.2, mat("#d6b98c"), pz.x, 0.5, pz.z - 1.5), box(0.8, 1.8, 0.8, mat("#60a5fa"), pz.x + 2.6, 0.9, pz.z - 1.5));
  scene.add(box(3, 0.6, 1.2, mat("#374151"), pz.x, 0.3, pz.z + 1.5));
  // Phòng họp góc phải dưới
  const mz = toWorld([88, 84]);
  scene.add(box(6, 0.15, 3, mat("#6b4f3a"), mz.x, 1, mz.z), box(0.3, 1, 0.3, mat("#111"), mz.x, 0.5, mz.z));
  scene.add(box(0.1, 2.4, 8, glass, mz.x - 4.5, 1.2, mz.z), box(9, 2.4, 0.1, glass, mz.x, 1.2, mz.z - 4));
  const floorTag = (text, x, z, rot = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshStandardMaterial({ map: textTexture(text) })); m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.02, z); scene.add(m); };
  floorTag("PHÒNG HỌP", mz.x, mz.z + 3.2); floorTag("PANTRY", pz.x, pz.z + 3); floorTag("SẢNH", W / 2 - 6, -D / 2 + 5.2);

  // Bàn từng phòng
  const deskObj = {}, people3 = {};
  Object.entries(desks).forEach(([code, pct], i) => {
    const p = toWorld(pct), col = colors[code] || "#2fa8ff";
    const g = new THREE.Group(); g.position.copy(p);
    g.add(box(2.6, 0.12, 1.3, mat("#f8fafc"), 0, 1.1, 0), box(0.1, 1.1, 1.2, mat("#9ca3af"), -1.2, 0.55, 0), box(0.1, 1.1, 1.2, mat("#9ca3af"), 1.2, 0.55, 0));
    const screen = new THREE.MeshStandardMaterial({ color: "#1e293b", emissive: new THREE.Color(col), emissiveIntensity: 0 });
    g.add(box(1.1, 0.7, 0.08, mat("#111827"), 0, 1.6, -0.4)); const scr = box(1, 0.6, 0.02, screen, 0, 1.6, -0.35); g.add(scr);
    g.add(box(0.8, 0.12, 0.8, mat("#111827"), 0, 0.6, 1.2), box(0.8, 0.9, 0.12, mat("#111827"), 0, 1.05, 1.6)); // ghế
    g.add(box(0.12, 0.6, 1.4, glass, 1.6, 1.4, 0));
    scene.add(g);
    const no = code === "CEO" ? "CEO" : "P." + String(i).padStart(2, "0");
    floorTag(`${no} ${String(deptName(code)).toUpperCase()}`, p.x, p.z + 3.1);
    deskObj[code] = { screen, seat: new THREE.Vector3(p.x, 0, p.z + 1.25) };
    const v = people[code] || {}, man = person(col, !!v.female);
    man.position.copy(deskObj[code].seat); man.rotation.y = Math.PI; scene.add(man);
    const lb = document.createElement("div"); lb.className = "o3-lb"; lb.style.setProperty("--c", col);
    lb.innerHTML = `<div class="o3-task"></div><div class="o3-name">● ${v.label || code}</div>`; labels.appendChild(lb);
    people3[code] = { obj: man, lb, path: null, busy: false, talk: null, sit: true };
  });

  // Di chuyển: tween đơn giản theo đường thẳng, tốc độ cố định.
  const SPEED = 6; // đơn vị/giây
  // Lối đi: 3 hành lang ngang (trên, giữa, dưới) và 4 lối dọc giữa các dãy bàn; nhân vật không đi xuyên bàn.
  const AISLES = [-5, 4.6, 13], CORR = [-12.6, -4.2, 4.2, 12.6];
  const aisleOf = (v) => (v.z < -3 ? AISLES[0] : v.z < 7 || v.x > 12 ? AISLES[1] : AISLES[2]);
  function route(a, b) {
    const za = aisleOf(a), zb = aisleOf(b), V = (x, z) => new THREE.Vector3(x, 0, z);
    if (za === zb) return [V(a.x, za), V(b.x, zb), b];
    const cx = CORR.reduce((m, x) => (Math.abs(x - (a.x + b.x) / 2) < Math.abs(m - (a.x + b.x) / 2) ? x : m), CORR[0]);
    return [V(a.x, za), V(cx, za), V(cx, zb), V(b.x, zb), b];
  }
  function seg(p, to) {
    const from = p.obj.position.clone(); from.y = 0; const dist = from.distanceTo(to);
    if (dist < 0.05) return Promise.resolve();
    return new Promise((res) => { p.path = { from, to: to.clone(), t0: performance.now(), dur: (dist / SPEED) * 1000, res }; });
  }
  async function walkTo(code, target) {
    const p = people3[code]; if (!p) return;
    const run = (p.run = (p.run || 0) + 1);
    p.sit = false; p.obj.position.y = 0;
    for (const pt of route(p.obj.position, target)) { if (p.run !== run) return; await seg(p, pt); }
  }
  const wave = (c) => { const p = people3[c]; if (p) p.waveUntil = performance.now() + 1200; };
  const seatOf = (c) => deskObj[c].seat;
  const api = {
    async visit(from, to) { if (!deskObj[to] || from === to) return; const s = seatOf(to); await walkTo(from, new THREE.Vector3(s.x + 1.6, 0, s.z)); people3[from].obj.lookAt(people3[to].obj.position.x, 0, people3[to].obj.position.z); wave(from); },
    async home(c) { if (!people3[c]) return; await walkTo(c, seatOf(c)); people3[c].obj.rotation.y = Math.PI; people3[c].sit = true; },
    allHome() { Object.keys(people3).forEach((c) => api.home(c)); },
    async meet(codes) {
      const spots = codes.filter((c) => people3[c]).map((c, i) => [c, new THREE.Vector3(mz.x - 2.5 + (i % 4) * 1.7, 0, mz.z + (i < 4 ? -2 : 2))]);
      await Promise.all(spots.map(([c, v]) => walkTo(c, v).then(() => people3[c].obj.lookAt(mz.x, 0, mz.z))));
    },
    async coffee(c) { if (!people3[c]) return; await walkTo(c, new THREE.Vector3(pz.x + (Math.random() - 0.5) * 3, 0, pz.z)); },
    isHome: (c) => people3[c] && people3[c].obj.position.distanceTo(seatOf(c)) < 0.1,
    bubble(c, text) { const p = people3[c]; if (p) p.talk = text; },
    setBusy(c, on, task) { const p = people3[c]; if (!p) return; p.busy = on; p.task = task || ""; deskObj[c].screen.emissiveIntensity = on ? 0.9 : 0; },
    reset() { cam.position.copy(HOME_CAM); cam.zoom = 1.1; cam.updateProjectionMatrix(); controls.target.set(0, 0, 0); },
    rotate(on) { controls.autoRotate = on; },
    labels(on) { labels.style.display = on ? "" : "none"; },
    dispose() { stop = true; renderer.dispose(); el.innerHTML = ""; },
  };

  let stop = false; const v3 = new THREE.Vector3();
  function frame(now) {
    if (stop) return;
    requestAnimationFrame(frame);
    if (!el.isConnected) { api.dispose(); return; }
    for (const [code, p] of Object.entries(people3)) {
      const u = p.obj.userData, t = now / 1000;
      if (p.path) {
        const k = Math.min(1, (now - p.path.t0) / p.path.dur);
        p.obj.position.lerpVectors(p.path.from, p.path.to, k);
        p.obj.lookAt(p.path.to.x, 0, p.path.to.z);
        const s = Math.sin(t * 12) * 0.6; u.legL.rotation.x = s; u.legR.rotation.x = -s; u.armL.rotation.x = -s; u.armR.rotation.x = s;
        if (k >= 1) { const r = p.path.res; p.path = null; u.legL.rotation.x = u.legR.rotation.x = u.armL.rotation.x = u.armR.rotation.x = 0; r(); }
      } else if (p.sit) {
        u.legL.rotation.x = u.legR.rotation.x = -1.3; p.obj.position.y = -0.25;
        const typing = p.busy ? Math.sin(t * 18 + code.length) * 0.15 : 0;
        u.armL.rotation.x = -1.1 + typing; u.armR.rotation.x = -1.1 - typing;
      }
      if (!p.sit) p.obj.position.y = 0;
      if (!p.path && !p.sit) { // đứng: vẫy tay khi vừa đến, khoa tay khi đang nói
        if (p.waveUntil > now) { u.armR.rotation.z = 2.6 + Math.sin(t * 14) * 0.4; u.armR.rotation.x = 0; }
        else { u.armR.rotation.z = 0; u.armR.rotation.x = p.talk ? -0.6 + Math.sin(t * 6) * 0.35 : 0; }
      } else u.armR.rotation.z = 0;
      const head = p.obj.children[5]; head.rotation.x = p.talk ? Math.sin(t * 9) * 0.12 : 0;
      // Nhãn tên + việc đang làm / lời thoại nổi trên đầu
      v3.copy(p.obj.position); v3.y += 2.9; v3.project(cam);
      const x = (v3.x * 0.5 + 0.5) * el.clientWidth, y = (-v3.y * 0.5 + 0.5) * el.clientHeight;
      p.lb.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      const task = p.talk || (p.busy && p.task ? "⚙ " + p.task : "");
      const tk = p.lb.firstChild; if (tk.textContent !== task) { tk.textContent = task; tk.className = "o3-task" + (p.talk ? " talk" : task ? " on" : ""); }
    }
    controls.update(); renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
  new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const a = w / h; Object.assign(cam, { left: -S * a, right: S * a }); cam.updateProjectionMatrix(); renderer.setSize(w, h, false);
  }).observe(el);
  return api;
}
