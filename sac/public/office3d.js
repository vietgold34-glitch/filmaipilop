// Văn phòng AI 3D của SAC (Three.js qua CDN; nhân vật và nội thất dựng bằng Blender, file trong /models, miễn phí).
// Mỗi trưởng phòng là một nhân vật chibi có xương: ngồi gõ máy ở bàn, đi theo lối đi sang bàn người được hỏi,
// vẫy tay, nói; giao ban thì vào phòng họp; xong việc thì ra khu nghỉ (sofa, tivi, quầy cafe, ban công) rồi quay về.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const W = 44, D = 28; // khu bàn làm việc (toạ độ % của DESKS quy về đây)
const toWorld = ([px, py]) => new THREE.Vector3((px / 100 - 0.5) * W, 0, (py / 100 - 0.5) * D);
const X0 = -32, X1 = 23, Z0 = -15, Z1 = 15; // sàn trong nhà; ban công ở x < X0
const V = (x, z) => new THREE.Vector3(x, 0, z);

function signTexture(title, sub) { // biển sảnh: tên lớn + slogan
  const c = document.createElement("canvas"); c.width = 1024; c.height = 380; const g = c.getContext("2d");
  g.fillStyle = "#ee4d2d"; g.fillRect(0, 0, 1024, 380); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "900 150px Segoe UI, Arial"; g.fillText(title, 512, 150); g.font = "italic 600 44px Segoe UI, Arial"; g.fillText(sub, 512, 290);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function twoLine(a, b) { // bảng phòng: tên phòng + tên người phụ trách
  const c = document.createElement("canvas"); c.width = 1024; c.height = 290; const g = c.getContext("2d");
  g.fillStyle = "#1f2937"; g.fillRect(0, 0, 1024, 290); g.textAlign = "center"; g.textBaseline = "middle";
  const fitFont = (t, px, w) => { g.font = `bold ${px}px Segoe UI, Arial`; while (g.measureText(t).width > w && px > 24) g.font = `bold ${(px -= 4)}px Segoe UI, Arial`; };
  g.fillStyle = "#fff"; fitFont(a, 92, 980); g.fillText(a, 512, 95); g.fillStyle = "#fbbf24"; fitFont(b, 80, 980); g.fillText(b, 512, 210);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function textTexture(text, { bg = "#1f2937", fg = "#fff", w = 1024, h = 190, font = "bold 88px Segoe UI, Arial" } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = font; for (let px = parseInt(font.match(/(\d+)px/)[1]); g.measureText(text).width > w - 40 && px > 20; px -= 4) g.font = font.replace(/\d+px/, px + "px"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; }

const loader = new GLTFLoader();
let ASSETS = null;
async function loadAssets() {
  if (ASSETS) return ASSETS;
  const [ch, fu] = await Promise.all([loader.loadAsync("/models/sac-character.glb"), loader.loadAsync("/models/sac-furniture.glb")]);
  return (ASSETS = { ch, fu });
}

export async function createOffice(el, { desks, colors, people, deptName, brand = "VIỆT ANH", slogan = "AI làm việc thật · Hoa hồng về thật", boss = "Việt Anh điều hành" }) {
  const { ch, fu } = await loadAssets();
  el.innerHTML = "";
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  if (!el.clientWidth || !el.clientHeight) throw new Error("Khung 3D chưa có kích thước");
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setSize(el.clientWidth, el.clientHeight, false);
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; el.appendChild(renderer.domElement);
  const labels = document.createElement("div"); labels.className = "o3-labels"; el.appendChild(labels);

  const scene = new THREE.Scene(); scene.background = new THREE.Color("#eef1f5");
  const S = 17, CX = (X0 - 4 + X1) / 2;
  const cam = new THREE.OrthographicCamera(-S, S, S, -S, 0.1, 500);
  const TARGET = new THREE.Vector3(CX, 0, 0), HOME_CAM = new THREE.Vector3(CX + 30, 34, 30);
  let controls = null, FIT = 1;
  function fit() { // zoom để toàn bộ sàn + ban công chiếm ~94% khung
    cam.zoom = 1; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let mx = 0, my = 0;
    for (const [x, z] of [[X0 - 4, Z0 - 2], [X1 + 1, Z0 - 2], [X0 - 4, Z1 + 1], [X1 + 1, Z1 + 1]]) for (const y of [0, 3]) {
      const v = new THREE.Vector3(x, y, z).project(cam); mx = Math.max(mx, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y)); }
    FIT = 0.94 / Math.max(mx, my); cam.zoom = FIT; cam.updateProjectionMatrix();
    if (controls) { controls.minZoom = FIT * 0.85; controls.maxZoom = FIT * 4; }
  }
  function aspectFix() { const a = el.clientWidth / el.clientHeight; Object.assign(cam, { left: -S * a, right: S * a }); }
  aspectFix(); cam.position.copy(HOME_CAM); cam.lookAt(TARGET); fit(); cam.zoom = FIT * 1.3; cam.updateProjectionMatrix(); // mặc định gần hơn một chút, thu nhỏ để xem toàn bộ
  controls = new OrbitControls(cam, renderer.domElement); controls.target.copy(TARGET);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.3; controls.minZoom = FIT * 0.85; controls.maxZoom = FIT * 4; controls.autoRotateSpeed = 0.6;

  scene.add(new THREE.HemisphereLight("#ffffff", "#b8c2d6", 1.5));
  const sun = new THREE.DirectionalLight("#ffffff", 1.7); sun.position.set(CX + 18, 40, 14); sun.target.position.copy(TARGET); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 120 }); scene.add(sun);

  // ---------- Nội thất từ Blender ----------
  const put = (name, x, z, ry = 0) => {
    const src = fu.scene.getObjectByName(name); if (!src) return null;
    const o = src.clone(true); o.position.set(x, 0, z); o.rotation.set(0, ry, 0);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (m.material?.name === "Glass") { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.3; m.castShadow = false; } } });
    scene.add(o); return o;
  };
  // Sàn, sàn gỗ ban công, tường kính phía sau
  scene.add(box(X1 - X0 + 2, 0.4, Z1 - Z0 + 2, mat("#e7e9ee"), (X0 + X1) / 2, -0.2, 0));
  scene.add(box(4, 0.3, Z1 - Z0 + 2, mat("#b98a5e", { roughness: 0.7 }), X0 - 2, -0.15, 0));
  const glass = new THREE.MeshStandardMaterial({ color: "#a9c7e8", transparent: true, opacity: 0.22, roughness: 0.1 });
  scene.add(box(X1 - X0 + 2, 3, 0.1, glass, (X0 + X1) / 2, 1.5, Z0 - 1), box(X1 - X0 + 2, 0.15, 0.15, mat("#111827"), (X0 + X1) / 2, 3, Z0 - 1));
  for (let x = X0 + 3; x < X1; x += 5.5) put("PlantBig", x, Z0 - 2.4);
  // Ban công: lan can kính dọc mép trái, cây chậu
  for (let z = Z0 + 1; z <= Z1 - 1; z += 4) put("Railing", X0 - 4, z, Math.PI / 2);
  put("PlantBig", X0 - 2.5, Z0 + 1); put("PlantSmall", X0 - 2.5, 6); put("PlantBig", X0 - 2.5, Z1 - 1);
  const floorTag = (text, x, z, sub) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, sub ? 1.7 : 1.1), new THREE.MeshStandardMaterial({ map: sub ? twoLine(text, sub) : textTexture(text) })); m.rotation.set(-Math.PI / 2, 0, Math.PI / 4); m.receiveShadow = true; m.position.set(x, 0.026, z); scene.add(m); };

  // ---------- Phân khu màu sàn + vạch kẻ lối đi ----------
  const flat = (x0, z0, x1, z1, y, material) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)), material); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); return m; };
  const zone = (x0, z0, x1, z1, color, opacity = 0.16) => {
    flat(x0, z0, x1, z1, 0.008, new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.9, depthWrite: false }));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.abs(x1 - x0), 0.001, Math.abs(z1 - z0))), new THREE.LineBasicMaterial({ color }));
    edge.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); scene.add(edge);
  };
  const dashTex = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 8; const g = c.getContext("2d"); g.fillStyle = "#f5b301"; g.fillRect(0, 0, 36, 8); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const PATH = new THREE.MeshStandardMaterial({ color: "#b9c3d1", roughness: 0.85 });
  /** Lối đi thẳng (ngang hoặc dọc): nền xám đậm hơn sàn, mép trắng, vạch vàng đứt quãng ở giữa. */
  function walkway(x0, z0, x1, z1, w = 1.5, main = true) {
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0), L = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const band = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? L + w : w, horiz ? w : L + w), PATH); band.rotation.x = -Math.PI / 2; band.position.set(cx, 0.014, cz); band.receiveShadow = true; scene.add(band);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? L + w : 0.06, horiz ? 0.06 : L + w), new THREE.MeshBasicMaterial({ color: "#ffffff" })); e.rotation.x = -Math.PI / 2; e.position.set(cx + (horiz ? 0 : s * w / 2), 0.018, cz + (horiz ? s * w / 2 : 0)); scene.add(e); }
    if (main) { const t = dashTex.clone(); t.needsUpdate = true; t.repeat.set(L / 1.4, 1); const d = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.12), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
      d.rotation.set(-Math.PI / 2, 0, horiz ? 0 : Math.PI / 2); d.position.set(cx, 0.02, cz); scene.add(d); }
  }

  // Khu nghỉ: sofa, tivi, bàn nước, thảm, quầy cafe, tủ lạnh, bình nước
  const LX = -27;
  put("Rug", LX, 2.2); put("Sofa", LX, 0.2); put("Armchair", LX - 3, 2.3, Math.PI / 2); put("CoffeeTable", LX, 2.3); put("TV", LX, 5.2, Math.PI);
  put("CoffeeBar", LX, -9.5); put("Fridge", LX - 3.6, -10.3); put("WaterCooler", LX + 3.4, -10.3); put("PlantSmall", LX + 3.6, 5.5); put("PlantBig", -23.2, 12);
  for (const z of [-8.2, 1.8, 11.6]) put("Partition", -22.6, z, Math.PI / 2);
  floorTag("KHU NGHỈ · CAFE", LX, 8.6); floorTag("BAN CÔNG", X0 - 2, 10);
  const REST = [ // chỗ nghỉ: vị trí, hướng mặt, độ cao ngồi, điểm tiếp cận
    // sofa: vòng qua bên trái sofa rồi vào chỗ ngồi; quầy cafe: từ lối giữa xuống
    { p: V(LX - 0.6, 0.25), ry: 0, y: 0.02, via: [V(LX - 2, -3.8), V(LX - 2, 1.3), V(LX - 0.6, 1.3)] }, { p: V(LX + 0.6, 0.25), ry: 0, y: 0.02, via: [V(LX - 2, -3.8), V(LX - 2, 1.3), V(LX + 0.6, 1.3)] },
    { p: V(LX - 3, 2.3), ry: Math.PI / 2, y: 0.02, via: [V(LX - 2, -3.8), V(LX - 2, 2.3)] },
    { p: V(LX - 0.6, -8.8), ry: Math.PI, y: 0.24, via: [V(LX, -3.8), V(LX, -6.9), V(LX - 0.6, -6.9)] }, { p: V(LX, -8.8), ry: Math.PI, y: 0.24, via: [V(LX, -3.8), V(LX, -6.9)] }, { p: V(LX + 0.6, -8.8), ry: Math.PI, y: 0.24, via: [V(LX, -3.8), V(LX, -6.9), V(LX + 0.6, -6.9)] },
  ];

  // Phòng họp góc phải dưới
  const mz = toWorld([88, 84]);
  put("MeetingTable", mz.x, mz.z); put("Partition", mz.x - 4.5, mz.z + 2, Math.PI / 2); put("Partition", mz.x - 2, mz.z - 4); put("Partition", mz.x + 2, mz.z - 4);
  const MEET = [];
  for (const sx of [-1.2, 0, 1.2]) for (const sz of [-1, 1]) {
    put("Chair", mz.x + sx, mz.z + sz * 1.35, sz < 0 ? 0 : Math.PI);
    MEET.push({ p: V(mz.x + sx, mz.z + sz * 1.35), ry: sz < 0 ? 0 : Math.PI, y: 0.11,
      via: sz < 0 ? [V(mz.x + sx, 7.4)] : [V(mz.x - 2.6, 7.4), V(mz.x - 2.6, 12.3), V(mz.x + sx, 12.3)] });
  }
  floorTag("PHÒNG HỌP", mz.x, mz.z + 3.4);
  // Sảnh + biển SAC
  const sign = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 0.3), [mat("#111827"), mat("#111827"), mat("#111827"), mat("#111827"),
    new THREE.MeshStandardMaterial({ map: signTexture(brand, slogan) }), mat("#111827")]);
  sign.position.set(X1 - 6, 1.6, Z0 + 1); sign.castShadow = true; scene.add(sign);
  scene.add(box(5, 1, 1.4, mat("#f5f5f4", { roughness: 0.4 }), X1 - 6, 0.5, Z0 + 3.2)); put("PlantBig", X1 - 1.5, Z0 + 1.5); put("PlantSmall", X1 - 1.5, 4);
  floorTag("SẢNH", X1 - 6, Z0 + 5.4);

  // ---------- Bàn từng phòng + nhân vật ----------
  const deskObj = {}, people3 = {};
  Object.entries(desks).forEach(([code, pct], i) => {
    const p = toWorld(pct), col = colors[code] || "#2fa8ff";
    const d = put("Desk", p.x, p.z, Math.PI); put("Chair", p.x, p.z - 1.25, 0); // ngồi sau bàn, mặt nhìn ra camera
    for (const sx of [-1.9, 1.9]) put("Partition", p.x + sx, p.z + 0.2, Math.PI / 2);
    zone(p.x - 1.9, p.z - 1.8, p.x + 1.9, p.z + 2.6, col);
    let screen = null;
    d.traverse((m) => { if (m.isMesh && m.material?.name === "Screen") { m.material = m.material.clone(); screen = m.material; } });
    if (screen) { screen.emissive = new THREE.Color(col); screen.emissiveIntensity = 0.05; }
    const no = code === "CEO" ? "CEO" : "P." + String(i).padStart(2, "0");
    const who = String((people[code] || {}).label || "").split(" · ")[0];
    floorTag(code === "CEO" ? "CEO · ĐIỀU HÀNH" : `${no} ${String(deptName(code)).toUpperCase()}`, p.x - 1.2, p.z + 3.4, code === "CEO" ? boss.toUpperCase() : who.toUpperCase());
    deskObj[code] = { screen, seat: { p: V(p.x, p.z - 1.25), ry: 0, y: 0.11 } };
    deskObj[code].seat.via = [V(p.x, p.z < -7 ? -12.6 : p.z < 3 ? -3.8 : 7.4)];

    const v = people[code] || {}, man = SkeletonUtils.clone(ch.scene);
    let mouth = null;
    man.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true;
      if (m.material?.name === "Shirt") { m.material = m.material.clone(); m.material.color.set(col); }
      if (m.material?.name === "Hair" && v.female) { m.material = m.material.clone(); m.material.color.set("#5a3420"); }
      if (!v.female && /^(HairLong|Bun)/.test(m.name)) m.visible = false;
      if (/^Mouth/.test(m.name)) mouth = m;
    });
    scene.add(man);
    const mixer = new THREE.AnimationMixer(man), acts = {};
    for (const c of ch.animations) acts[c.name] = mixer.clipAction(c);
    acts.Wave?.setLoop(THREE.LoopRepeat, 2);
    const lb = document.createElement("div"); lb.className = "o3-lb"; lb.style.setProperty("--c", col);
    lb.innerHTML = `<div class="o3-task"></div>`; labels.appendChild(lb); // tên chỉ ghi ở bảng phòng dưới sàn; trên đầu chỉ hiện lời thoại / việc đang làm
    const P = people3[code] = { obj: man, lb, mixer, acts, mouth, cur: null, path: null, busy: false, talk: null, spot: deskObj[code].seat, seated: true };
    placeAt(P, P.spot);
  });

  function play(p, name, ts = 1) {
    const a = p.acts[name] || p.acts.Idle; a.timeScale = ts;
    if (p.cur === a) return;
    a.reset().fadeIn(0.25).play(); if (p.cur) p.cur.fadeOut(0.25);
    p.cur = a;
  }
  function placeAt(p, s) { p.obj.position.set(s.p.x, s.y, s.p.z); p.obj.rotation.set(0, s.ry, 0); p.seated = true; }

  // ---------- Đi lại theo lối đi ----------
  const SPEED = 5;
  const AISLES = [-12.6, -3.8, 7.4], CORR = [-12.6, -4.2, 4.2, 12.6];
  const aisleOf = (v) => (v.z < -7 ? AISLES[0] : v.z < 3 ? AISLES[1] : AISLES[2]);
  const aisleZ = (v) => aisleOf(v);
  for (const z of AISLES) walkway(X0 + 0.6, z, X1 - 0.6, z, 1.3);            // 3 lối ngang chính
  for (const x of CORR) walkway(x, AISLES[0], x, AISLES[2], 1.3);              // 4 lối dọc nối các lối ngang
  for (const d of Object.values(deskObj)) walkway(d.seat.p.x, d.seat.p.z, d.seat.p.x, d.seat.via[0].z, 0.8, false); // rẽ vào từng bàn
  walkway(LX - 2, -3.8, LX - 2, 2.3, 0.8, false); walkway(LX - 2, 1.3, LX + 0.6, 1.3, 0.8, false); walkway(LX, -3.8, LX, -6.9, 0.8, false); // khu nghỉ
  walkway(mz.x - 2.6, 7.4, mz.x - 2.6, 12.3, 0.8, false); walkway(mz.x - 2.6, 12.3, mz.x + 1.2, 12.3, 0.8, false); // phòng họp
  zone(-31.6, -11.6, -22.9, 7.2, "#c08a52", 0.2); zone(mz.x - 4.4, mz.z - 3.9, X1 - 0.6, Z1 - 0.6, "#64748b", 0.14); zone(X1 - 9.5, Z0 + 0.4, X1 - 0.6, Z0 + 6.4, "#ee4d2d", 0.1);
  function route(a, b) {
    const za = aisleOf(a), zb = aisleOf(b);
    if (za === zb) return [V(a.x, za), V(b.x, zb), b];
    // đổi hành lang: đi qua lối dọc gần nhất (trong khu nghỉ thì đi thẳng vì không có bàn)
    const mid = (a.x + b.x) / 2, cx = Math.min(a.x, b.x) < -22 ? Math.min(a.x, b.x) + 0.01 : CORR.reduce((m, x) => (Math.abs(x - mid) < Math.abs(m - mid) ? x : m), CORR[0]);
    return [V(a.x, za), V(cx, za), V(cx, zb), V(b.x, zb), b];
  }
  function seg(p, to) {
    const from = p.obj.position.clone(); from.y = 0; const dist = from.distanceTo(to);
    if (dist < 0.05) return Promise.resolve();
    return new Promise((res) => { p.path = { from, to: to.clone(), t0: performance.now(), dur: (dist / SPEED) * 1000, res }; });
  }
  async function walkTo(code, target, via) {
    const p = people3[code]; if (!p) return false;
    const run = (p.run = (p.run || 0) + 1);
    if (p.restSpot) { p.restSpot.used = false; p.restSpot = null; }
    p.seated = false; p.obj.position.y = 0;
    const vs = via ? [].concat(via) : [];
    const pts = route(p.obj.position, vs[0] || target); pts.push(...vs.slice(1)); if (vs.length) pts.push(target);
    for (const pt of pts) { if (p.run !== run) return false; await seg(p, pt); }
    return p.run === run;
  }
  async function sitAt(code, s) { const p = people3[code]; if (await walkTo(code, s.p, s.via)) { p.spot = s; placeAt(p, s); } }
  const seatOf = (c) => deskObj[c].seat;
  const atDesk = (c) => people3[c].seated && people3[c].spot === seatOf(c);

  const api = {
    async visit(from, to) {
      if (!deskObj[to] || from === to) return; const s = seatOf(to).p;
      if (await walkTo(from, V(s.x + 1.2, s.z), V(s.x + 1.2, aisleZ(s)))) { const p = people3[from]; p.obj.lookAt(s.x, 0, s.z); p.waveUntil = performance.now() + 1500; }
    },
    async home(c) { if (people3[c]) await sitAt(c, seatOf(c)); },
    allHome() { Object.keys(people3).forEach((c) => api.home(c)); },
    async meet(codes) { await Promise.all(codes.filter((c) => people3[c]).slice(0, MEET.length).map((c, i) => sitAt(c, MEET[i]))); },
    /** Xong việc hoặc rảnh: ra khu nghỉ ngồi sofa / quầy cafe. */
    async rest(c) {
      const p = people3[c]; if (!p) return;
      const free = REST.filter((r) => !r.used); if (!free.length) return;
      const s = free[Math.floor(Math.random() * free.length)]; s.used = true;
      await sitAt(c, s); if (p.spot === s) p.restSpot = s; else s.used = false;
    },
    coffee(c) { return api.rest(c); },
    isHome: (c) => people3[c] && atDesk(c),
    bubble(c, text) { const p = people3[c]; if (p) p.talk = text; },
    setBusy(c, on, task) {
      const p = people3[c]; if (!p) return;
      const was = p.busy; p.busy = on; p.task = task || "";
      if (deskObj[c].screen) deskObj[c].screen.emissiveIntensity = on ? 0.9 : 0.05;
      if (on && !atDesk(c) && !p.talk) api.home(c); // có việc: về bàn
      if (was && !on) setTimeout(() => { if (!p.busy && atDesk(c) && !p.talk) api.rest(c).then(() => setTimeout(() => { if (!p.busy && !p.talk && p.restSpot) api.home(c); }, 25000 + Math.random() * 20000)); }, 1500);
    },
    reset() { cam.position.copy(HOME_CAM); controls.target.copy(TARGET); controls.update(); fit(); cam.zoom = FIT * 1.3; cam.updateProjectionMatrix(); },
    rotate(on) { controls.autoRotate = on; },
    labels(on) { labels.style.display = on ? "" : "none"; },
    dispose() { stop = true; renderer.dispose(); el.innerHTML = ""; },
  };

  // ---------- Vòng vẽ ----------
  let stop = false, last = performance.now(); const v3 = new THREE.Vector3();
  function frame(now) {
    if (stop) return;
    requestAnimationFrame(frame);
    if (!el.isConnected) { api.dispose(); return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now; const t = now / 1000;
    for (const p of Object.values(people3)) {
      if (p.path) {
        const k = Math.min(1, (now - p.path.t0) / p.path.dur);
        p.obj.position.lerpVectors(p.path.from, p.path.to, k);
        p.obj.lookAt(p.path.to.x, 0, p.path.to.z);
        play(p, "Walk", 1.3);
        if (k >= 1) { const r = p.path.res; p.path = null; r(); }
      } else if (p.seated) play(p, "Sit", p.busy && atDesk(Object.keys(people3).find((k) => people3[k] === p)) ? 1 : 0.2);
      else if (p.waveUntil > now) play(p, "Wave");
      else if (p.talk) play(p, "Talk");
      else play(p, "Idle");
      p.mixer.update(dt);
      if (p.mouth) p.mouth.scale.y = p.talk ? 1 + Math.abs(Math.sin(t * 16)) * 2.5 : 1;
      v3.copy(p.obj.position); v3.y = 2.6; v3.project(cam);
      const x = (v3.x * 0.5 + 0.5) * el.clientWidth, y = (-v3.y * 0.5 + 0.5) * el.clientHeight;
      p.lb.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      const task = p.talk || (p.busy && p.task ? "⚙ " + p.task : p.restSpot ? "☕ Nghỉ giải lao" : "");
      const tk = p.lb.firstChild; if (tk.textContent !== task) { tk.textContent = task; tk.className = "o3-task" + (p.talk ? " talk" : p.busy ? " on" : ""); }
    }
    controls.update(); renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
  new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); aspectFix();
    const pos = cam.position.clone(), tg = controls.target.clone(), z0 = cam.zoom / FIT;
    cam.position.copy(HOME_CAM); cam.lookAt(TARGET); fit(); cam.position.copy(pos); controls.target.copy(tg); cam.zoom = FIT * z0; cam.updateProjectionMatrix(); controls.update();
  }).observe(el);
  return api;
}
