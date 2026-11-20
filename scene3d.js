/* Esquema tridimensional orientativo.
   Las formas son una recreación visual: no son contornos.
   Los textos de los límites salen siempre del objeto `levels` de la app. */
import {
  AmbientLight,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SphereGeometry,
  TubeGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const COLORS = {
  Ia: 0x7eb6d6,
  Ib: 0x4c90c8,
  IIa: 0x3d7eb8,
  IIb: 0x245f96,
  III: 0x2a9a86,
  IVa: 0x3aaa62,
  IVb: 0x1d7a48,
  Va: 0xe09a3c,
  Vb: 0xc47428,
  Vc: 0xa85a22,
  VIa: 0xd16b8c,
  VIb: 0xb24d70,
  VIIa: 0x7d6cbc,
  VIIb: 0x58428f,
  VIII: 0xd36c6c,
  IX: 0xe08a52,
  Xa: 0x9a8470,
  Xb: 0x6e9474,
};

const PAIRS = [
  { id: "cc", axes: [["cranial", "Craneal"], ["caudal", "Caudal"]] },
  { id: "ap", axes: [["anterior", "Anterior"], ["posterior", "Posterior"]] },
  { id: "lm", axes: [["lateral", "Lateral"], ["medial", "Medial"]] },
];

const HOME = {
  front: { pos: [0, 1.7, 16.6], target: [0, 1.4, 0] },
  side: { pos: [15.4, 1.9, 3.2], target: [0, 1.4, 0] },
};

export function createNeck(panel, { levels, onOpenCard }) {
  const canvas = panel.querySelector("#neck-canvas");
  const chips = panel.querySelector("#neck-chips");
  const sheet = panel.querySelector("#neck-sheet");
  const sheetBody = panel.querySelector("#neck-sheet-body");
  const grab = panel.querySelector("#neck-grab");
  const refsBtn = panel.querySelector("#neck-refs");
  const resetBtn = panel.querySelector("#neck-reset");
  const angleBox = panel.querySelector("#neck-angle");
  const fallback = panel.querySelector("#neck-fallback");

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 80);
  camera.position.set(...HOME.front.pos);

  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "low-power",
    });
  } catch (error) {
    fallback.hidden = false;
    return { setActive() {} };
  }
  if (!renderer.getContext()) {
    fallback.hidden = false;
    return { setActive() {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = "srgb";

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reduce.matches;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.7;
  controls.minDistance = 6.5;
  controls.maxDistance = 26;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = Math.PI - 0.45;
  controls.target.set(...HOME.front.target);

  scene.add(new HemisphereLight(0xf7fbff, 0xc8b8a4, 0.9));
  scene.add(new AmbientLight(0xffffff, 0.25));
  const key = new DirectionalLight(0xffffff, 1.15);
  key.position.set(5, 9, 8);
  scene.add(key);
  const fill = new DirectionalLight(0xd5e6f8, 0.45);
  fill.position.set(-6, 3, -4);
  scene.add(fill);

  const boneMat = glass(0xf4ecdf, 0.4, 0.62);
  const cartilageMat = glass(0xf7f3e8, 0.46, 0.5);
  const muscleMat = glass(0xdbb0b0, 0.3, 0.7);
  const arteryMat = glass(0xc44747, 0.62, 0.42);
  const veinMat = glass(0x3f73c4, 0.55, 0.4);
  const airwayMat = glass(0xe7eef2, 0.4, 0.45);
  const shadowMat = new MeshStandardMaterial({
    color: 0x13202c,
    transparent: true,
    opacity: 0.08,
    roughness: 1,
    depthWrite: false,
  });

  const reference = buildReferences({ boneMat, cartilageMat, muscleMat, arteryMat, veinMat, airwayMat });
  scene.add(reference);

  const shadow = new Mesh(new CircleGeometry(4.4, 28), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -3.55;
  scene.add(shadow);

  const sphere = new SphereGeometry(1, 22, 16);
  const materials = new Map();
  const levelMeshes = [];

  function materialFor(id) {
    let mat = materials.get(id);
    if (mat) return mat;
    const color = new Color(COLORS[id] || 0x888888);
    mat = new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.06,
      roughness: 0.36,
      metalness: 0.03,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    mat.userData.goal = 0.46;
    mat.userData.goalEmissive = 0.06;
    materials.set(id, mat);
    return mat;
  }

  function addBlob(id, x, y, z, sx, sy, sz, bilateral) {
    const place = (side) => {
      const mesh = new Mesh(sphere, materialFor(id));
      mesh.position.set(x * side, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.userData.levelId = id;
      mesh.renderOrder = 2;
      levelMeshes.push(mesh);
      scene.add(mesh);
    };
    place(1);
    if (bilateral) place(-1);
  }

  /* Volúmenes esquemáticos. El eje Y es craneocaudal (arriba, positivo).
     Z positivo es anterior. X positivo es el lado derecho del paciente. */
  addBlob("VIIb", 1.02, 7.35, -0.08, 0.34, 0.62, 0.32, true);
  addBlob("VIIa", 0.58, 5.9, -0.22, 0.26, 1.15, 0.3, true);
  addBlob("VIII", 2.35, 6.15, 0.48, 0.62, 0.82, 0.52, true);
  addBlob("Xa", 2.22, 6.55, -0.72, 0.3, 0.48, 0.3, true);
  addBlob("Xb", 1.05, 6.45, -1.95, 0.62, 0.62, 0.28, true);
  addBlob("IX", 1.95, 5.7, 1.68, 0.4, 0.72, 0.36, true);
  addBlob("Ib", 1.48, 4.75, 1.42, 0.62, 0.52, 0.48, true);
  addBlob("Ia", 0, 4.55, 1.78, 0.55, 0.38, 0.32, false);
  addBlob("IIb", 1.72, 5.15, -0.18, 0.36, 1.32, 0.36, true);
  addBlob("IIa", 1.5, 5.1, 0.68, 0.38, 1.35, 0.4, true);
  addBlob("III", 1.58, 2.4, 0.42, 0.36, 1.15, 0.36, true);
  addBlob("Va", 2.38, 2.85, -0.62, 0.5, 1.5, 0.42, true);
  addBlob("Vb", 2.5, 0.35, -0.38, 0.48, 0.72, 0.4, true);
  addBlob("IVa", 1.48, -0.22, 0.46, 0.34, 1.28, 0.34, true);
  addBlob("Vc", 2.62, -1.05, 0.08, 0.52, 0.55, 0.42, true);
  addBlob("IVb", 1.12, -2.32, 0.58, 0.42, 0.62, 0.38, true);
  addBlob("VIa", 0, 0.85, 1.95, 0.42, 0.85, 0.32, false);
  addBlob("VIb", 0, -0.85, 0.78, 0.62, 0.9, 0.34, false);

  const goalCam = new Vector3(...HOME.front.pos);
  const goalTarget = new Vector3(...HOME.front.target);
  let preset = "front";
  let selected = null;
  let active = false;
  let raf = 0;
  let running = false;

  function members(id) {
    if (id === "II") return ["IIa", "IIb"];
    if (id === "V") return ["Va", "Vb"];
    return [id];
  }

  function poke() {
    if (!active || running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }

  function frame() {
    if (!active) {
      running = false;
      return;
    }
    const ease = reduce.matches ? 1 : 0.16;
    let moving = camera.position.distanceToSquared(goalCam) > 0.0004;
    if (moving && !controlsDragging) {
      camera.position.lerp(goalCam, ease);
      controls.target.lerp(goalTarget, ease);
    }
    const beforeX = camera.position.x;
    const beforeY = camera.position.y;
    controls.update();
    if (Math.abs(camera.position.x - beforeX) > 0.00005 || Math.abs(camera.position.y - beforeY) > 0.00005) moving = true;
    for (const mat of materials.values()) {
      const o = mat.opacity;
      const g = mat.userData.goal;
      const e = mat.emissiveIntensity;
      const ge = mat.userData.goalEmissive;
      if (Math.abs(o - g) > 0.012 || Math.abs(e - ge) > 0.012) {
        mat.opacity = o + (g - o) * (reduce.matches ? 1 : 0.2);
        mat.emissiveIntensity = e + (ge - e) * (reduce.matches ? 1 : 0.2);
        moving = true;
      }
    }
    renderer.render(scene, camera);
    panel.dataset.neckReady = "1";
    if (moving || controlsDragging) raf = requestAnimationFrame(frame);
    else running = false;
  }

  let controlsDragging = false;
  controls.addEventListener("start", () => {
    controlsDragging = true;
    goalCam.copy(camera.position);
    goalTarget.copy(controls.target);
    poke();
  });
  controls.addEventListener("change", poke);
  controls.addEventListener("end", () => {
    controlsDragging = false;
    goalCam.copy(camera.position);
    goalTarget.copy(controls.target);
  });

  function applyTheme() {
    const night = dark.matches;
    const bg = night ? 0x0e1217 : 0xe7edf2;
    scene.background = new Color(bg);
    renderer.setClearColor(bg, 1);
    shadowMat.opacity = night ? 0.28 : 0.08;
    boneMat.opacity = night ? 0.34 : 0.4;
    cartilageMat.opacity = night ? 0.4 : 0.46;
    poke();
  }
  dark.addEventListener("change", applyTheme);
  applyTheme();

  function resize() {
    const parent = canvas.parentElement;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    poke();
  }
  const observer = new ResizeObserver(resize);

  function paintSelection() {
    const hot = new Set(selected ? members(selected) : []);
    for (const [id, mat] of materials) {
      const on = !selected || hot.has(id);
      mat.userData.goal = !selected ? 0.46 : on ? 0.8 : 0.07;
      mat.userData.goalEmissive = !selected ? 0.06 : on ? 0.4 : 0;
    }
    poke();
  }

  function paintChips() {
    chips.querySelectorAll("button").forEach((button) => {
      const on = button.dataset.id === selected;
      button.setAttribute("aria-checked", on ? "true" : "false");
      button.tabIndex = on ? 0 : -1;
    });
    const current = chips.querySelector('[aria-checked="true"]');
    if (current) {
      const left = current.offsetLeft - (chips.clientWidth - current.offsetWidth) / 2;
      chips.scrollLeft = Math.max(0, left);
    }
  }

  function fillSheet(level) {
    sheetBody.replaceChildren();
    const head = document.createElement("div");
    head.className = "sheet-head";
    const idEl = document.createElement("p");
    idEl.className = "sheet-id";
    idEl.textContent = level.id;
    const titles = document.createElement("div");
    const name = document.createElement("p");
    name.className = "sheet-name";
    name.id = "neck-sheet-title";
    name.textContent = level.name;
    const src = document.createElement("p");
    src.className = "sheet-src";
    src.textContent = "Grégoire 2014 · " + level.table;
    titles.append(name, src);
    head.append(idEl, titles);

    const derived = level.derived || [];
    const blocks = PAIRS.map((pair) => {
      const section = document.createElement("section");
      section.className = "pair pair-" + pair.id;
      const heading = document.createElement("h3");
      heading.textContent = pair.axes.map((axis) => axis[1]).join(" · ");
      section.append(heading);
      pair.axes.forEach(([key, label]) => {
        const row = document.createElement("div");
        row.className = "limit";
        const bar = document.createElement("span");
        bar.className = "bar";
        bar.setAttribute("aria-hidden", "true");
        const body = document.createElement("div");
        const axis = document.createElement("p");
        axis.className = "axis";
        axis.textContent = label;
        if (derived.includes(key)) {
          const badge = document.createElement("span");
          badge.className = "badge";
          badge.textContent = "Línea de división";
          axis.append(badge);
        }
        const text = document.createElement("p");
        text.className = "limit-text";
        text.dataset.axis = key;
        text.textContent = level[key];
        body.append(axis, text);
        row.append(bar, body);
        section.append(row);
      });
      return section;
    });

    const link = document.createElement("button");
    link.type = "button";
    link.className = "sheet-link";
    link.textContent = "Ver ficha completa";
    link.addEventListener("click", () => onOpenCard(level.id));

    sheetBody.append(head, ...blocks, link);
    sheet.setAttribute("aria-labelledby", "neck-sheet-title");
  }

  function openSheet(id) {
    const level = levels.find((item) => item.id === id);
    if (!level) return;
    selected = id;
    paintSelection();
    paintChips();
    fillSheet(level);
    sheet.classList.add("is-open");
    sheet.setAttribute("aria-hidden", "false");
  }

  function closeSheet() {
    sheet.classList.remove("is-open", "is-dragging");
    sheet.style.transform = "";
    sheet.setAttribute("aria-hidden", "true");
    selected = null;
    paintSelection();
    paintChips();
  }

  function select(id) {
    if (!id) {
      closeSheet();
      return;
    }
    openSheet(id);
  }

  chips.replaceChildren();
  const fragment = document.createDocumentFragment();
  levels.forEach((level) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "neck-chip";
    button.role = "radio";
    button.dataset.id = level.id;
    button.setAttribute("aria-checked", "false");
    button.tabIndex = -1;
    const dot = document.createElement("i");
    dot.style.background = "#" + (COLORS[level.id] || COLORS[members(level.id)[0]] || 0x888888).toString(16).padStart(6, "0");
    button.append(dot, document.createTextNode(level.id));
    fragment.append(button);
  });
  chips.append(fragment);
  if (chips.firstElementChild) chips.firstElementChild.tabIndex = 0;

  chips.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    select(button.dataset.id);
  });

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (event) => {
    down = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!down) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    down = null;
    if (dx * dx + dy * dy > 36) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(levelMeshes, false);
    if (hits.length) select(hits[0].object.userData.levelId);
  });

  refsBtn.addEventListener("click", () => {
    const on = refsBtn.getAttribute("aria-pressed") !== "true";
    refsBtn.setAttribute("aria-pressed", on ? "true" : "false");
    reference.visible = on;
    poke();
  });

  function goPreset(name) {
    preset = name;
    const home = HOME[name];
    goalCam.set(...home.pos);
    goalTarget.set(...home.target);
    angleBox.querySelectorAll("button").forEach((button) => {
      const on = button.dataset.angle === name;
      button.setAttribute("aria-checked", on ? "true" : "false");
    });
    controlsDragging = false;
    poke();
  }

  angleBox.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    goPreset(button.dataset.angle);
  });

  resetBtn.addEventListener("click", () => goPreset(preset));

  let dragY = 0;
  let dragStart = 0;
  let draggingSheet = false;
  function onSheetDown(event) {
    if (!sheet.classList.contains("is-open")) return;
    draggingSheet = true;
    dragStart = event.clientY;
    dragY = 0;
    sheet.classList.add("is-dragging");
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onSheetMove(event) {
    if (!draggingSheet) return;
    dragY = Math.max(0, event.clientY - dragStart);
    sheet.style.transform = "translateY(" + dragY + "px)";
  }
  function onSheetUp() {
    if (!draggingSheet) return;
    draggingSheet = false;
    sheet.classList.remove("is-dragging");
    if (dragY > 88) closeSheet();
    else sheet.style.transform = "";
    dragY = 0;
  }
  grab.addEventListener("pointerdown", onSheetDown);
  grab.addEventListener("pointermove", onSheetMove);
  grab.addEventListener("pointerup", onSheetUp);
  grab.addEventListener("pointercancel", onSheetUp);

  return {
    setActive(on) {
      active = on;
      if (on) {
        observer.observe(canvas.parentElement);
        resize();
        poke();
      } else {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        running = false;
        observer.disconnect();
      }
    },
  };
}

