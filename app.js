import { LEVELS, LADDER, LADDER_RULE, NOTES } from "./data.js";

const PAIRS = [
  { id: "cc", axes: [["cranial", "Craneal"], ["caudal", "Caudal"]] },
  { id: "ap", axes: [["anterior", "Anterior"], ["posterior", "Posterior"]] },
  { id: "lm", axes: [["lateral", "Lateral"], ["medial", "Medial"]] },
];

const state = { q: "", view: "vista3d" };
const q = document.getElementById("q");
const list = document.getElementById("list");
const HINT_KEY = "cerviganglios-ios-install-dismissed";
let neck = null;
let neckPromise = null;
let pendingSelect = null;

function norm(value) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function storageGet(key) {
  try { return localStorage.getItem(key); } catch (error) { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (error) { /* navegación privada */ }
}
function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}
function isStandalone() {
  return navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
}
function scrollTop() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}
function filtered() {
  const query = norm(state.q.trim());
  return LEVELS.filter((level) => {
    if (!query) return true;
    return norm([level.id, level.name, level.cranial, level.caudal, level.anterior, level.posterior, level.lateral, level.medial, level.risk].join(" ")).includes(query);
  });
}

function card(level) {
  const article = document.createElement("article");
  article.className = "card";
  article.dataset.level = level.id;
  const header = document.createElement("header");
  header.className = "card-hd";
  const id = document.createElement("h3");
  id.className = "level-id";
  id.textContent = level.id;
  const name = document.createElement("p");
  name.className = "level-name";
  name.textContent = level.name;
  const src = document.createElement("p");
  src.className = "level-src";
  src.textContent = "Grégoire 2014 · " + level.table;
  header.append(id, name, src);
  const derived = level.derived || [];
  const blocks = PAIRS.map((pair) => {
    const section = document.createElement("section");
    section.className = "pair pair-" + pair.id;
    const heading = document.createElement("h4");
    heading.textContent = pair.axes.map((axis) => axis[1]).join(" · ");
    section.append(heading);
    pair.axes.forEach(([key, label]) => {
      const row = document.createElement("div");
      row.className = "limit";
      row.dataset.axis = key;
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
      text.textContent = level[key];
      body.append(axis, text);
      row.append(bar, body);
      section.append(row);
    });
    return section;
  });
  const risk = document.createElement("p");
  risk.className = "risk-line";
  const riskLabel = document.createElement("b");
  riskLabel.textContent = "Sitios en riesgo. ";
  risk.append(riskLabel, document.createTextNode(level.risk));
  const open = document.createElement("button");
  open.type = "button";
  open.className = "text-link";
  open.textContent = "Ver en el esquema 3D";
  open.addEventListener("click", () => openIn3d(level.id));
  article.append(header, ...blocks, risk, open);
  if (level.note) {
    const note = document.createElement("p");
    note.className = "note-text";
    note.textContent = level.note;
    article.append(note);
  }
  return article;
}

