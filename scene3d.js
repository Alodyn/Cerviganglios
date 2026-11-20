import {
  ACESFilmicToneMapping,
  Box3,
  BufferGeometry,
  Color,
  DirectionalLight,
  BackSide,
  DoubleSide,
  Float32BufferAttribute,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";

const COLORS = {
  Ia: 0x1aa3e8, Ib: 0x1d74e0, IIa: 0x0d5bd6, IIb: 0x123f9e,
  III: 0x0e9a86, IVa: 0x1f9a45, IVb: 0x147533,
  Va: 0xf0a000, Vb: 0xe06a12, Vc: 0xc44800,
  VIa: 0xe04578, VIb: 0xc2185b,
  VIIa: 0x7b4fd4, VIIb: 0x4a2d9a,
  VIII: 0xe23b3b, IX: 0xf07a28, Xa: 0x8d6e63, Xb: 0x4e8a4e,
};

const PAIRS = [
  { id: "cc", axes: [["cranial", "Craneal"], ["caudal", "Caudal"]] },
  { id: "ap", axes: [["anterior", "Anterior"], ["posterior", "Posterior"]] },
  { id: "lm", axes: [["lateral", "Lateral"], ["medial", "Medial"]] },
];

const TARGET = new Vector3(0, 1.45, 0.006);
const VIEWS = {
  oblique: new Vector3(0.16, 1.5, 0.52),
  front: new Vector3(0, 1.49, 0.54),
  side: new Vector3(0.52, 1.48, -0.02),
};
const MAIN_LABELS = [
  ["I", ["Ia", "Ib"]],
  ["II", ["IIa", "IIb"]],
  ["III", ["III"]],
  ["IV", ["IVa", "IVb"]],
  ["V", ["Va", "Vb", "Vc"]],
  ["VI", ["VIa", "VIb"]],
  ["VII", ["VIIa", "VIIb"]],
  ["VIII", ["VIII"]],
  ["IX", ["IX"]],
  ["X", ["Xa", "Xb"]],
];

const HINTS = [
  [/apófisis transversa de c1|\bc1\b/i, ["Atlas (C1)"]],
  [/hioides/i, ["Hyoid bone"]],
  [/cricoides/i, ["Cricoid cartilage"]],
  [/cartílago tiroides/i, ["Thyroid cartilage"]],
  [/tiroides/i, ["Thyroid gland", "Thyroid cartilage"]],
  [/esternocleidomastoideo|\becm\b/i, ["Sternocleidomastoid muscle.l", "Sternocleidomastoid muscle.r"]],
  [/trapecio/i, ["Descending part of trapezius muscle.l", "Descending part of trapezius muscle.r"]],
  [/digástrico/i, ["Anterior belly of digastric muscle.l", "Anterior belly of digastric muscle.r", "Posterior belly of digastric muscle.l", "Posterior belly of digastric muscle.r"]],
  [/carótida interna/i, ["Internal carotid artery.l", "Internal carotid artery.r"]],
  [/carótida/i, ["Internal carotid artery.l", "Internal carotid artery.r", "External carotid artery.l", "External carotid artery.r", "Left common carotid artery", "Right common carotid artery"]],
  [/yugular interna|\bvyi\b/i, ["Internal jugular vein.l", "Internal jugular vein.r"]],
  [/manubrio/i, ["Manubrium of sternum"]],
  [/clavícula/i, ["Clavicle.l", "Clavicle.r"]],
  [/mandíbula/i, ["Mandible"]],
  [/parótida/i, ["Parotid gland.l", "Parotid gland.r"]],
  [/submandibular/i, ["Submandibular gland.l", "Submandibular gland.r"]],
  [/tráquea/i, ["Trachea"]],
  [/escaleno/i, ["Scalenus anterior muscle.l", "Scalenus anterior muscle.r", "Scalenus medius muscle.l", "Scalenus medius muscle.r"]],
  [/platisma/i, ["Platysma.l", "Platysma.r"]],
];

export function createNeck(panel, { levels, onOpenCard }) {
  const canvas = panel.querySelector("#neck-canvas");
  const chips = panel.querySelector("#neck-chips");
  const sheet = panel.querySelector("#neck-sheet");
  const sheetBody = panel.querySelector("#neck-sheet-body");
  const grab = panel.querySelector("#neck-grab");
  const fallback = panel.querySelector("#neck-fallback");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.02, 8);
  camera.position.copy(VIEWS.oblique);

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch (error) {
    fallback.hidden = false;
    return { setActive() {}, select() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = "srgb";
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.045).texture;
  scene.environmentIntensity = 0.85;

  scene.add(new HemisphereLight(0xf4f8ff, 0xc8b49a, 0.45));
  const sun = new DirectionalLight(0xfff4e8, 2.4);
  sun.position.set(0.45, 2.4, 0.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.4;
  sun.shadow.camera.far = 3.2;
  sun.shadow.camera.left = -0.35;
  sun.shadow.camera.right = 0.35;
  sun.shadow.camera.top = 0.35;
  sun.shadow.camera.bottom = -0.35;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.02;
  sun.target.position.copy(TARGET);
  scene.add(sun);
  scene.add(sun.target);
  const fill = new DirectionalLight(0xd7e6f8, 0.7);
  fill.position.set(-0.6, 1.6, -0.3);
  scene.add(fill);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableDamping = !reduce.matches;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.minDistance = 0.18;
  controls.maxDistance = 1.4;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI - 0.25;
  controls.zoomSpeed = 0.7;
  controls.rotateSpeed = 0.7;

  const byLevel = new Map();
  const byKey = new Map();
  const levelMats = [];
  const outlineMats = [];
  const anatomyMats = [];
  const labels = [];
  const labelRenderer = new CSS2DRenderer({ element: panel.querySelector("#neck-labels") });
  labelRenderer.domElement.style.pointerEvents = "none";
  let selected = null;
  let active = false;
  let raf = 0;
  let anim = null;
  let preset = "oblique";

  function layerMaterial(layer) {
    const common = { roughness: 0.55, metalness: 0.04, envMapIntensity: 0.9 };
    if (layer === "bone") return new MeshPhysicalMaterial({ ...common, color: 0xe8d8c6, roughness: 0.52 });
    if (layer === "cartilage") return new MeshPhysicalMaterial({ ...common, color: 0xf4ecdc, roughness: 0.42 });
    if (layer === "muscle") return new MeshPhysicalMaterial({
      ...common, color: 0x9a3d45, roughness: 0.62, metalness: 0,
      transparent: true, opacity: 0.36, depthWrite: false,
    });
    if (layer === "artery") return new MeshPhysicalMaterial({ ...common, color: 0xc42e38, roughness: 0.36, metalness: 0.12 });
    if (layer === "vein") return new MeshPhysicalMaterial({ ...common, color: 0x3a6cbc, roughness: 0.36, metalness: 0.1 });
    if (layer === "gland") return new MeshPhysicalMaterial({ ...common, color: 0xd9a48e, roughness: 0.6, metalness: 0 });
    if (layer === "airway") return new MeshPhysicalMaterial({ ...common, color: 0xd5e0e8, roughness: 0.4, transparent: true, opacity: 0.72 });
    return new MeshPhysicalMaterial({
      color: 0xf2c6b2, roughness: 0.48, metalness: 0, transparent: true, opacity: 0.08,
      depthWrite: false, side: DoubleSide, envMapIntensity: 0.6,
    });
  }

  function members(id) {
    if (id === "II") return ["IIa", "IIb"];
    if (id === "V") return ["Va", "Vb", "Vc"];
    return id ? [id] : [];
  }

  function applyTheme() {
    const night = dark.matches;
    const bg = new Color(night ? 0x10141a : 0xe7eef3);
    scene.background = bg;
    renderer.setClearColor(bg, 1);
    scene.environmentIntensity = night ? 0.55 : 0.85;
    sun.intensity = night ? 1.7 : 2.4;
    if (active) renderer.render(scene, camera);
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
    labelRenderer.setSize(w, h);
  }
  const observer = new ResizeObserver(resize);

  function frame() {
    if (!active) return;
    raf = requestAnimationFrame(frame);
    if (anim) {
      const k = reduce.matches ? 1 : 0.12;
      camera.position.lerp(anim.pos, k);
      controls.target.lerp(anim.target, k);
      if (camera.position.distanceTo(anim.pos) < 0.004) anim = null;
    }
    const ease = reduce.matches ? 1 : 0.18;
    for (const mat of levelMats) {
      mat.opacity += (mat.userData.goal - mat.opacity) * ease;
      if ("emissiveIntensity" in mat) mat.emissiveIntensity += (mat.userData.goalEmissive - mat.emissiveIntensity) * ease;
    }
    for (const mat of outlineMats) mat.opacity += (mat.userData.goal - mat.opacity) * ease;
    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  function look(pos, target) {
    anim = { pos: pos.clone(), target: target.clone() };
    if (reduce.matches) {
      camera.position.copy(pos);
      controls.target.copy(target);
      anim = null;
    }
  }

  function paintLevels() {
    const hot = new Set(selected ? members(selected) : []);
    for (const mat of levelMats) {
      const on = hot.has(mat.userData.levelId);
      const goal = !selected ? 0.92 : on ? 1 : 0.12;
      const glow = !selected ? 0.28 : on ? 0.85 : 0;
      mat.userData.goal = goal;
      mat.userData.goalEmissive = glow;
      mat.opacity = goal;
      mat.emissiveIntensity = glow;
    }
    for (const mat of outlineMats) {
      const on = hot.has(mat.userData.levelId);
      const goal = !selected ? 0.85 : on ? 1 : 0;
      mat.userData.goal = goal;
      mat.opacity = goal;
    }
    for (const label of labels) {
      const show = !selected ? label.kind === "main" : label.kind === "sub" && hot.has(label.id);
      label.el.style.opacity = show ? "1" : "0";
      label.line.visible = show;
    }
    for (const mat of anatomyMats) {
      const base = mat.userData.baseOpacity;
      mat.opacity = selected ? Math.min(base, 0.4) : base;
      mat.transparent = mat.opacity < 0.98;
      mat.depthWrite = mat.opacity > 0.7;
    }
  }

  function paintAnatomy(level) {
    for (const [key, mat] of byKey) {
      mat.emissive.set(0x000000);
      mat.emissiveIntensity = 0;
      void key;
    }
    if (!level) return;
    const text = [level.cranial, level.caudal, level.anterior, level.posterior, level.lateral, level.medial].join(" \n ");
    const keys = new Set();
    for (const [pattern, names] of HINTS) {
      if (pattern.test(text)) names.forEach((name) => keys.add(name));
    }
    for (const name of keys) {
      const mat = byKey.get(name);
      if (!mat) continue;
      mat.emissive.set(0xffe2a8);
      mat.emissiveIntensity = 0.28;
    }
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
    link.textContent = "Ver en la lista de límites";
    link.addEventListener("click", () => onOpenCard(level.id));
    sheetBody.append(head, ...blocks, link);
    sheet.setAttribute("aria-labelledby", "neck-sheet-title");
  }

  function focusLevel(id) {
    const group = members(id).flatMap((name) => byLevel.get(name) || []).filter((mesh) => mesh.userData.layer !== "outline");
    const box = new Box3();
    group.forEach((mesh) => box.expandByObject(mesh));
    if (box.isEmpty()) return;
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const posterior = id === "V" || id === "Va" || id === "Vb" || id === "Vc";
    const half = Math.tan((camera.fov * Math.PI) / 360);
    if (posterior) {
      preset = "side";
      panel.querySelectorAll("[data-viewangle]").forEach((button) => {
        button.setAttribute("aria-checked", String(button.dataset.viewangle === "side"));
      });
      look(new Vector3(0.58, 1.5, -0.08), new Vector3(0.02, 1.45, 0.01));
      return;
    }
    const from = VIEWS[preset];
    const dir = from.clone().sub(TARGET);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0.04, 1);
    dir.normalize();
    const radius = Math.max(0.055, Math.max(size.x, size.y) * 0.7);
    const dist = Math.max(0.36, (radius / half) * 1.45);
    const camPos = center.clone().add(dir.multiplyScalar(dist));
    const target = center.clone();
    target.y -= dist * half * 0.72;
    look(camPos, target);
  }

  function select(id) {
    selected = id || null;
    paintLevels();
    paintChips();
    const level = id ? levels.find((item) => item.id === id) : null;
    paintAnatomy(level);
    const stage = panel.querySelector(".stage");
    if (!level) {
      sheet.classList.remove("is-open", "is-dragging", "is-tall");
      sheet.style.transform = "translateY(120%)";
      sheet.setAttribute("aria-hidden", "true");
      stage.classList.remove("has-sheet");
      return;
    }
    fillSheet(level);
    sheet.classList.add("is-open");
    sheet.style.transform = "none";
    sheet.setAttribute("aria-hidden", "false");
    stage.classList.add("has-sheet");
    panel.querySelector("#neck-menu").hidden = true;
    panel.querySelector("#neck-settings").setAttribute("aria-expanded", "false");
    focusLevel(id);
  }

  function closeSheet() {
    sheet.classList.remove("is-open", "is-dragging", "is-tall");
    sheet.style.transform = "translateY(120%)";
    sheet.setAttribute("aria-hidden", "true");
    panel.querySelector(".stage").classList.remove("has-sheet");
    selected = null;
    paintLevels();
    paintChips();
    paintAnatomy(null);
    look(VIEWS[preset], TARGET);
  }

  chips.replaceChildren();
  const fragment = document.createDocumentFragment();
  levels.forEach((level, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "neck-chip";
    button.role = "radio";
    button.dataset.id = level.id;
    button.setAttribute("aria-checked", "false");
    button.tabIndex = index === 0 ? 0 : -1;
    const dot = document.createElement("i");
    const color = COLORS[level.id] || COLORS[members(level.id)[0]] || 0x888888;
    dot.style.background = "#" + color.toString(16).padStart(6, "0");
    button.append(dot, document.createTextNode(level.id));
    fragment.append(button);
  });
  chips.append(fragment);
  chips.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) select(button.dataset.id);
  });

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (event) => { down = { x: event.clientX, y: event.clientY }; });
  canvas.addEventListener("pointerup", (event) => {
    if (!down) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    down = null;
    if (dx * dx + dy * dy > 64) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const meshes = [...byLevel.values()].flat();
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length) select(hits[0].object.userData.levelId);
  });
  controls.addEventListener("start", () => { anim = null; });

  panel.querySelectorAll("[data-layer]").forEach((button) => {
    button.addEventListener("click", () => {
      const on = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", on ? "true" : "false");
      const layer = button.dataset.layer;
      scene.traverse((obj) => {
        const kind = obj.userData.layer;
        const match = layer === "vessel" ? kind === "artery" || kind === "vein" : kind === layer || (layer === "bone" && kind === "cartilage");
        if (match && !obj.userData.keepHidden) obj.visible = on;
      });
    });
  });

  panel.querySelectorAll("[data-viewangle]").forEach((button) => {
    button.addEventListener("click", () => {
      preset = button.dataset.viewangle;
      panel.querySelectorAll("[data-viewangle]").forEach((item) => {
        item.setAttribute("aria-checked", item === button ? "true" : "false");
      });
      look(VIEWS[preset], TARGET);
    });
  });
  const menu = panel.querySelector("#neck-menu");
  const settingsBtn = panel.querySelector("#neck-settings");
  settingsBtn.addEventListener("click", () => {
    const open = menu.hidden;
    menu.hidden = !open;
    settingsBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  panel.querySelector("#neck-reset").addEventListener("click", () => {
    preset = "oblique";
    panel.querySelectorAll("[data-viewangle]").forEach((item) => {
      item.setAttribute("aria-checked", item.dataset.viewangle === "oblique" ? "true" : "false");
    });
    if (selected) focusLevel(selected);
    else look(VIEWS.oblique, TARGET);
  });

  let draggingSheet = false;
  let dragStart = 0;
  grab.addEventListener("pointerdown", (event) => {
    if (!sheet.classList.contains("is-open")) return;
    draggingSheet = true;
    dragStart = event.clientY;
    sheet.classList.add("is-dragging");
    grab.setPointerCapture(event.pointerId);
  });
  grab.addEventListener("pointermove", (event) => {
    if (!draggingSheet) return;
    const dy = event.clientY - dragStart;
    sheet.style.transform = "translateY(" + dy + "px)";
    grab.dataset.drag = String(dy);
  });
  function endDrag() {
    if (!draggingSheet) return;
    draggingSheet = false;
    sheet.classList.remove("is-dragging");
    const dy = Number(grab.dataset.drag || 0);
    grab.dataset.drag = "0";
    sheet.style.transform = "none";
    if (dy > 90) closeSheet();
    else if (dy < -40) sheet.classList.add("is-tall");
    else if (dy > 48) sheet.classList.remove("is-tall");
  }
  grab.addEventListener("pointerup", endDrag);
  grab.addEventListener("pointercancel", endDrag);

  const loader = new GLTFLoader();
  loader.load("./models/neck.glb", (gltf) => {
    gltf.scene.traverse((obj) => {
      const layer = obj.userData.layer || (obj.name || "").split("_")[0];
      if (!obj.isMesh) return;
      obj.castShadow = layer === "bone" || layer === "cartilage";
      obj.receiveShadow = layer === "bone" || layer === "cartilage";
      if (/Platysma/i.test(obj.name || "")) {
        obj.visible = false;
        obj.userData.keepHidden = true;
      }
      if (layer === "level") {
        const levelId = obj.userData.level || obj.name.replace(/^level_/, "").replace(/\.(l|r)$/, "");
        const color = new Color(COLORS[levelId] || 0x1565c0);
        const mat = new MeshPhysicalMaterial({
          color, emissive: color, emissiveIntensity: 0.22, roughness: 0.28, metalness: 0.02,
          transparent: true, opacity: 0.9, depthWrite: false, envMapIntensity: 1,
        });
        mat.userData.levelId = levelId;
        mat.userData.goal = 0.9;
        mat.userData.goalEmissive = 0.22;
        obj.material = mat;
        obj.userData.levelId = levelId;
        obj.userData.layer = "level";
        obj.renderOrder = 3;
        levelMats.push(mat);
        if (!byLevel.has(levelId)) byLevel.set(levelId, []);
        byLevel.get(levelId).push(obj);
        obj.geometry.computeBoundingBox();
        const center = obj.geometry.boundingBox.getCenter(new Vector3());
        const shellGeo = obj.geometry.clone();
        shellGeo.translate(-center.x, -center.y, -center.z);
        const shellMat = new MeshBasicMaterial({
          color, side: BackSide, transparent: true, opacity: 0.7, depthWrite: false,
        });
        shellMat.userData.levelId = levelId;
        shellMat.userData.goal = 0.7;
        const shell = new Mesh(shellGeo, shellMat);
        shell.position.copy(center);
        shell.scale.setScalar(1.08);
        shell.userData.layer = "outline";
        shell.userData.levelId = levelId;
        shell.renderOrder = 2;
        shell.userData.pendingParent = obj.parent;
        outlineMats.push(shellMat);
        obj.userData.shell = shell;
      } else {
        const key = (obj.name || "").replace(/^(bone|cartilage|muscle|artery|vein|gland|airway|skin)_/, "");
        const mat = layerMaterial(layer);
        mat.userData.baseOpacity = mat.opacity;
        obj.material = mat;
        obj.userData.layer = layer;
        anatomyMats.push(mat);
        if (key) byKey.set(key, mat);
        if (/Scapula|rib|Body of sternum/i.test(key)) {
          obj.visible = false;
          obj.userData.keepHidden = true;
        }
        if (/Frontal bone|Parietal bone|Occipital bone/.test(key)) {
          obj.visible = false;
          obj.userData.keepHidden = true;
        } else if (/Temporal bone|Sphenoid bone|Zygomatic bone|Nasal bone|Maxilla|Ethmoid|Lacrimal|Palatine|Inferior nasal/.test(key)) {
          mat.transparent = true;
          mat.opacity = 0.35;
          mat.depthWrite = false;
          mat.userData.baseOpacity = 0.35;
        }
      }
    });
    gltf.scene.traverse((obj) => {
      if (obj.userData.shell && obj.userData.shell.userData.pendingParent) {
        obj.userData.shell.userData.pendingParent.add(obj.userData.shell);
        delete obj.userData.shell.userData.pendingParent;
      }
    });
    const anchors = new Map();
    for (const [levelId, meshes] of byLevel) {
      const box = new Box3();
      meshes.forEach((mesh) => box.expandByObject(mesh));
      anchors.set(levelId, box.getCenter(new Vector3()));
    }
    const mains = MAIN_LABELS.map(([id, members]) => {
      const pts = members.map((name) => anchors.get(name)).filter(Boolean);
      if (!pts.length) return null;
      const anchor = pts.reduce((acc, p) => acc.add(p), new Vector3()).multiplyScalar(1 / pts.length);
      return { id, anchor, kind: "main" };
    }).filter(Boolean).sort((a, b) => b.anchor.y - a.anchor.y);
    for (let i = 1; i < mains.length; i++) {
      const minY = mains[i - 1].anchor.y - 0.02;
      if (mains[i].anchor.y > minY) mains[i].anchor = mains[i].anchor.clone();
    }
    const columnTop = 1.55;
    const columnBottom = 1.4;
    mains.forEach((item, index) => {
      const y = columnTop - (mains.length === 1 ? 0 : (index / (mains.length - 1)) * (columnTop - columnBottom));
      const pos = new Vector3(0.055, y, 0.02);
      const swatch = COLORS[item.id] || COLORS[(MAIN_LABELS.find((group) => group[0] === item.id) || [, [item.id]])[1][0]] || 0x1565c0;
      addTag(item.id, item.anchor, pos, "main", swatch);
    });
    for (const side of [1, -1]) {
      const list = [...anchors.entries()]
        .filter(([, anchor]) => (anchor.x >= 0 ? 1 : -1) === side)
        .sort((a, b) => b[1].y - a[1].y);
      let subCursor = null;
      for (const [levelId, anchor] of list) {
        const pos = anchor.clone();
        pos.x += side * 0.04;
        if (subCursor != null && pos.y > subCursor - 0.018) pos.y = subCursor - 0.018;
        subCursor = pos.y;
        addTag(levelId, anchor, pos, "sub", COLORS[levelId] || 0x1565c0);
      }
    }
    paintLevels();
    function addTag(id, anchor, pos, kind, color) {
      const el = document.createElement("div");
      el.className = "level-tag";
      el.textContent = id;
      el.style.background = "#" + color.toString(16).padStart(6, "0");
      const tag = new CSS2DObject(el);
      tag.position.copy(pos);
      scene.add(tag);
      const geo = new BufferGeometry();
      geo.setAttribute("position", new Float32BufferAttribute([anchor.x, anchor.y, anchor.z, pos.x, pos.y, pos.z], 3));
      const line = new Line(geo, new LineBasicMaterial({ color, transparent: true, opacity: 0.85 }));
      line.visible = kind === "main";
      scene.add(line);
      labels.push({ id, kind, el, line });
    }
    scene.add(gltf.scene);
    applyTheme();
    panel.dataset.neckReady = "1";
  }, undefined, () => {
    fallback.hidden = false;
  });

  return {
    setActive(on) {
      active = on;
      if (on) {
        observer.observe(canvas.parentElement);
        resize();
        if (!raf) raf = requestAnimationFrame(frame);
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        observer.disconnect();
      }
    },
    select,
  };
}
