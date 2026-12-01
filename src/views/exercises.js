import { bi, I18N } from "../i18n.js";
import { finishExercises, getState, retryExercises, saveExerciseAnswer, setExerciseCursor } from "../store.js";
import { txf } from "../util.js";
import { bindQuiz, renderQuiz } from "./quiz.js";

export function renderExercises(content, topicId) {
  const topic = getState().topics[String(topicId)];
  const items = content.exercises || [];
  const answered = items.filter((item) => topic?.exercises?.items?.[item.id]?.correct).length;
  const cursor = Math.min(topic?.exercises?.cursor || 0, items.length);
  const finished = Boolean(topic?.exercises?.completed) && cursor >= items.length;
  if (finished) {
    const points = topic.exercises.points || 0;
    const max = items.length * 5;
    return `
      <div class="card exercise-card">
        <h2>${bi("exerciseDone")}</h2>
        <p class="score-lg">${points} / ${max}</p>
        <p class="sub">${bi("result")}: ${topic.exercises.best || answered} / ${items.length}</p>
        <button class="btn btn-ghost" type="button" id="retryExercises">${bi("retry")}</button>
      </div>`;
  }
  const quiz = items[cursor];
  if (!quiz) return "";
  const pct = Math.round((cursor / items.length) * 100);
  return `
    <div class="card exercise-card">
      <div class="exercise-top">
        <p class="sub">${cursor + 1} / ${items.length}</p>
        ${quiz.review ? `<span class="review-tag">${bi("reviewTag")}</span>` : ""}
      </div>
      <div class="bar"><span style="width:${pct}%"></span></div>
      <div id="exerciseQuiz">${renderQuiz(quiz)}</div>
      <div class="nav-steps">
        <span></span>
        <button class="btn btn-primary" type="button" id="exerciseNext" disabled>${bi("continue")}</button>
      </div>
    </div>`;
}

export function bindExercises(root, content, topicId) {
  const retry = root.querySelector("#retryExercises");
  if (retry) {
    retry.addEventListener("click", () => {
      retryExercises(topicId);
      location.hash = `#/tema/${topicId}/ejercicios`;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    return;
  }
  const items = content.exercises || [];
  const topic = getState().topics[String(topicId)];
  const cursor = Math.min(topic?.exercises?.cursor || 0, items.length - 1);
  const quiz = items[cursor];
  const el = root.querySelector(".quiz");
  const next = root.querySelector("#exerciseNext");
  if (!quiz || !el) return;
  const already = Boolean(topic?.exercises?.items?.[quiz.id]?.correct);
  if (already && next) next.disabled = false;
  bindQuiz(el, quiz, {
    already,
    onSolved: ({ firstTry, points }) => {
      saveExerciseAnswer(topicId, quiz.id, { points: firstTry ? 5 : 2 });
      const feedback = el.querySelector(".feedback");
      const awarded = firstTry ? 5 : 2;
      if (feedback) feedback.innerHTML = txf(`${I18N.correct.es} +${awarded}`, `${I18N.correct.en} +${awarded}`);
      if (next) next.disabled = false;
    },
  });
  next?.addEventListener("click", () => {
    const nextCursor = cursor + 1;
    setExerciseCursor(topicId, nextCursor);
    if (nextCursor >= items.length) finishExercises(topicId, items.length);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}