function renderList() {
  const found = filtered();
  const count = document.getElementById("count");
  count.textContent = found.length === LEVELS.length ? LEVELS.length + " niveles" : found.length + " de " + LEVELS.length;
  list.replaceChildren();
  if (!found.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Ningún nivel coincide con la búsqueda.";
    list.append(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  found.forEach((level) => fragment.append(card(level)));
  list.append(fragment);
}

function syncNeck() {
  const on = state.view === "vista3d";
  if (on && !neck && !neckPromise) {
    neckPromise = import("./scene3d.bundle.js").then(({ createNeck }) => {
      neck = createNeck(document.getElementById("panel-vista3d"), {
        levels: LEVELS,
        onOpenCard: openLimits,
      });
      neckPromise = null;
      if (state.view === "vista3d") neck.setActive(true);
      if (pendingSelect) {
        neck.select(pendingSelect);
        pendingSelect = null;
      }
    }).catch((error) => {
      neckPromise = null;
      console.error(error);
    });
    return;
  }
  if (neck) neck.setActive(on);
}

function render() {
  document.body.dataset.view = state.view;
  document.getElementById("q-clear").hidden = state.q.length === 0;
  document.querySelectorAll("[data-view-btn]").forEach((tab) => {
    const on = tab.dataset.viewBtn === state.view;
    tab.setAttribute("aria-selected", on ? "true" : "false");
    tab.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    const on = panel.id === "panel-" + state.view;
    panel.classList.toggle("is-on", on);
    if (on) panel.removeAttribute("inert");
    else panel.setAttribute("inert", "");
  });
  renderList();
  syncNeck();
}

function openIn3d(id) {
  pendingSelect = id;
  state.view = "vista3d";
  render();
  if (neck) {
    neck.select(id);
    pendingSelect = null;
  }
}
function openLimits(id) {
  state.q = "";
  q.value = "";
  state.view = "limites";
  render();
  scrollTop();
  const cardEl = list.querySelector('[data-level="' + id + '"]');
  if (cardEl) cardEl.scrollIntoView({ block: "start" });
}

q.addEventListener("input", () => { state.q = q.value; renderList(); document.getElementById("q-clear").hidden = !state.q; });
document.getElementById("q-clear").addEventListener("click", () => { state.q = ""; q.value = ""; renderList(); document.getElementById("q-clear").hidden = true; q.focus(); });

document.querySelectorAll("[data-view-btn]").forEach((tab) => {
  tab.addEventListener("click", () => {
    if (state.view === tab.dataset.viewBtn) return;
    state.view = tab.dataset.viewBtn;
    render();
    scrollTop();
  });
});

function setInfo(open) {
  const sheet = document.getElementById("info-sheet");
  sheet.classList.toggle("is-open", open);
  sheet.setAttribute("aria-hidden", open ? "false" : "true");
}
document.getElementById("info-open").addEventListener("click", () => setInfo(true));
document.getElementById("info-close").addEventListener("click", () => setInfo(false));
document.getElementById("info-sheet").addEventListener("click", (event) => {
  if (event.target.id === "info-sheet") setInfo(false);
});
const infoGrab = document.getElementById("info-grab");
let infoDrag = null;
infoGrab.addEventListener("pointerdown", (event) => {
  infoDrag = event.clientY;
  infoGrab.setPointerCapture(event.pointerId);
});
infoGrab.addEventListener("pointerup", (event) => {
  if (infoDrag != null && event.clientY - infoDrag > 70) setInfo(false);
  infoDrag = null;
});

function buildReference() {
  const ladder = document.getElementById("ladder");
  LADDER.forEach((step, index) => {
    const item = document.createElement("li");
    const number = document.createElement("span");
    number.className = "ladder-index";
    number.textContent = String(index + 1);
    const body = document.createElement("div");
    const plane = document.createElement("p");
    plane.className = "ladder-plane";
    plane.textContent = step[0];
    const effect = document.createElement("p");
    effect.className = "ladder-effect";
    effect.textContent = step[1];
    body.append(plane, effect);
    item.append(number, body);
    ladder.append(item);
  });
  document.getElementById("ladder-rule").textContent = LADDER_RULE;
  const notes = document.getElementById("notes");
  NOTES.forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    notes.append(item);
  });
}

function initHint() {
  const hint = document.getElementById("ios-hint");
  if (isIosSafari() && !isStandalone() && storageGet(HINT_KEY) !== "1") hint.hidden = false;
  document.getElementById("ios-hint-close").addEventListener("click", () => {
    storageSet(HINT_KEY, "1");
    hint.hidden = true;
  });
}
function initOnline() {
  const sync = () => document.body.classList.toggle("is-offline", navigator.onLine === false);
  window.addEventListener("online", sync);
  window.addEventListener("offline", sync);
  sync();
}
function initServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch((error) => console.error(error));
}

buildReference();
initHint();
initOnline();
render();
initServiceWorker();
