// Văn phòng AI 3D của SAC — bố cục theo ảnh mẫu của anh Việt Anh, camera tự do kiểu game.
// Nhân vật và nội thất dựng bằng Blender (public/models/*.glb). Three.js qua CDN, miễn phí.
// Điều khiển: chuột trái xoay, chuột phải hoặc W A S D / mũi tên để di chuyển, cuộn để phóng to, Q/E xoay trái phải.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const X0 = -30, X1 = 30, Z0 = -18, Z1 = 18; // tường bao văn phòng
const V = (x, z) => new THREE.Vector3(x, 0, z);
const FLOW = ["PRODUCT", "MARKET", "CONTENT", "QA", "VIDEO", "AFFILIATE", "SOCIAL", "FINANCE", "CONVERSION"];
const COLS = [-13, -5, 3, 11], ROWS = [-9, -1, 9]; // lưới cubicle 3 hàng x 4
const AISLES = [-13, -5, 4.5, 14], CORR = [-18.5, -9, -1, 7, 16.5];

const cnv = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const fitText = (g, t, px, w, weight = "bold") => { g.font = `${weight} ${px}px Segoe UI, Arial`; while (g.measureText(t).width > w && px > 20) g.font = `${weight} ${(px -= 4)}px Segoe UI, Arial`; };
function plate(a, b, bg = "#1f2937") { // bảng phòng 2 dòng: tên phòng + người phụ trách
  return cnv(1024, b ? 290 : 190, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 1024, 290); g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#fff"; fitText(g, a, 92, 980); g.fillText(a, 512, 95); if (b) { g.fillStyle = "#fbbf24"; fitText(g, b, 80, 980); g.fillText(b, 512, 210); } });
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

export async function createOffice(el, { colors, people, deptName, onPick, brand = "VIỆT ANH", slogan = "AI làm việc thật · Hoa hồng về thật", boss = "Việt Anh điều hành" }) {
  const { ch, fu } = await loadAssets();
  el.innerHTML = "";
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  if (!el.clientWidth || !el.clientHeight) throw new Error("Khung 3D chưa có kích thước");
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.setSize(el.clientWidth, el.clientHeight, false);
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;outline:none";
  el.appendChild(renderer.domElement);
  const labels = document.createElement("div"); labels.className = "o3-labels"; el.appendChild(labels);

  const scene = new THREE.Scene(); scene.background = new THREE.Color("#0b1220");
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // phản chiếu cho sàn bóng

  // ---------- Camera kiểu game ----------
  const cam = new THREE.PerspectiveCamera(38, el.clientWidth / el.clientHeight, 0.5, 400);
  const HOME = { pos: new THREE.Vector3(), target: new THREE.Vector3(0, 0, 1.5) };
  function homeFit() { // lùi camera đủ xa để thấy trọn văn phòng theo tỉ lệ khung
    const vf = THREE.MathUtils.degToRad(cam.fov) / 2, hf = Math.atan(Math.tan(vf) * cam.aspect);
    const d = Math.max((X1 - X0) / 2 / Math.tan(hf), (Z1 - Z0) * 0.62 / Math.tan(vf)) * 1.02;
    HOME.pos.copy(HOME.target).add(new THREE.Vector3(0, 0.78, 0.63).normalize().multiplyScalar(d));
  }
  homeFit(); cam.position.copy(HOME.pos);
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.target.copy(HOME.target);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, screenSpacePanning: false, minDistance: 1.5, maxDistance: 120, maxPolarAngle: Math.PI * 0.47, zoomSpeed: 0.9, rotateSpeed: 0.6, panSpeed: 0.9, autoRotateSpeed: 0.5 });
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.update();
  const keys = new Set();
  const onKey = (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return; const k = e.key.toLowerCase(); if (!"wasdqe".includes(k) && !k.startsWith("arrow")) return; if (e.type === "keydown") { keys.add(k); if (k.startsWith("arrow")) e.preventDefault(); } else keys.delete(k); };
  addEventListener("keydown", onKey); addEventListener("keyup", onKey);
  const clampTarget = () => { controls.target.x = THREE.MathUtils.clamp(controls.target.x, X0 - 4, X1 + 4); controls.target.z = THREE.MathUtils.clamp(controls.target.z, Z0 - 4, Z1 + 4); controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 2); };
  function keyMove(dt) {
    if (!keys.size) return;
    const dist = cam.position.distanceTo(controls.target), sp = Math.max(8, dist * 0.9) * dt;
    const fwd = new THREE.Vector3().subVectors(controls.target, cam.position); fwd.y = 0; fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, cam.up).normalize(), mv = new THREE.Vector3();
    if (keys.has("w") || keys.has("arrowup")) mv.add(fwd); if (keys.has("s") || keys.has("arrowdown")) mv.sub(fwd);
    if (keys.has("d") || keys.has("arrowright")) mv.add(right); if (keys.has("a") || keys.has("arrowleft")) mv.sub(right);
    if (mv.lengthSq()) { mv.normalize().multiplyScalar(sp); cam.position.add(mv); controls.target.add(mv); }
    const rot = (keys.has("q") ? 1 : 0) - (keys.has("e") ? 1 : 0);
    if (rot) { const off = cam.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot * 1.2 * dt); cam.position.copy(controls.target).add(off); }
  }

  // ---------- Ánh sáng ấm + đèn hắt ----------
  scene.add(new THREE.HemisphereLight("#fff8ee", "#c9d2e0", 0.9));
  const sun = new THREE.DirectionalLight("#fff1dc", 1.8); sun.position.set(14, 40, 22); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 30, bottom: -30, far: 120 }); scene.add(sun);
  for (const [x, z] of [[-14, -6], [6, -6], [-14, 10], [6, 10], [24, -10], [24, 10], [-25, -12], [-25, 2]]) { const l = new THREE.PointLight("#ffe2b8", 22, 22, 2); l.position.set(x, 6, z); scene.add(l); }

  // ---------- Sàn, tường ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ color: "#eef1f5", roughness: 0.18, metalness: 0.05, envMapIntensity: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(box(X1 - X0 + 1, 0.6, Z1 - Z0 + 1, mat("#d7dce4"), 0, -0.31, 0));
  const wall = mat("#f8f9fb", { roughness: 0.6 }), wood = mat("#c9955e", { roughness: 0.55 }), glow = new THREE.MeshBasicMaterial({ color: "#ffe7bf" });
  scene.add(box(X1 - X0, 3.4, 0.3, wall, 0, 1.7, Z0 - 0.15), box(X1 - X0, 0.08, 0.1, glow, 0, 3.3, Z0 + 0.06)); // tường sau + đèn hắt
  scene.add(box(0.3, 3.4, Z1 - Z0, wall, X0 - 0.15, 1.7, 0));
  for (let z = Z0 + 0.6; z < Z1; z += 0.7) scene.add(box(0.12, 3.2, 0.35, wood, X0 + 0.1, 1.6, z)); // lam gỗ tường trái
  scene.add(box(0.1, 0.08, Z1 - Z0, glow, X0 + 0.25, 3.3, 0));
  const glassM = new THREE.MeshStandardMaterial({ color: "#bcd8f2", transparent: true, opacity: 0.25, roughness: 0.05 });
  scene.add(box(0.12, 3, Z1 - Z0, glassM, X1 + 0.1, 1.5, 0), box(0.2, 0.12, Z1 - Z0, mat("#9aa3b2"), X1 + 0.1, 3, 0));
  scene.add(box(X1 - X0, 0.5, 0.25, wall, 0, 0.25, Z1 + 0.12)); // tường thấp phía trước để nhìn vào

  // Biển lớn tường sau
  const bigSign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshStandardMaterial({ map: cnv(2048, 384, (g) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 2048, 384); g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#1e3a8a"; fitText(g, `${brand} · AI OFFICE`, 170, 1900, "900"); g.fillText(`${brand} · AI OFFICE`, 1024, 150);
    g.fillStyle = "#334155"; fitText(g, slogan, 84, 1800, "600"); g.fillText(slogan, 1024, 300); }), emissive: "#ffffff", emissiveIntensity: 0.15 }));
  bigSign.position.set(-1, 2, Z0 + 0.02); scene.add(bigSign);

  // ---------- Nội thất từ Blender ----------
  const put = (name, x, z, ry = 0, y = 0, s = 1) => {
    const src = fu.scene.getObjectByName(name); if (!src) return null;
    const o = src.clone(true); o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (m.material?.name === "Glass") { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.28; m.castShadow = false; } } });
    scene.add(o); return o;
  };
  const flat = (x0, z0, x1, z1, y, material) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)), material); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); return m; };
  const tag = (a, b, x, z, w = 4.6) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, b ? w * 0.283 : w * 0.186), new THREE.MeshStandardMaterial({ map: plate(a, b) })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.receiveShadow = true; scene.add(m); };
  const zone = (x0, z0, x1, z1, color, opacity = 0.14) => flat(x0, z0, x1, z1, 0.008, new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.4, depthWrite: false }));

  // Lối đi: nền xám nhạt, mép trắng, vạch vàng đứt quãng
  const dashTex = cnv(64, 8, (g) => { g.fillStyle = "#f5b301"; g.fillRect(0, 0, 36, 8); }); dashTex.wrapS = THREE.RepeatWrapping;
  const PATH = new THREE.MeshStandardMaterial({ color: "#d4dae3", roughness: 0.3, metalness: 0.05 });
  function walkway(x0, z0, x1, z1, w = 1.3, main = true) {
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0), L = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const band = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? L + w : w, horiz ? w : L + w), PATH); band.rotation.x = -Math.PI / 2; band.position.set(cx, 0.012, cz); band.receiveShadow = true; scene.add(band);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? L + w : 0.05, horiz ? 0.05 : L + w), new THREE.MeshBasicMaterial({ color: "#ffffff" })); e.rotation.x = -Math.PI / 2; e.position.set(cx + (horiz ? 0 : s * w / 2), 0.016, cz + (horiz ? s * w / 2 : 0)); scene.add(e); }
    if (main) { const t = dashTex.clone(); t.needsUpdate = true; t.repeat.set(L / 1.4, 1); const d = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.1), new THREE.MeshBasicMaterial({ map: t, transparent: true })); d.rotation.set(-Math.PI / 2, 0, horiz ? 0 : Math.PI / 2); d.position.set(cx, 0.02, cz); scene.add(d); }
  }
  for (const z of AISLES) walkway(-21, z, 17.5, z);
  for (const x of CORR) walkway(x, AISLES[0], x, AISLES[3]);

  // Phòng giám đốc (góc trái trên): sàn gỗ, vách kính, cửa ở lối -13
  flat(X0, Z0, -20, -8, 0.01, mat("#d9b48a", { roughness: 0.45 }));
  put("Partition", -20, -16, Math.PI / 2); put("Partition", -20, -9.9, Math.PI / 2); put("Partition", -28, -8); put("Partition", -24.1, -8);
  const ceoDesk = put("Desk", -25, -15.8); put("Chair", -25, -14.55, Math.PI); put("PlantBig", -28.8, -16.8); put("PlantSmall", -21, -16.8);
  scene.add(box(1.6, 2.2, 0.5, wood, -29.3, 1.1, -12)); // kệ sách
  const motto = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.3), new THREE.MeshStandardMaterial({ map: cnv(1024, 220, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 1024, 220); g.fillStyle = "#1f2937"; g.textAlign = "center"; g.textBaseline = "middle"; fitText(g, "💡 Sáng tạo không giới hạn", 90, 980); g.fillText("💡 Sáng tạo không giới hạn", 512, 110); }) }));
  motto.position.set(-25, 2.1, Z0 + 0.02); scene.add(motto);
  tag("CEO · ĐIỀU HÀNH", boss.toUpperCase(), -25, -11.2);

  // Khu nghỉ (trái giữa): thảm, sofa, bàn tròn, ghế bành, tivi; góc cafe (trái dưới)
  zone(X0 + 0.4, -7, -20.6, 6.5, "#c08a52", 0.16);
  put("Rug", -25, -0.6); put("Sofa", -25, -2.6); put("CoffeeTable", -25, 0.2); put("Armchair", -28.4, 0.4, Math.PI / 2); put("TV", -25, 4.2, Math.PI);
  put("PlantBig", -21.3, -6); put("PlantSmall", -29, -6);
  put("CoffeeBar", -25, 10); put("Fridge", -28.8, 9.4); put("WaterCooler", -21.6, 9.4); put("PlantBig", -29, 16.6); put("PlantBig", -21.4, 16.6);
  tag("KHU NGHỈ · CAFE", null, -25, 6.2, 5);
  const REST = [
    { p: V(-25.6, -2.55), ry: 0, y: 0.02, via: [V(-22.6, 4.5), V(-22.6, -1.2), V(-25.6, -1.2)] },
    { p: V(-24.4, -2.55), ry: 0, y: 0.02, via: [V(-22.6, 4.5), V(-22.6, -1.2), V(-24.4, -1.2)] },
    { p: V(-28.4, 0.4), ry: Math.PI / 2, y: 0.02, via: [V(-27.3, 4.5), V(-27.3, 0.4)] },
    { p: V(-25.6, 10.7), ry: Math.PI, y: 0.24 }, { p: V(-25, 10.7), ry: Math.PI, y: 0.24 }, { p: V(-24.4, 10.7), ry: Math.PI, y: 0.24 },
  ];
  // Bảng thông tin góc trái dưới
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4), new THREE.MeshStandardMaterial({ map: cnv(880, 480, (g) => { g.fillStyle = "#14275e"; g.fillRect(0, 0, 880, 480); g.fillStyle = "#fff"; g.font = "bold 54px Segoe UI, Arial"; g.fillText("🤖 SAC AI", 40, 80); g.font = "40px Segoe UI, Arial"; ["✔ Tìm sản phẩm", "✔ Viết kịch bản", "✔ Làm video", "✔ Ra đơn"].forEach((t, i) => g.fillText(t, 60, 170 + i * 72)); }), emissive: "#14275e", emissiveIntensity: 0.25 }));
  board.position.set(X0 + 0.3, 1.8, 14); board.rotation.y = Math.PI / 2; scene.add(board);

  // Sảnh lễ tân (phải trên) với biển VIỆT ANH
  zone(18.4, Z0 + 0.4, X1 - 0.4, -9.4, "#ee4d2d", 0.08);
  scene.add(box(6, 1.1, 1.3, mat("#ffffff", { roughness: 0.3 }), 24, 0.55, -13.6), box(6, 0.06, 1.4, mat("#f1f5f9"), 24, 1.13, -13.6));
  const recSign = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2), new THREE.MeshStandardMaterial({ map: cnv(1300, 400, (g) => { g.fillStyle = "#c81e1e"; g.fillRect(0, 0, 1300, 400); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; fitText(g, brand, 190, 1200, "900"); g.fillText(brand, 650, 165); fitText(g, "AI SOLUTIONS", 64, 1200, "600"); g.fillText("AI SOLUTIONS", 650, 320); }), emissive: "#c81e1e", emissiveIntensity: 0.2 }));
  recSign.position.set(24, 2.2, Z0 + 0.02); scene.add(recSign);
  put("PlantBig", 19.5, -16.8); put("PlantBig", 28.8, -16.8); put("PlantSmall", 28.8, -10.5);
  tag("SẢNH LỄ TÂN", null, 24, -10.6, 4.4);

  // 2 phòng họp kính (phải giữa, phải dưới)
  const MEET = [], HEAD = [];
  function meetingRoom(cz, z0, z1, doorZ) {
    zone(18.4, z0 + 0.2, X1 - 0.4, z1 - 0.2, "#64748b", 0.1);
    for (const x of [20, 24, 28]) { put("Partition", x, z0); put("Partition", x, z1); }
    for (let z = z0 + 2; z <= z1 - 2 + 0.01; z += 4) if (Math.abs(z - doorZ) > 2.2) put("Partition", 18, z, Math.PI / 2);
    const tb = put("MeetingTable", 24, cz), tw = new THREE.Box3().setFromObject(tb).getSize(new THREE.Vector3()).x || 3.6; tb.scale.x *= 6.4 / tw; // bàn dài đủ 10 ghế
    put("PlantSmall", 24, cz, 0, 0.82, 0.45);
    const nearZ = doorZ > cz ? 1 : -1, farZ = cz - nearZ * 2.7;
    // Ghế giám đốc ở đầu bàn (phía phải), quay mặt vào bàn.
    put("Chair", 28.2, cz, -Math.PI / 2); HEAD.push({ p: V(28.2, cz), ry: -Math.PI / 2, y: 0.11, via: [V(28.2, doorZ)] });
    for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) for (const sz of [-1, 1]) {
      put("Chair", 24 + sx, cz + sz * 1.35, sz < 0 ? 0 : Math.PI);
      MEET.push({ p: V(24 + sx, cz + sz * 1.35), ry: sz < 0 ? 0 : Math.PI, y: 0.11, via: sz === nearZ ? [V(24 + sx, doorZ)] : [V(19.5, doorZ), V(19.5, farZ), V(24 + sx, farZ)] });
    }
    tag("PHÒNG HỌP", null, 24, doorZ > cz ? z1 - 0.9 : z0 + 0.9, 3.6);
  }
  meetingRoom(-1.5, -7, 3, -5);
  meetingRoom(11, 6, 17.6, 14);

  // ---------- Cubicle từng phòng + nhân vật ----------
  const deskObj = {}, people3 = {};
  const codes = ["CEO", ...FLOW.filter((c) => people[c])];
  const slots = []; for (const z of ROWS) for (const x of COLS) slots.push(V(x, z));
  function cubicle(p, col, withPlant = true) {
    const d = put("Desk", p.x, p.z); put("Chair", p.x, p.z + 1.25, Math.PI);
    put("Partition", p.x, p.z - 0.95); for (const sx of [-1.95, 1.95]) put("Partition", p.x + sx, p.z + 0.6, Math.PI / 2);
    if (withPlant) { put("PlantSmall", p.x - 1.05, p.z - 0.35, 0, 1.13, 0.32); put("PlantSmall", p.x + 1.05, p.z - 0.35, 0, 1.13, 0.32); }
    zone(p.x - 1.95, p.z - 0.95, p.x + 1.95, p.z + 2.6, col, 0.12);
    let screen = null; d.traverse((m) => { if (m.isMesh && m.material?.name === "Screen") { m.material = m.material.clone(); screen = m.material; } });
    if (screen) { screen.emissive = new THREE.Color(col); screen.emissiveIntensity = 0.08; }
    return { screen, desk: d };
  }
  // Màn hình máy tính sống: canvas vẽ việc đang làm + kết quả, dán phẳng lên mặt trước màn hình của bàn.
  const monitors = {};
  function monitor(code, desk) {
    desk.updateMatrixWorld(true); let sm = null; desk.traverse((m) => { if (m.isMesh && m.material?.name === "Screen") sm = m; });
    if (!sm) return;
    const bb = new THREE.Box3().setFromObject(sm), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = Math.round(640 * sz.y / Math.max(sz.x, 0.01));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 0.94, sz.y * 0.9), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    pl.position.set(c.x, c.y, bb.max.z + 0.006); pl.userData.code = code; scene.add(pl);
    monitors[code] = { cv, tex, mesh: pl, center: c };
    drawScreen(code, { title: deptName(code), lines: ["Đang chờ việc…"] });
  }
  function wrap(g, t, w) { const out = []; let cur = ""; for (const wd of String(t).split(/\s+/)) { const n = cur ? cur + " " + wd : wd; if (g.measureText(n).width > w && cur) { out.push(cur); cur = wd; } else cur = n; } if (cur) out.push(cur); return out; }
  function drawScreen(code, { title, status, lines = [], on, body }) {
    const m = monitors[code]; if (!m) return; const g = m.cv.getContext("2d"), W = m.cv.width, H = m.cv.height, col = colors[code] || "#2fa8ff";
    g.fillStyle = "#0b1220"; g.fillRect(0, 0, W, H);
    g.fillStyle = col; g.fillRect(0, 0, W, 54); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.font = "bold 30px Segoe UI, Arial"; g.fillText(String(title).slice(0, 34), 16, 28);
    g.fillStyle = on ? "#22c55e" : "#64748b"; g.beginPath(); g.arc(W - 26, 27, 10, 0, 7); g.fill();
    let y = 82; if (status) { g.fillStyle = on ? "#fbbf24" : "#94a3b8"; g.font = "bold 28px Segoe UI, Arial"; for (const l of wrap(g, status, W - 32).slice(0, 2)) { g.fillText(l, 16, y); y += 34; } y += 6; }
    g.font = "24px Segoe UI, Arial";
    if (body) { // chữ đang viết ra: hiện các dòng cuối vừa khung, kèm con trỏ nhấp nháy
      g.font = "23px Consolas, Menlo, monospace"; const room = Math.max(1, Math.floor((H - y - 44) / 28));
      const ws = String(body).split("\n").flatMap((p) => wrap(g, p, W - 32)).slice(-room);
      g.fillStyle = "#a7f3d0"; ws.forEach((l, i) => { g.fillText(l + (i === ws.length - 1 && Math.floor(performance.now() / 450) % 2 ? "▌" : ""), 16, y); y += 28; });
      g.font = "24px Segoe UI, Arial"; y += 4;
    }
    for (const ln of lines) { g.fillStyle = "#dbeafe"; for (const l of wrap(g, ln, W - 32).slice(0, 2)) { if (y > H - 14) break; g.fillText(l, 16, y); y += 30; } y += 4; }
    if (on) { g.fillStyle = col; g.fillRect(0, H - 8, ((performance.now() / 40) % W), 8); }
    m.tex.needsUpdate = true; m.last = { title, status, lines, on, body };
  }
  codes.forEach((code) => {
    const col = colors[code] || "#2fa8ff";
    let seat = { p: V(-25, -14.55), ry: Math.PI, y: 0.11 }, screen = null;
    if (code !== "CEO") {
      const i = FLOW.indexOf(code), p = slots[i];
      const cb = cubicle(p, col); screen = cb.screen; monitor(code, cb.desk);
      seat = { p: V(p.x, p.z + 1.25), ry: Math.PI, y: 0.11 };
      const who = String((people[code] || {}).label || "").split(" · ")[0];
      tag(`P.${String(i + 1).padStart(2, "0")} ${String(deptName(code)).toUpperCase()}`, who.toUpperCase(), p.x, p.z + 2.95, 3.6);
    }
    if (code === "CEO") monitor(code, ceoDesk);
    deskObj[code] = { screen, seat };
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
    const lb = document.createElement("div"); lb.className = "o3-lb"; lb.style.setProperty("--c", col);
    lb.innerHTML = `<div class="o3-task"></div>`; labels.appendChild(lb); // tên ghi ở bảng phòng; trên đầu chỉ có lời thoại / việc
    const P = people3[code] = { code, obj: man, lb, mixer, acts, mouth, cur: null, path: null, busy: false, talk: null, spot: seat, seated: true };
    placeAt(P, seat);
  });
  slots.slice(FLOW.length).forEach((p) => cubicle(p, "#94a3b8")); // cubicle trống cho đủ dãy như ảnh mẫu
  for (const [x, z] of [[-19.5, -16.8], [16.5, -16.8], [-19.5, 16.8], [16.5, 16.8], [-1, 16.8], [-9, -16.8], [7, -16.8]]) put("PlantBig", x, z);

  function play(p, name, ts = 1) {
    const a = p.acts[name] || p.acts.Idle; a.timeScale = ts;
    if (p.cur === a) return;
    a.reset().fadeIn(0.25).play(); if (p.cur) p.cur.fadeOut(0.25);
    p.cur = a;
  }
  function placeAt(p, s) { p.obj.position.set(s.p.x, s.y, s.p.z); p.obj.rotation.set(0, s.ry, 0); p.seated = true; }

  // ---------- Đi lại theo lối đi ----------
  const SPEED = 5;
  const aisleOf = (v) => (v.z < -11 ? AISLES[0] : v.z < -2.6 ? AISLES[1] : v.z < 7.5 ? AISLES[2] : AISLES[3]);
  function route(a, b) {
    const za = aisleOf(a), zb = aisleOf(b);
    if (za === zb) return [V(a.x, za), V(b.x, zb), b];
    const mid = (a.x + b.x) / 2, cx = CORR.reduce((m, x) => (Math.abs(x - mid) < Math.abs(m - mid) ? x : m), CORR[0]);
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

  let flyAnim = null;
  function fly(pos, target) { flyAnim = { p0: cam.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), s: performance.now() }; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let downAt = null;
  renderer.domElement.addEventListener("pointerdown", (e) => { downAt = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!downAt || e.button !== 0 || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const objs = [...Object.values(monitors).map((m) => m.mesh), ...Object.values(people3).map((p) => p.obj)];
    const hit = ray.intersectObjects(objs, true)[0]; if (!hit) return;
    let o = hit.object, code = null; while (o && !code) { code = o.userData.code || Object.values(people3).find((p) => p.obj === o)?.code; o = o.parent; }
    if (code) { api.focus(code); onPick?.(code); }
  });
  const api = {
    // Đang làm việc: ngồi yên tại bàn, nói qua bộ đàm (không đi sang bàn người khác). Chỉ xong việc mới đứng dậy đi lại.
    async visit(from, to) { const p = people3[from], q = people3[to]; if (p) p.radio = true; if (q) q.listen = true; },
    async home(c) { const p = people3[c]; if (!p) return; p.radio = false; for (const q of Object.values(people3)) q.listen = false; if (!atDesk(c)) await sitAt(c, seatOf(c)); },
    allHome() { Object.values(people3).forEach((p) => (p.meeting = false)); Object.keys(people3).forEach((c) => api.home(c)); },
    async meet(codes) { const cs = codes.filter((c) => people3[c]); cs.forEach((c) => { people3[c].meeting = true; people3[c].restSpot = null; }); const ceo = cs.includes("CEO"); await Promise.all([...(ceo ? [sitAt("CEO", HEAD[0])] : []), ...cs.filter((c) => c !== "CEO").slice(0, MEET.length).map((c, i) => sitAt(c, MEET[i]))]); },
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
      if (deskObj[c].screen) deskObj[c].screen.emissiveIntensity = on ? 0.9 : 0.08;
      if (p.meeting) return; // đang họp: anh Việt Anh triệu tập thì ở lại phòng họp
      if (on && !atDesk(c) && !p.talk) api.home(c);
      if (was && !on) setTimeout(() => { if (!p.busy && !p.meeting && atDesk(c) && !p.talk) api.rest(c).then(() => setTimeout(() => { if (!p.busy && !p.talk && p.restSpot) api.home(c); }, 25000 + Math.random() * 20000)); }, 1500);
    },
    reset() { fly(HOME.pos, HOME.target); },
    screen(c, data) { drawScreen(c, data); },
    // Bay camera tới sát màn hình máy tính của nhân viên.
    focus(c) { const m = monitors[c]; if (!m) return; const t = m.center.clone(); fly(t.clone().add(new THREE.Vector3(0, 0.9, 3.2)), t); },
    rotate(on) { controls.autoRotate = on; },
    labels(on) { labels.style.display = on ? "" : "none"; },
    dispose() { stop = true; removeEventListener("keydown", onKey); removeEventListener("keyup", onKey); renderer.dispose(); el.innerHTML = ""; },
  };

  // ---------- Vòng vẽ ----------
  let stop = false, scrAt = 0, last = performance.now(); const v3 = new THREE.Vector3();
  function frame(now) {
    if (stop) return;
    requestAnimationFrame(frame);
    if (!el.isConnected) { api.dispose(); return; }
    if (keys.size) flyAnim = null;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; const t = now / 1000;
    keyMove(dt);
    for (const p of Object.values(people3)) {
      if (p.path) {
        const k = Math.min(1, (now - p.path.t0) / p.path.dur);
        p.obj.position.lerpVectors(p.path.from, p.path.to, k);
        p.obj.lookAt(p.path.to.x, 0, p.path.to.z);
        play(p, "Walk", 1.3);
        if (k >= 1) { const r = p.path.res; p.path = null; r(); }
      } else if (p.seated) play(p, "Sit", p.busy && atDesk(p.code) ? 1 : 0.2);
      else if (p.waveUntil > now) play(p, "Wave");
      else if (p.talk) play(p, "Talk");
      else play(p, "Idle");
      p.mixer.update(dt);
      if (p.mouth) p.mouth.scale.y = p.talk ? 1 + Math.abs(Math.sin(t * 16)) * 2.5 : 1;
      v3.copy(p.obj.position); v3.y = 2.6; v3.project(cam);
      const off = v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1;
      const x = (v3.x * 0.5 + 0.5) * el.clientWidth, y = (-v3.y * 0.5 + 0.5) * el.clientHeight;
      p.lb.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; p.lb.style.visibility = off ? "hidden" : "";
      const task = p.talk ? (p.seated && atDesk(p.code) ? "📻 " : "") + p.talk : p.listen ? "📻 …" : (p.busy && p.task ? "⚙ " + p.task : p.restSpot ? "☕ Nghỉ giải lao" : "");
      const tk = p.lb.firstChild; if (tk.textContent !== task) { tk.textContent = task; tk.className = "o3-task" + (p.talk ? " talk" : p.busy ? " on" : ""); }
    }
    if (flyAnim) { const k = Math.min(1, (now - flyAnim.s) / 900), e = k * k * (3 - 2 * k); cam.position.lerpVectors(flyAnim.p0, flyAnim.p1, e); controls.target.lerpVectors(flyAnim.t0, flyAnim.t1, e); if (k >= 1) flyAnim = null; }
    if (now - scrAt > 400) { scrAt = now; for (const [c, m] of Object.entries(monitors)) if (m.last?.on) drawScreen(c, m.last); }
    controls.update(); if (!flyAnim) clampTarget(); renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
  new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); homeFit(); }).observe(el);
  return api;
}
