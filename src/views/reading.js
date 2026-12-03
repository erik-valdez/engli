import { bi } from "../i18n.js";
import { lookupWord } from "../glossary.js";
import { completeReading, getState } from "../store.js";
import { esc, scene, tokenize, tx, txf } from "../util.js";
import { speak } from "../speech.js";

function paragraphHtml(paragraph, index) {
  const parts = tokenize(paragraph.text || "");
  const words = parts.map((part) => {
    if (part.type !== "word") return esc(part.text);
    return `<button type="button" class="word" data-word="${esc(part.text)}">${esc(part.text)}</button>`;
  }).join("");
  const image = paragraph.image
    ? `<img class="scene" src="${scene(paragraph.image)}" alt="${esc(paragraph.alt || "")}">`
    : "";
  const heading = paragraph.heading ? `<h3 class="read-part">${tx(paragraph.heading)}</h3>` : "";
  return `<article class="read-block" id="read-p${index + 1}" data-i="${index}">${heading}${image}<p class="text" lang="en">${words}</p></article>`;
}

export function renderReading(content, topicId) {
  const readings = content.readings || [];
  const topic = getState().topics[String(topicId)];
  const active = readings[0];
  if (!active) return "";
  const done = Boolean(topic?.reading?.done?.[active.id]);
  const total = active.paragraphs.length;
  return `
    <div class="card reading">
      <h2>${tx(active.title)}</h2>
      <div class="read-progress">
        <div class="read-meta"><span id="readLabel">${txf(`Párrafo 1 de ${total}`, `Paragraph 1 of ${total}`)}</span></div>
        <div class="read-meter" aria-hidden="true"><span id="readFill"></span></div>
      </div>
      ${active.paragraphs.map((paragraph, index) => paragraphHtml(paragraph, index)).join("")}
      <button class="btn btn-primary" type="button" id="markRead" ${done ? "disabled" : ""}>${done ? bi("readingDone") : bi("markRead")}</button>
    </div>
    <div class="word-pop float" id="wordPop" hidden>
      <button class="pop-x" type="button" id="popClose" aria-label="${bi("close").replace(/<[^>]+>/g, "")}">×</button>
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

  const hide = () => {
    if (!pop) return;
    pop.hidden = true;
    pop.classList.remove("show");
    root.querySelectorAll(".word.on").forEach((node) => node.classList.remove("on"));
  };

  const show = (button) => {
    const word = button.dataset.word || "";
    root.querySelectorAll(".word.on").forEach((node) => node.classList.remove("on"));
    button.classList.add("on");
    const info = lookupWord(word, reading.glossary || {});
    pop.hidden = false;
    pop.classList.add("show");
    root.querySelector("#popWord").textContent = word;
    root.querySelector("#popIpa").textContent = info?.ipa || "";
    const mean = root.querySelector("#popMean");
    mean.textContent = info?.es || "";
    mean.classList.toggle("missing", !info?.es);
    const note = root.querySelector("#popNote");
    if (!info?.es) {
      if (!note) {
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
  root.querySelector("#popClose")?.addEventListener("click", (event) => {
    event.stopPropagation();
    hide();
  });
  root.querySelector("#speakWord")?.addEventListener("click", (event) => {
    event.stopPropagation();
    const word = root.querySelector("#popWord")?.textContent || "";
    speak(word, { rate: 0.8 });
  });

  const onPointer = (event) => {
    if (!pop || pop.hidden) return;
    if (event.target.closest?.(".word") || event.target.closest?.("#wordPop")) return;
    hide();
  };
  const onKey = (event) => {
    if (event.key === "Escape") hide();
  };
  const blocks = [...root.querySelectorAll(".read-block")];
  const fill = root.querySelector("#readFill");
  const label = root.querySelector("#readLabel");
  const total = blocks.length || 1;
  const paintProgress = () => {
    let seen = 1;
    const line = Math.min(window.innerHeight * 0.46, 420);
    blocks.forEach((block, index) => {
      if (block.getBoundingClientRect().top < line) seen = index + 1;
    });
    if (label) label.innerHTML = txf(`Párrafo ${seen} de ${total}`, `Paragraph ${seen} of ${total}`);
    if (fill) fill.style.width = `${Math.round((seen / total) * 100)}%`;
  };
  paintProgress();
  document.addEventListener("scroll", paintProgress, { passive: true });
  document.addEventListener("pointerdown", onPointer);
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", () => {
    document.removeEventListener("pointerdown", onPointer);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("scroll", paintProgress);
    hide();
  }, { once: true });

  root.querySelector("#markRead")?.addEventListener("click", () => {
    completeReading(topicId, reading.id);
    const btn = root.querySelector("#markRead");
    btn.disabled = true;
    btn.innerHTML = bi("readingDone");
  });
}
