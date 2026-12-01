import { bi, I18N } from "../i18n.js";
import { completeGrammar, getState, passGrammarStep } from "../store.js";
import { cutout, esc, tx, txf } from "../util.js";
import { speak } from "../speech.js";
import { bindQuiz, renderQuiz } from "./quiz.js";

function paintTitle(step, index) {
  const highlight = step.highlight || "";
  const paint = (text) => {
    const safe = esc(text);
    if (!highlight) return safe;
    return safe.replace(esc(highlight), `<span class="pink">${esc(highlight)}</span>`);
  };
  return `${index + 1} · ${txf(paint(step.title.es), paint(step.title.en))}`;
}

function renderInteractive(step) {
  const data = step.interactive;
  if (!data) return "";
  if (data.type === "subjects") {
    const start = data.start || data.items[0]?.subject;
    return `
      <div class="subjects" data-subjects>
        ${data.items.map((item) => `
          <button class="subject ${item.subject === start ? `active-${item.verb}` : ""}" type="button" data-subject="${esc(item.subject)}" data-verb="${esc(item.verb)}" data-label="${esc(item.label || item.verb)}">${esc(item.subject)}</button>
        `).join("")}
      </div>`;
  }
  if (data.type === "letters") {
    const first = data.letters[0];
    return `
      <div class="subjects letters" data-letters>
        ${data.letters.map((item, index) => `
          <button class="subject ${index === 0 ? "active-am" : ""}" type="button" data-i="${index}">${esc(item.letter)}</button>
        `).join("")}
      </div>
      <div class="letter-card" data-letter-card>
        <div class="formula">
          <div class="tile am" data-letter-big>${esc(first.letter)}</div>
          <div class="tile" data-letter-name>${esc(first.name)}</div>
          <div class="tile" data-letter-word>${esc(first.word)}</div>
        </div>
        <p class="sub" data-letter-es>${esc(first.es || "")}</p>
      </div>`;
  }
  return "";
}

function renderFormula(step) {
  if (!step.formula?.length) return "";
  return `<div class="formula">${step.formula.map((part, index) => {
    const text = typeof part.text === "string" ? esc(part.text) : tx(part.text);
    const flag = index === 0 ? "data-subj-tile" : index === 1 ? "data-verb-tile" : "";
    const plus = index < step.formula.length - 1 ? `<span class="plus">+</span>` : "";
    return `<div class="tile ${part.klass || ""}" ${flag}>${text}</div>${plus}`;
  }).join("")}</div>`;
}

function renderExamples(step) {
  return (step.examples || []).map((example) => {
    const verb = example.verb
      ? ` <span class="w-${esc(example.klass || "am")}">${esc(example.verb)}</span> `
      : " ";
    const img = example.image ? `<img src="${cutout(example.image)}" alt="${esc(example.alt || "")}">` : "";
    return `
      <article class="example ${example.image ? "" : "no-img"}">
        ${img}
        <p>${esc(example.before || "")}${verb}${esc(example.after || "")}<span class="es">${esc(example.es || "")}</span></p>
      </article>`;
  }).join("");
}

function renderPairs(step) {
  if (!step.pairs?.length) return "";
  return `<div class="pairs">${step.pairs.map((pair) => `<div class="pair">${esc(pair.from)} → <span>${esc(pair.to)}</span></div>`).join("")}</div>`;
}

function renderRule(step) {
  const rule = step.rule;
  if (!rule) return "";
  return `
    <div class="rule-box">
      <div class="rule-title">${bi("theRule")}</div>
      <p>${tx(rule.text)}</p>
      <div class="rule-table">
        ${(rule.table || []).map((row) => `
          <div class="rt-row"><span>${esc(row.left)}</span><span class="arr">→</span><strong class="${row.klass ? `w-${row.klass}` : ""}">${esc(row.right)}</strong></div>
        `).join("")}
      </div>
      <div class="truco"><strong>${bi("tip")}</strong>${tx(rule.tip)}</div>
      <div class="mistake">
        <span class="bad">❌ ${esc(rule.bad || "")}</span>
        <span class="ok">✅ ${esc(rule.ok || "")}</span>
      </div>
    </div>`;
}

export function renderGrammar(content, topicState) {
  const steps = content.grammar || [];
  return `
    <div id="grammarView">
      <div class="dots" id="dots">
        ${steps.map((_, index) => `<button class="dot" type="button" data-step="${index}"></button>`).join("")}
      </div>
      <div class="stage">
        ${steps.map((step, index) => `
          <section class="step" data-step="${index}">
            <div class="lesson-cols">
              <div class="col-main">
                <h2>${paintTitle(step, index)}</h2>
                <p class="sub">${tx(step.lead)}</p>
                ${renderInteractive(step)}
                ${renderFormula(step)}
                ${renderExamples(step)}
                ${renderPairs(step)}
              </div>
              <aside class="col-side">
                ${renderRule(step)}
                <div data-quiz="${index}">${renderQuiz(step.quiz)}</div>
                <div class="lina-inline" data-lina-wrap>
                  <img class="float-anim flip" data-lina src="${cutout("lina-explica")}" alt="Lina">
                  <div class="tip" data-lina-tip>${tx(step.lina)}</div>
                </div>
              </aside>
            </div>
          </section>
        `).join("")}
        <div class="nav-steps">
          <button class="btn btn-ghost" type="button" id="prevBtn">${bi("back")}</button>
          <button class="btn btn-primary" type="button" id="nextBtn">${bi("continue")}</button>
        </div>
      </div>
    </div>`;
}

