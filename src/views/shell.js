import { bi } from "../i18n.js";
import { getSyncStatus } from "../sync.js";
import { getState } from "../store.js";
import { clearSession } from "../session.js";

const HAND = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 15V7a1 1 0 0 1 2 0v5"/><path d="M10 12V6a1 1 0 0 1 2 0v6"/><path d="M12 12V5a1 1 0 0 1 2 0v7"/><path d="M14 13v-2a1 1 0 0 1 2 0v5.5a4.5 4.5 0 0 1-9 0V11a1 1 0 0 1 2 0v4"/></svg>`;

let holdReady = false;

function syncLabel() {
  const status = getSyncStatus();
  if (status === "ok") return bi("synced");
  if (status === "syncing") return bi("syncing");
  if (status === "error") return bi("syncError");
  return bi("savedLocal");
}

export function renderChrome(session, body, { back = false } = {}) {
  const state = getState();
  const initial = session.profile === "erik" ? "E" : "D";
  const adminLink = session.profile === "erik" ? `<a href="#/admin">${bi("admin")}</a>` : "";
  return `
    <header class="top">
      <div class="top-inner">
        <a class="logo" href="#/camino">
          ${back ? `<span class="back-link">←</span>` : ""}
          <span class="logo-mark">e</span><span class="word">engl<em>i</em></span>
        </a>
        <div class="top-right">
          <span class="metric" title="Racha">🔥 <span id="streakNum">${state.streak?.count || 0}</span></span>
          <span class="metric" title="Puntos">⭐ <span id="pointsNum">${state.points || 0}</span></span>
          <button class="btn-hold" type="button" data-lang-hold aria-label="Mantén presionado para ver en inglés">
            ${HAND}
            <span class="hold-label">${bi("seeEnglish")}</span>
          </button>
          <div class="who-wrap">
            <button class="profile-chip" type="button" id="profileBtn" aria-haspopup="true">${initial}</button>
            <div class="who-menu" id="whoMenu" hidden>
              <p>${session.profile === "erik" ? "Erik" : "Deni"}</p>
              <a href="#/camino">${bi("path")}</a>
              ${adminLink}
              <button type="button" id="logoutBtn">${bi("logout")}</button>
            </div>
          </div>
        </div>
      </div>
    </header>
    ${session.profile === "erik" ? `<p class="admin-strip">${bi("adminStrip")}</p>` : ""}
    <div id="view">${body}</div>
    <footer class="footer">
      <svg class="wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#e94f7c" d="M0,48 C240,90 480,0 720,32 C960,64 1200,10 1440,48 L1440,90 L0,90 Z"></path>
      </svg>
      <div class="footer-inner">
        <p>engli ♥</p>
        <p class="sync-note" id="syncNote">${syncLabel()}</p>
      </div>
    </footer>
    <div class="toast" id="toast" hidden></div>`;
}

export function refreshChrome() {
  const state = getState();
  const streak = document.getElementById("streakNum");
  const points = document.getElementById("pointsNum");
  const note = document.getElementById("syncNote");
  if (streak) streak.textContent = String(state.streak?.count || 0);
  if (points) points.textContent = String(state.points || 0);
  if (note) note.innerHTML = syncLabel();
}

export function toast(html) {
  const node = document.getElementById("toast");
  if (!node) return;
  node.innerHTML = html;
  node.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    node.hidden = true;
  }, 2400);
}

export function bindShell() {
  const setLang = (on) => {
    document.body.classList.toggle("lang-en", on);
    document.querySelectorAll("[data-lang-hold]").forEach((btn) => btn.classList.toggle("is-holding", on));
  };
  document.querySelectorAll("[data-lang-hold]").forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setLang(true);
    });
    btn.addEventListener("contextmenu", (event) => event.preventDefault());
  });
  if (!holdReady) {
    holdReady = true;
    window.addEventListener("pointerup", () => setLang(false));
    window.addEventListener("pointercancel", () => setLang(false));
  }
  const menu = document.getElementById("whoMenu");
  const profile = document.getElementById("profileBtn");
  profile?.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!menu) return;
    menu.hidden = !menu.hidden;
  });
  if (!bindShell.outside) {
    bindShell.outside = true;
    document.addEventListener("click", (event) => {
      const openMenu = document.getElementById("whoMenu");
      const chip = document.getElementById("profileBtn");
      if (!openMenu || openMenu.hidden) return;
      if (chip?.contains(event.target) || openMenu.contains(event.target)) return;
      openMenu.hidden = true;
    });
  }
  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    clearSession();
    location.hash = "#/entrar";
  });
}