function glass(color, opacity, roughness) {
  return new MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
    transparent: true,
    opacity,
    depthWrite: true,
  });
}

function buildReferences(mats) {
  const holder = new Group();

  const spineYs = [7.45, 6.45, 5.4, 4.25, 3.05, 1.7, 0.35];
  spineYs.forEach((y, index) => {
    const body = new Mesh(new SphereGeometry(1, 16, 12), mats.boneMat);
    const width = index === 0 ? 0.95 : 0.72;
    body.scale.set(width, 0.38, 0.58);
    body.position.set(0, y, -1.42);
    holder.add(body);
    const arch = new Mesh(new SphereGeometry(0.28, 10, 8), mats.boneMat);
    arch.position.set(0, y, -1.95);
    holder.add(arch);
  });

  holder.add(tube(
    [[2.3, 6.75, -0.05], [2.25, 5.55, 0.35], [1.45, 5.05, 1.32], [0, 4.95, 1.82], [-1.45, 5.05, 1.32], [-2.25, 5.55, 0.35], [-2.3, 6.75, -0.05]],
    0.15,
    mats.boneMat,
    48
  ));

  holder.add(tube(
    [[0.85, 4.12, 0.72], [0, 3.95, 1.12], [-0.85, 4.12, 0.72]],
    0.08,
    mats.cartilageMat,
    16
  ));

  const laminaGeo = new SphereGeometry(1, 12, 10);
  [-1, 1].forEach((side) => {
    const lamina = new Mesh(laminaGeo, mats.cartilageMat);
    lamina.scale.set(0.4, 0.58, 0.08);
    lamina.position.set(0.38 * side, 2.45, 1.22);
    lamina.rotation.y = side * 0.45;
    holder.add(lamina);
  });

  const ring = new Mesh(new TorusGeometry(0.48, 0.08, 8, 20), mats.cartilageMat);
  ring.position.set(0, 1.4, 0.62);
  ring.rotation.x = Math.PI / 2;
  holder.add(ring);

  const trachea = tube(
    [[0, 1.15, 0.58], [0, -0.4, 0.62], [0, -2.7, 0.7]],
    0.34,
    mats.airwayMat,
    20
  );
  holder.add(trachea);

  [-1, 1].forEach((side) => {
    holder.add(tube(
      [[0.4 * side, -2.65, 1.15], [1.5 * side, -2.25, 0.85], [2.7 * side, -2.15, 0.25]],
      0.12,
      mats.boneMat,
      18
    ));
    holder.add(tube(
      [[2.15 * side, 6.6, -0.22], [1.9 * side, 4.0, 0.35], [1.3 * side, 1.1, 0.85], [0.72 * side, -2.15, 1.22]],
      0.2,
      mats.muscleMat,
      28
    ));
    holder.add(tube(
      [[1.12 * side, 7.55, -0.02], [1.5 * side, 4.8, 0.28], [1.52 * side, 1.8, 0.36], [1.28 * side, -1.9, 0.48]],
      0.16,
      mats.veinMat,
      24
    ));
    holder.add(tube(
      [[0.92 * side, 7.45, -0.16], [1.18 * side, 4.4, 0.02], [1.2 * side, 1.4, 0.1], [1.05 * side, -1.7, 0.18]],
      0.12,
      mats.arteryMat,
      24
    ));
    const styloid = new Mesh(new SphereGeometry(1, 8, 6), mats.boneMat);
    styloid.scale.set(0.06, 0.55, 0.06);
    styloid.position.set(1.15 * side, 7.05, 0.15);
    holder.add(styloid);
  });

  return holder;
}

function tube(points, radius, material, segments) {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  const geo = new TubeGeometry(curve, segments, radius, 7, false);
  return new Mesh(geo, material);
}
