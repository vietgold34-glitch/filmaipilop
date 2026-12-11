// Văn phòng AI 3D của SAC (Three.js qua CDN, chỉ code, không tốn phí).
// Mỗi trưởng phòng là một nhân vật low-poly màu theo phòng: ngồi gõ máy ở bàn, đi sang bàn người được hỏi khi bàn giao, vào phòng họp khi giao ban.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const W = 44, D = 28; // kích thước sàn (đơn vị thế giới)
const toWorld = ([px, py]) => new THREE.Vector3((px / 100 - 0.5) * W, 0, (py / 100 - 0.5) * D);

function textTexture(text, { bg = "#1f2937", fg = "#fff", w = 512, h = 96, font = "bold 44px Segoe UI, Arial" } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
function box(w, h, d, m, x = 0, y = 0, z = 0, r = 0) { const b = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; }

function plant(x, z) {
  const g = new THREE.Group(), leaf = mat("#2f9e44", { roughness: 0.6 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.7, 20), mat("#f4f4f5")); pot.position.y = 0.35; pot.castShadow = true; g.add(pot);
  [[0, 1.45, 0, 0.62], [0.3, 1.2, 0.15, 0.45], [-0.28, 1.25, -0.1, 0.45], [0.05, 1.85, 0.05, 0.42]].forEach(([a, b, c, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), leaf); m.position.set(a, b, c); m.castShadow = true; g.add(m); });
  g.position.set(x, 0, z); return g;
}

/** Nhân vật chibi: đầu to có mắt, lông mày, miệng, má hồng, tóc; tay có bàn tay, chân có giày. Mặt nhìn về +z. */
function person(color, female) {
  const g = new THREE.Group(), skin = mat("#f5cfa8", { roughness: 0.55 }), hairM = mat(female ? "#4a2a18" : "#1b1b1f", { roughness: 0.5 });
  const shirt = mat(color, { roughness: 0.6 }), pants = mat("#2b3550"), shoe = mat("#111"), dark = mat("#1a1a1a", { roughness: 0.3 });
  const sph = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; return o; };
  const leg = (x) => { const L = new THREE.Group(); L.position.set(x, 0.55, 0);
    L.add(box(0.22, 0.48, 0.24, pants, 0, -0.24, 0, 0.08), box(0.24, 0.12, 0.34, shoe, 0, -0.5, 0.05, 0.05)); return L; };
  const arm = (x) => { const A = new THREE.Group(); A.position.set(x, 1.12, 0);
    A.add(box(0.18, 0.42, 0.2, shirt, 0, -0.2, 0, 0.08), sph(0.1, skin, 0, -0.46, 0)); return A; };
  const legL = leg(-0.15), legR = leg(0.15), armL = arm(-0.44), armR = arm(0.44);
  const body = box(0.72, 0.66, 0.46, shirt, 0, 0.88, 0, 0.16);
  const collar = box(0.3, 0.08, 0.05, mat("#ffffff"), 0, 1.16, 0.22, 0.02);
  const head = new THREE.Group(); head.position.y = 1.66;
  head.add(sph(0.5, skin, 0, 0, 0, 1, 0.95, 0.95));
  head.add(sph(0.07, dark, -0.17, 0.0, 0.44, 1, 1.25, 0.6), sph(0.07, dark, 0.17, 0.0, 0.44, 1, 1.25, 0.6)); // mắt
  head.add(sph(0.022, mat("#fff"), -0.15, 0.04, 0.485), sph(0.022, mat("#fff"), 0.19, 0.04, 0.485)); // ánh mắt
  head.add(box(0.14, 0.03, 0.03, hairM, -0.17, 0.14, 0.45), box(0.14, 0.03, 0.03, hairM, 0.17, 0.14, 0.45)); // lông mày
  head.add(sph(0.06, mat("#f29b9b"), -0.3, -0.12, 0.38, 1, 0.6, 0.4), sph(0.06, mat("#f29b9b"), 0.3, -0.12, 0.38, 1, 0.6, 0.4)); // má
  const mouth = box(0.12, 0.035, 0.03, mat("#b4483c"), 0, -0.2, 0.46, 0.012); head.add(mouth);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.535, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM); cap.position.y = 0.05; cap.rotation.x = -0.45; head.add(cap);
  head.add(sph(0.18, hairM, -0.16, 0.36, 0.3, 1.3, 0.45, 0.6), sph(0.18, hairM, 0.14, 0.38, 0.3, 1.2, 0.4, 0.6)); // mái
  if (female) { head.add(box(0.95, 0.75, 0.35, hairM, 0, -0.25, -0.2, 0.17), sph(0.16, hairM, 0, 0.35, -0.45)); }
  g.add(legL, legR, body, collar, armL, armR, head);
  g.userData = { legL, legR, armL, armR, head, mouth };
  return g;
}

