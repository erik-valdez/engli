import "./styles.css";
import "./extra.css";
import { loadConfig } from "./config.js";
import { bindAdmin, renderAdmin } from "./views/admin.js";
import { bindHome, renderHome } from "./views/home.js";
import { bindLesson, renderLesson } from "./views/lesson.js";
import { bindLogin, renderLogin } from "./views/login.js";
import { bindShell, refreshChrome, renderChrome } from "./views/shell.js";
import { getSession } from "./session.js";
import { addStudyMs, initStore, subscribe } from "./store.js";
import { initSync, onSyncStatus } from "./sync.js";

const app = document.getElementById("app");
let studyTimer = null;
let studyLast = 0;

function parseRoute() {
  const parts = (location.hash || "#/entrar").replace(/^#\/?/, "").split("/").filter(Boolean);
  const name = parts[0] || "entrar";
  if (name === "entrar") return { name: "login" };
  if (name === "admin") return { name: "admin" };
  if (name === "tema" && parts[1]) {
    return { name: "lesson", topicId: Number(parts[1]), section: parts[2] || "gramatica" };
  }
  return { name: "home" };
}

function stopStudy() {
  if (!studyTimer) return;
  clearInterval(studyTimer);
  studyTimer = null;
  const delta = Date.now() - studyLast;
  if (delta > 800 && delta < 120000) addStudyMs(delta);
}

function startStudy() {
  stopStudy();
  studyLast = Date.now();
  studyTimer = setInterval(() => {
    if (document.hidden) {
      studyLast = Date.now();
      return;
    }
    const now = Date.now();
    const delta = now - studyLast;
    studyLast = now;
    addStudyMs(delta);
  }, 20000);
}

function draw() {
  const session = getSession();
  const route = parseRoute();
  if (!session && route.name !== "login") {
    location.hash = "#/entrar";
    return;
  }
  if (session && route.name === "login") {
    location.hash = session.profile === "erik" ? "#/admin" : "#/camino";
    return;
  }
  if (route.name === "admin" && session?.profile !== "erik") {
    location.hash = "#/camino";
    return;
  }
  stopStudy();
  if (route.name === "login") {
    app.innerHTML = renderLogin();
    bindLogin();
    return;
  }
  let body = "";
  if (route.name === "home") body = renderHome(session.profile);
  else if (route.name === "admin") body = renderAdmin();
  else body = renderLesson(route.topicId, route.section, session.profile);
  app.innerHTML = renderChrome(session, body, { back: route.name === "lesson" });
  bindShell();
  if (route.name === "home") bindHome(session.profile);
  else if (route.name === "admin") bindAdmin();
  else {
    bindLesson(app, route.topicId, session.profile);
    startStudy();
  }
  refreshChrome();
}

async function boot() {
  await loadConfig();
  initStore();
  await initSync();
  subscribe(() => refreshChrome());
  onSyncStatus(() => refreshChrome());
  window.addEventListener("hashchange", draw);
  if (!location.hash) location.hash = "#/entrar";
  draw();
}

boot();
