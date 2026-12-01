import { bi } from "../i18n.js";
import { getState, submitWriting } from "../store.js";
import { countParagraphs, countWords, esc, tx } from "../util.js";

export function renderWriting(content, topicId) {
  const writing = content.writing;
  const saved = getState().topics[String(topicId)]?.writing;
  const graded = saved?.status === "graded";
  const pending = saved?.status === "pending";
  return `
    <div class="card writing-card">
      <h2>Writing</h2>
      <p class="prompt">${tx(writing.prompt)}</p>
      ${writing.hint ? `<p class="sub">${tx(writing.hint)}</p>` : ""}
      ${graded ? `<p class="status ok">${bi("graded")} · ${saved.score ?? ""}/100</p>` : ""}
      ${pending ? `<p class="status wait">${bi("pending")}</p>` : ""}
      <textarea class="write" id="writeBox" ${graded ? "readonly" : ""}></textarea>
      <p class="counter" id="writeCount"></p>
      <p class="sub">${bi("writeNeed")}</p>
      ${graded ? `<div class="feedback-box"><strong>${bi("feedback")}</strong><p>${esc(saved.feedback || "")}</p></div>` : ""}
      ${graded ? "" : `<button class="btn btn-primary" type="button" id="writeSend" disabled>${bi("submit")}</button>`}
    </div>`;
}

export function bindWriting(root, content, topicId) {
  const box = root.querySelector("#writeBox");
  const count = root.querySelector("#writeCount");
  const send = root.querySelector("#writeSend");
  if (!box) return;
  box.value = getState().topics[String(topicId)]?.writing?.text || "";
  const minWords = content.writing?.minWords || 40;
  const minParas = content.writing?.minParagraphs || 2;
  const paint = () => {
    const words = countWords(box.value);
    const paragraphs = countParagraphs(box.value);
    if (count) {
      count.innerHTML = `${words} ${bi("words")} · ${paragraphs} ${bi("paragraphs")}`;
      count.classList.toggle("bad", words < minWords || paragraphs < minParas);
    }
    if (send) send.disabled = words < minWords || paragraphs < minParas;
  };
  box.addEventListener("input", paint);
  paint();
  send?.addEventListener("click", () => {
    const words = countWords(box.value);
    const paragraphs = countParagraphs(box.value);
    if (words < minWords || paragraphs < minParas) return;
    submitWriting(topicId, { text: box.value.trim(), words, paragraphs });
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}
