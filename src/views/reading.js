import { bi } from "../i18n.js";
import { lookupWord } from "../glossary.js";
import { completeReading, getState } from "../store.js";
import { esc, scene, tokenize, tx } from "../util.js";
import { speak } from "../speech.js";

function paragraphHtml(paragraph, glossary) {
  const parts = tokenize(paragraph.text || "");
  const words = parts.map((part) => {
    if (part.type !== "word") return esc(part.text);
    return `<button type="button" class="word" data-word="${esc(part.text)}">${esc(part.text)}</button>`;
  }).join("");
  const image = paragraph.image
    ? `<img class="scene" src="${scene(paragraph.image)}" alt="${esc(paragraph.alt || "")}">`
    : "";
  return `${image}<p class="text" lang="en">${words}</p>`;
}

export function renderReading(content, topicId) {
  const readings = content.readings || [];
  const topic = getState().topics[String(topicId)];
  const active = readings[0];
  if (!active) return "";
  const done = Boolean(topic?.reading?.done?.[active.id]);
  return `
    <div class="card reading">
      <h2>${tx(active.title)}</h2>
      ${readings.length > 1 ? `<p class="sub">${readings.length}</p>` : ""}
      ${active.paragraphs.map((paragraph) => paragraphHtml(paragraph, active.glossary)).join("")}
      <button class="btn btn-primary" type="button" id="markRead" ${done ? "disabled" : ""}>${done ? bi("readingDone") : bi("markRead")}</button>
    </div>
    <div class="word-pop float" id="wordPop" hidden>
      <div class="en" id="popWord"></div>
      <div class="ipa" id="popIpa"></div>
      <div class="mean" id="popMean"></div>
      <button class="speak-btn" type="button" id="speakWord">🔊 ${bi("listen")}</button>
    </div>`;
}

export function bindReading(root, content, topicId) {
  const reading = content.readings?.[0];
  if (!reading) return;
  const pop = root.querySelector("#wordPop");
  const show = (button) => {
    const word = button.dataset.word || "";
    root.querySelectorAll(".word.on").forEach((node) => node.classList.remove("on"));
    button.classList.add("on");
    const info = lookupWord(word, reading.glossary || {});
    pop.hidden = false;
    pop.classList.add("show");
    root.querySelector("#popWord").textContent = word;
    root.querySelector("#popIpa").textContent = info?.ipa || "";
    root.querySelector("#popMean").textContent = info?.es || "";
    root.querySelector("#popMean").classList.toggle("missing", !info?.es);
    if (!info?.es) root.querySelector("#popMean").textContent = "";
    const note = root.querySelector("#popNote");
    if (!info?.es) {
      if (!root.querySelector("#popNote")) {
        const p = document.createElement("div");
        p.id = "popNote";
        p.className = "mean missing";
        p.innerHTML = bi("pronunciationOnly");
        root.querySelector("#popIpa").after(p);
      }
    } else if (note) note.remove();
    const paragraph = button.closest("p.text");
    if (paragraph) paragraph.after(pop);
    speak(word, { rate: 0.85 });
  };
  root.querySelectorAll(".word").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      show(button);
    });
  });
  document.getElementById("speakWord")?.addEventListener("click", (event) => {
    event.stopPropagation();
    const word = root.querySelector("#popWord")?.textContent || "";
    speak(word, { rate: 0.8 });
  });
  const close = (event) => {
    if (!pop || pop.hidden) return;
    if (event.target.closest?.(".word") || event.target.closest?.("#wordPop")) return;
    pop.hidden = true;
  };
  document.addEventListener("click", close);
  window.addEventListener("hashchange", () => document.removeEventListener("click", close), { once: true });
  root.querySelector("#markRead")?.addEventListener("click", () => {
    completeReading(topicId, reading.id);
    const btn = root.querySelector("#markRead");
    btn.disabled = true;
    btn.innerHTML = bi("readingDone");
  });
}