function setLina(stepEl, html, celebrate) {
  const img = stepEl.querySelector("[data-lina]");
  const tip = stepEl.querySelector("[data-lina-tip]");
  const wrap = stepEl.querySelector("[data-lina-wrap]");
  if (tip) tip.innerHTML = html;
  if (!img || !wrap) return;
  if (celebrate) {
    img.src = cutout("lina-celebra");
    img.classList.remove("flip");
    wrap.classList.add("celebrate");
  } else {
    img.src = cutout("lina-explica");
    img.classList.add("flip");
    wrap.classList.remove("celebrate");
  }
}

export function bindGrammar(root, content, topicId, { onUnlock }) {
  const steps = [...root.querySelectorAll(".step")];
  const dots = [...root.querySelectorAll("#dots .dot")];
  const prevBtn = root.querySelector("#prevBtn");
  const nextBtn = root.querySelector("#nextBtn");
  const topic = getState().topics[String(topicId)];
  const passed = content.grammar.map((_, index) => Boolean(topic?.grammar?.steps?.[String(index)]?.passed));
  let current = 0;
  const saved = Number(sessionStorage.getItem(`engli.step.${topicId}`) || 0);
  if (passed[saved] || saved === 0 || passed[saved - 1]) current = Math.min(saved, steps.length - 1);

  const render = () => {
    steps.forEach((step, index) => step.classList.toggle("on", index === current));
    dots.forEach((dot, index) => {
      dot.classList.toggle("on", index === current);
      dot.classList.toggle("done", passed[index] && index !== current);
    });
    prevBtn.disabled = current === 0;
    const last = current === steps.length - 1;
    nextBtn.disabled = !passed[current];
    nextBtn.innerHTML = last
      ? (topicCompleted() ? bi("grammarReady") : bi("finishGrammar"))
      : bi("continue");
    if (passed[current]) setLina(steps[current], bi("excellent"), true);
    sessionStorage.setItem(`engli.step.${topicId}`, String(current));
  };

  function topicCompleted() {
    return Boolean(getState().topics[String(topicId)]?.grammar?.completed);
  }

  function go(index) {
    if (index < 0 || index >= steps.length) return;
    if (index > current && !passed[current]) return;
    if (index > 0 && !passed[index] && !passed[index - 1]) return;
    current = index;
    render();
  }

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const index = Number(dot.dataset.step);
      if (passed[index] || index === current || (index > 0 && passed[index - 1])) go(index);
    });
  });
  prevBtn.addEventListener("click", () => go(current - 1));
  nextBtn.addEventListener("click", () => {
    if (!passed[current]) return;
    if (current < steps.length - 1) {
      go(current + 1);
      return;
    }
    completeGrammar(topicId);
    nextBtn.disabled = true;
    nextBtn.innerHTML = bi("grammarReady");
    setLina(steps[current], bi("allSet"), true);
    onUnlock?.();
  });

  steps.forEach((stepEl, index) => {
    const step = content.grammar[index];
    stepEl.querySelectorAll("[data-subjects] .subject").forEach((btn) => {
      btn.addEventListener("click", () => {
        const verb = btn.dataset.verb;
        stepEl.querySelectorAll(".subject").forEach((item) => item.className = "subject");
        btn.classList.add("subject", `active-${verb}`);
        const subj = stepEl.querySelector("[data-subj-tile]");
        const tile = stepEl.querySelector("[data-verb-tile]");
        if (subj) subj.textContent = btn.dataset.subject;
        if (tile) {
          tile.textContent = btn.dataset.label || verb;
          tile.className = `tile ${verb}`;
        }
      });
    });
    const letters = step.interactive?.type === "letters" ? step.interactive.letters : null;
    if (letters) {
      stepEl.querySelectorAll("[data-letters] .subject").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = letters[Number(btn.dataset.i)];
          stepEl.querySelectorAll("[data-letters] .subject").forEach((node) => node.classList.remove("active-am"));
          btn.classList.add("active-am");
          stepEl.querySelector("[data-letter-big]").textContent = item.letter;
          stepEl.querySelector("[data-letter-name]").textContent = item.name;
          stepEl.querySelector("[data-letter-word]").textContent = item.word;
          stepEl.querySelector("[data-letter-es]").textContent = item.es || "";
          speak(`${item.letter}. ${item.word}`, { rate: 0.82 });
        });
      });
    }
    const quizEl = stepEl.querySelector(".quiz");
    bindQuiz(quizEl, step.quiz, {
      already: passed[index],
      onSolved: ({ firstTry, points }) => {
        const fresh = passGrammarStep(topicId, index, { firstTry });
        passed[index] = true;
        const feedback = quizEl.querySelector(".feedback");
        if (feedback && fresh) {
          feedback.innerHTML = txf(`${I18N.correct.es} +${points}`, `${I18N.correct.en} +${points}`);
        }
        setLina(stepEl, bi("excellent"), true);
        render();
      },
    });
    if (passed[index]) setLina(stepEl, bi("excellent"), true);
  });

  if (topicCompleted()) {
    nextBtn.disabled = true;
    nextBtn.innerHTML = bi("grammarReady");
  }
  render();
}
