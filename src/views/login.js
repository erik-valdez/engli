import { bi } from "../i18n.js";
import { checkPin } from "../config.js";
import { setSession } from "../session.js";
import { cutout } from "../util.js";

export function renderLogin() {
  return `
    <main class="login-screen">
      <section class="login-card">
        <a class="logo" href="#/entrar"><span class="logo-mark">e</span><span class="word">engl<em>i</em></span></a>
        <p class="login-lead">${bi("loginLead")}</p>
        <div class="who-row">
          <button class="who" type="button" data-profile="deni">
            <strong>Deni</strong>
            <span>${bi("learner")}</span>
          </button>
          <button class="who" type="button" data-profile="erik">
            <strong>Erik</strong>
            <span>${bi("admin")}</span>
          </button>
        </div>
        <form id="pinForm">
          <label class="pin-label" for="pinInput">${bi("pinLabel")}</label>
          <input id="pinInput" class="pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="8" required />
          <p class="pin-error" id="pinError" hidden>${bi("pinError")}</p>
          <button class="btn btn-primary login-go" type="submit">${bi("enter")}</button>
        </form>
        <img class="login-lina float-anim" src="${cutout("lina-saludo")}" alt="Lina" />
      </section>
    </main>`;
}

export function bindLogin() {
  let profile = "deni";
  const buttons = [...document.querySelectorAll(".who")];
  const activate = (next) => {
    profile = next;
    buttons.forEach((btn) => btn.classList.toggle("on", btn.dataset.profile === next));
  };
  activate("deni");
  buttons.forEach((btn) => btn.addEventListener("click", () => activate(btn.dataset.profile)));
  document.getElementById("pinForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const pin = document.getElementById("pinInput").value.trim();
    const error = document.getElementById("pinError");
    if (!checkPin(profile, pin)) {
      error.hidden = false;
      return;
    }
    setSession(profile);
    location.hash = profile === "erik" ? "#/admin" : "#/camino";
  });
}
