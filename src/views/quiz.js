import { bi, I18N } from "../i18n.js";
import { esc, tx, txf } from "../util.js";

export function renderQuiz(quiz) {
  const answer = Array.isArray(quiz.answer) ? quiz.answer.join("|") : quiz.answer;
  const prompt = tx(quiz.prompt || { es: I18N.quiz.es, en: I18N.quiz.en });
  if (quiz.type === "order") {
    return `
      <div class="quiz" data-type="order" data-answer="${esc(answer)}">
        <p class="sub">${prompt}</p>
        <p class="sub">${bi("orderHint")}</p>
        <div class="slot" data-slot></div>
        <div class="options bank" data-bank>
          ${quiz.options.map((opt) => `<button class="opt" type="button" data-id="${esc(opt.id)}">${esc(opt.label)}</button>`).join("")}
        </div>
        <div class="quiz-actions">
          <button class="btn btn-ghost clear-btn" type="button">${bi("clearOrder")}</button>
          <button class="btn btn-primary check-btn" type="button" disabled>${bi("check")}</button>
        </div>
        <div class="feedback" aria-live="polite"></div>
      </div>`;
  }
  const sentence = quiz.sentence
    ? `<p class="q">${esc(quiz.sentence).replace("____", '<span class="blank">____</span>')}</p>`
    : "";
  return `
    <div class="quiz" data-type="${esc(quiz.type || "choice")}" data-answer="${esc(answer)}">
      <p class="sub">${prompt}</p>
      ${sentence}
      <div class="options">
        ${quiz.options.map((opt) => `<button class="opt" type="button" data-id="${esc(opt.id)}">${esc(opt.label)}</button>`).join("")}
      </div>
      <div class="feedback" aria-live="polite"></div>
    </div>`;
}

function showSolved(el, quiz) {
  el.dataset.solved = "1";
  const feedback = el.querySelector(".feedback");
  if (Array.isArray(quiz.answer)) {
    const slot = el.querySelector("[data-slot]");
    if (slot) {
      slot.innerHTML = quiz.answer
        .map((id) => {
          const opt = quiz.options.find((item) => item.id === id);
          return `<button class="opt correct" type="button" disabled>${esc(opt?.label || id)}</button>`;
        })
        .join("");
    }
    el.querySelectorAll("[data-bank] .opt").forEach((opt) => {
      opt.hidden = true;
      opt.disabled = true;
    });
  } else {
    el.querySelectorAll(".opt").forEach((opt) => {
      opt.disabled = true;
      if (opt.dataset.id === String(quiz.answer)) opt.classList.add("correct");
    });
    const blank = el.querySelector(".blank");
    const match = quiz.options.find((opt) => opt.id === quiz.answer);
    if (blank) {
      blank.textContent = match?.label || quiz.answer;
      blank.classList.add("filled");
    }
  }
  const check = el.querySelector(".check-btn");
  if (check) check.disabled = true;
  if (feedback) {
    feedback.className = "feedback show ok";
    feedback.innerHTML = bi("correct");
  }
}

export function bindQuiz(el, quiz, { already = false, onSolved } = {}) {
  if (!el || el.dataset.bound) return;
  el.dataset.bound = "1";
  if (already) {
    showSolved(el, quiz);
    return;
  }
  let wrongs = 0;
  const feedback = el.querySelector(".feedback");

  const succeed = () => {
    el.dataset.solved = "1";
    const firstTry = wrongs === 0;
    if (feedback) {
      const pts = firstTry ? 10 : 5;
      feedback.className = "feedback show ok";
      feedback.innerHTML = txf(`${I18N.correct.es} +${pts}`, `${I18N.correct.en} +${pts}`);
      if (quiz.explain) feedback.innerHTML += ` ${tx(quiz.explain)}`;
    }
    onSolved?.({ firstTry, points: firstTry ? 10 : 5 });
  };

  if (quiz.type === "order") {
    const slot = el.querySelector("[data-slot]");
    const bank = el.querySelector("[data-bank]");
    const check = el.querySelector(".check-btn");
    const clear = el.querySelector(".clear-btn");
    const sync = () => {
      if (check) check.disabled = slot.children.length !== quiz.answer.length;
    };
    bank.addEventListener("click", (event) => {
      const opt = event.target.closest(".opt");
      if (!opt || el.dataset.solved) return;
      slot.appendChild(opt);
      sync();
    });
    slot.addEventListener("click", (event) => {
      const opt = event.target.closest(".opt");
      if (!opt || el.dataset.solved) return;
      bank.appendChild(opt);
      sync();
    });
    clear?.addEventListener("click", () => {
      if (el.dataset.solved) return;
      [...slot.querySelectorAll(".opt")].forEach((opt) => bank.appendChild(opt));
      sync();
    });
    check?.addEventListener("click", () => {
      if (el.dataset.solved) return;
      const got = [...slot.querySelectorAll(".opt")].map((opt) => opt.dataset.id);
      const ok = quiz.answer.every((id, index) => got[index] === id);
      if (ok) {
        slot.querySelectorAll(".opt").forEach((opt) => {
          opt.classList.add("correct");
          opt.disabled = true;
        });
        bank.querySelectorAll(".opt").forEach((opt) => {
          opt.disabled = true;
        });
        check.disabled = true;
        succeed();
      } else {
        wrongs += 1;
        if (feedback) {
          feedback.className = "feedback show bad";
          feedback.innerHTML = bi("tryAgain");
        }
      }
    });
    return;
  }

  el.querySelectorAll(".opt").forEach((opt) => {
    opt.addEventListener("click", () => {
      if (el.dataset.solved) return;
      const ok = opt.dataset.id === String(quiz.answer);
      if (ok) {
        opt.classList.add("correct");
        el.querySelectorAll(".opt").forEach((item) => {
          item.disabled = true;
        });
        const blank = el.querySelector(".blank");
        if (blank) {
          blank.textContent = opt.textContent;
          blank.classList.add("filled");
        }
        succeed();
      } else {
        wrongs += 1;
        opt.classList.add("wrong");
        if (feedback) {
          feedback.className = "feedback show bad";
          feedback.innerHTML = bi("tryAgain");
        }
        window.setTimeout(() => {
          opt.classList.remove("wrong");
          if (!el.dataset.solved && feedback) feedback.className = "feedback";
        }, 900);
      }
    });
  });
}