export function createOffice(el, { desks, colors, people, deptName }) {
  el.innerHTML = "";
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  if (!el.clientWidth || !el.clientHeight) throw new Error("Khung 3D chưa có kích thước");
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setSize(el.clientWidth, el.clientHeight, false); renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; el.appendChild(renderer.domElement);
  const labels = document.createElement("div"); labels.className = "o3-labels"; el.appendChild(labels);

  const scene = new THREE.Scene(); scene.background = new THREE.Color("#eef1f5");
  const aspect = el.clientWidth / el.clientHeight, S = 17;
  const cam = new THREE.OrthographicCamera(-S * aspect, S * aspect, S, -S, 0.1, 500);
  const HOME_CAM = new THREE.Vector3(30, 32, 30); cam.position.copy(HOME_CAM); cam.lookAt(0, 0, 0);
  // Zoom vừa khung: chiếu 4 góc sàn lên màn hình, lấy tỉ lệ để sàn chiếm ~92% khung.
  let FIT = 1;
  function fit() {
    cam.zoom = 1; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let mx = 0, my = 0;
    for (const [x, z] of [[-W / 2 - 1, -D / 2 - 2], [W / 2 + 1, -D / 2 - 2], [-W / 2 - 1, D / 2 + 1], [W / 2 + 1, D / 2 + 1]]) for (const y of [0, 3]) {
      const v = new THREE.Vector3(x, y, z).project(cam); mx = Math.max(mx, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y)); }
    FIT = 0.92 / Math.max(mx, my); cam.zoom = FIT; cam.updateProjectionMatrix();
    if (controls) { controls.minZoom = FIT * 0.85; controls.maxZoom = FIT * 3.5; }
  }
  let controls = null; fit();
  controls = new OrbitControls(cam, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.3; controls.minZoom = FIT * 0.85; controls.maxZoom = FIT * 3.5; controls.autoRotateSpeed = 0.6; controls.enablePan = true;

  scene.add(new THREE.HemisphereLight("#ffffff", "#b8c2d6", 1.6));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6); sun.position.set(20, 40, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -0.0005; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 }); scene.add(sun);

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
  const floorTag = (text, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshStandardMaterial({ map: textTexture(text, { w: 1024, h: 190, font: "bold 88px Segoe UI, Arial" }) })); m.rotation.set(-Math.PI / 2, 0, Math.PI / 4); m.receiveShadow = true; m.position.set(x, 0.02, z); scene.add(m); };
  floorTag("PHÒNG HỌP", mz.x, mz.z + 3.2); floorTag("PANTRY", pz.x, pz.z + 3); floorTag("SẢNH", W / 2 - 6, -D / 2 + 5.2);

  // Bàn từng phòng
  const deskObj = {}, people3 = {};
  Object.entries(desks).forEach(([code, pct], i) => {
    const p = toWorld(pct), col = colors[code] || "#2fa8ff";
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.PI; // nhân viên ngồi sau bàn, mặt nhìn ra phía camera
    const metal = mat("#9aa3b2", { metalness: 0.4, roughness: 0.4 });
    g.add(box(2.6, 0.1, 1.3, mat("#fafafa", { roughness: 0.4 }), 0, 1.1, 0, 0.04));
    for (const sx of [-1.15, 1.15]) for (const sz of [-0.5, 0.5]) g.add(box(0.07, 1.05, 0.07, metal, sx, 0.53, sz));
    g.add(box(0.9, 0.04, 0.3, mat("#2a2f3a"), 0, 1.17, 0.15, 0.015), box(0.22, 0.03, 0.26, mat("#e5e7eb"), 0.75, 1.17, 0.1, 0.01)); // bàn phím, chuột
    const screen = new THREE.MeshStandardMaterial({ color: "#1e293b", emissive: new THREE.Color(col), emissiveIntensity: 0 });
    g.add(box(1.15, 0.72, 0.07, mat("#151a24"), 0, 1.68, -0.4, 0.03), box(0.08, 0.3, 0.06, metal, 0, 1.3, -0.42), box(0.35, 0.03, 0.22, metal, 0, 1.16, -0.42, 0.01));
    const scr = box(1.05, 0.62, 0.02, screen, 0, 1.68, -0.36); g.add(scr);
    const chairM = mat("#20252f", { roughness: 0.7 });
    g.add(box(0.75, 0.12, 0.72, chairM, 0, 0.6, 1.25, 0.05), box(0.72, 0.85, 0.12, chairM, 0, 1.05, 1.62, 0.06), box(0.08, 0.5, 0.08, metal, 0, 0.3, 1.25));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 5), metal).translateY(0.05).translateZ(1.25)); // ghế xoay
    g.add(box(0.12, 0.6, 1.4, glass, 1.6, 1.4, 0));
    scene.add(g);
    const no = code === "CEO" ? "CEO" : "P." + String(i).padStart(2, "0");
    floorTag(`${no} ${String(deptName(code)).toUpperCase()}`, p.x - 1.2, p.z + 3.2);
    deskObj[code] = { screen, seat: new THREE.Vector3(p.x, 0, p.z - 1.25) };
    const v = people[code] || {}, man = person(col, !!v.female);
    man.position.copy(deskObj[code].seat); man.rotation.y = 0; scene.add(man);
    const lb = document.createElement("div"); lb.className = "o3-lb"; lb.style.setProperty("--c", col);
    lb.innerHTML = `<div class="o3-task"></div><div class="o3-name">● ${v.label || code}</div>`; labels.appendChild(lb);
    people3[code] = { obj: man, lb, path: null, busy: false, talk: null, sit: true };
  });

  // Di chuyển: tween đơn giản theo đường thẳng, tốc độ cố định.
  const SPEED = 6; // đơn vị/giây
  // Lối đi: 3 hành lang ngang (trên, giữa, dưới) và 4 lối dọc giữa các dãy bàn; nhân vật không đi xuyên bàn.
  const AISLES = [-12.6, -3.8, 7.4], CORR = [-12.6, -4.2, 4.2, 12.6];
  const aisleOf = (v) => (v.z < -7 ? AISLES[0] : v.z < 3 ? AISLES[1] : AISLES[2]);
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
    async home(c) { if (!people3[c]) return; await walkTo(c, seatOf(c)); people3[c].obj.rotation.y = 0; people3[c].sit = true; },
    allHome() { Object.keys(people3).forEach((c) => api.home(c)); },
    async meet(codes) {
      const spots = codes.filter((c) => people3[c]).map((c, i) => [c, new THREE.Vector3(mz.x - 2.5 + (i % 4) * 1.7, 0, mz.z + (i < 4 ? -2 : 2))]);
      await Promise.all(spots.map(([c, v]) => walkTo(c, v).then(() => people3[c].obj.lookAt(mz.x, 0, mz.z))));
    },
    async coffee(c) { if (!people3[c]) return; await walkTo(c, new THREE.Vector3(pz.x + (Math.random() - 0.5) * 3, 0, pz.z)); },
    isHome: (c) => people3[c] && people3[c].obj.position.distanceTo(seatOf(c)) < 0.1,
    bubble(c, text) { const p = people3[c]; if (p) p.talk = text; },
    setBusy(c, on, task) { const p = people3[c]; if (!p) return; p.busy = on; p.task = task || ""; deskObj[c].screen.emissiveIntensity = on ? 0.9 : 0; },
    reset() { cam.position.copy(HOME_CAM); controls.target.set(0, 0, 0); controls.update(); fit(); },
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
        u.legL.rotation.x = u.legR.rotation.x = -1.4; p.obj.position.y = 0.11;
        const typing = p.busy ? Math.sin(t * 18 + code.length) * 0.15 : 0;
        u.armL.rotation.x = -1.1 + typing; u.armR.rotation.x = -1.1 - typing;
      }
      if (!p.sit) p.obj.position.y = 0;
      if (!p.path && !p.sit) { // đứng: vẫy tay khi vừa đến, khoa tay khi đang nói
        if (p.waveUntil > now) { u.armR.rotation.z = 2.6 + Math.sin(t * 14) * 0.4; u.armR.rotation.x = 0; }
        else { u.armR.rotation.z = 0; u.armR.rotation.x = p.talk ? -0.6 + Math.sin(t * 6) * 0.35 : 0; }
      } else u.armR.rotation.z = 0;
      u.head.rotation.x = p.talk ? Math.sin(t * 9) * 0.1 : 0; u.mouth.scale.y = p.talk ? 1 + Math.abs(Math.sin(t * 16)) * 3 : 1;
      // Nhãn tên + việc đang làm / lời thoại nổi trên đầu
      v3.copy(p.obj.position); v3.y += 2.55; v3.project(cam);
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
    const a = w / h; Object.assign(cam, { left: -S * a, right: S * a }); renderer.setSize(w, h, false); const pos = cam.position.clone(), tg = controls.target.clone(); cam.position.copy(HOME_CAM); cam.lookAt(0, 0, 0); fit(); cam.position.copy(pos); controls.target.copy(tg); controls.update();
  }).observe(el);
  return api;
}
