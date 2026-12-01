import { bi } from "../i18n.js";
import { getContent } from "../content/index.js";
import { canStudy } from "../progress.js";
import { blockByTopic, topicById } from "../syllabus.js";
import { getState } from "../store.js";
import { tx, txf } from "../util.js";
import { bindExam, renderExam } from "./exam.js";
import { bindExercises, renderExercises } from "./exercises.js";
import { bindGrammar, renderGrammar } from "./grammar.js";
import { bindListening, renderListening } from "./listening.js";
import { bindReading, renderReading } from "./reading.js";
import { bindSpeaking, renderSpeaking } from "./speaking.js";
import { bindWriting, renderWriting } from "./writing.js";

const SKILLS = [
  { id: "gramatica", es: "Gramática", en: "Grammar" },
  { id: "ejercicios", es: "Ejercicios", en: "Exercises" },
  { id: "reading", es: "Reading", en: "Reading" },
  { id: "listening", es: "Listening", en: "Listening" },
  { id: "writing", es: "Writing", en: "Writing" },
  { id: "speaking", es: "Speaking", en: "Speaking" },
];

function grammarLabel(content, topicId) {
  const total = content.grammar.length;
  const topic = getState().topics[String(topicId)];
  if (topic?.grammar?.completed) return txf(`Gramática ${total}/${total}`, `Grammar ${total}/${total}`);
  const step = Number(sessionStorage.getItem(`engli.step.${topicId}`) || 0) + 1;
  const shown = Math.min(total, Math.max(1, step));
  return txf(`Gramática ${shown}/${total}`, `Grammar ${shown}/${total}`);
}

function paintSkills(root, content, topicId, section) {
  const open = Boolean(getState().topics[String(topicId)]?.grammar?.completed);
  root.querySelectorAll("[data-skill]").forEach((btn) => {
    const id = btn.dataset.skill;
    const ready = id === "gramatica" || open;
    btn.disabled = !ready;
    btn.classList.toggle("ready", ready && id !== section);
    btn.classList.toggle("on", id === section);
    const lock = ready ? "" : "🔒 ";
    if (id === "gramatica") btn.innerHTML = grammarLabel(content, topicId);
    else {
      const meta = SKILLS.find((item) => item.id === id);
      btn.innerHTML = `${lock}${txf(meta.es, meta.en)}`;
    }
  });
}

export function renderLesson(topicId, section, profile) {
  const topic = topicById(topicId);
  const content = getContent(topicId);
  if (!topic || !content || !canStudy(topicId, profile)) {
    return `
      <main class="lesson-wrap">
        <div class="card">
          <p>${bi("lockedToast")}</p>
          <a class="btn btn-primary" href="#/camino">${bi("path")}</a>
        </div>
      </main>`;
  }
  if (content.status === "exam") {
    return `<main class="lesson-wrap wide">${renderExam(content)}</main>`;
  }
  const open = Boolean(getState().topics[String(topicId)]?.grammar?.completed);
  const safe = section === "gramatica" || open ? section : "gramatica";
  const block = blockByTopic(topicId);
  const body = {
    gramatica: renderGrammar(content, getState().topics[String(topicId)]),
    ejercicios: renderExercises(content, topicId),
    reading: renderReading(content, topicId),
    listening: renderListening(content, topicId),
    writing: renderWriting(content, topicId),
    speaking: renderSpeaking(content, topicId),
  }[safe] || renderGrammar(content, getState().topics[String(topicId)]);
  return `
    <main class="lesson-wrap wide" data-topic="${topicId}" data-section="${safe}">
      <header class="lesson-head">
        <div class="crumb">${tx(block.kicker)} · ${bi("topicWord")} ${topicId}</div>
        <h1>${tx(topic.title)}</h1>
      </header>
      <div class="skill-row" id="skillRow">
        ${SKILLS.map((skill) => {
          const ready = skill.id === "gramatica" || open;
          const on = skill.id === safe;
          const label = skill.id === "gramatica" ? grammarLabel(content, topicId) : `${ready ? "" : "🔒 "}${txf(skill.es, skill.en)}`;
          return `<button class="skill ${on ? "on" : ""} ${ready && !on ? "ready" : ""}" type="button" data-skill="${skill.id}" ${ready ? "" : "disabled"}>${label}</button>`;
        }).join("")}
      </div>
      ${body}
    </main>`;
}

export function bindLesson(root, topicId, profile) {
  const content = getContent(topicId);
  if (!content || content.status === "exam") {
    bindExam();
    return;
  }
  if (!canStudy(topicId, profile)) return;
  const section = root.querySelector(".lesson-wrap")?.dataset.section || "gramatica";
  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      location.hash = `#/tema/${topicId}/${btn.dataset.skill}`;
    });
  });
  if (section === "gramatica") {
    bindGrammar(root, content, topicId, {
      onUnlock: () => paintSkills(root, content, topicId, "gramatica"),
    });
  } else if (section === "ejercicios") bindExercises(root, content, topicId);
  else if (section === "reading") bindReading(root, content, topicId);
  else if (section === "listening") bindListening(root, content, topicId);
  else if (section === "writing") bindWriting(root, content, topicId);
  else if (section === "speaking") bindSpeaking(root, content, topicId);
}
