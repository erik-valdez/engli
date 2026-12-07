import { bi } from "../i18n.js";
import { getContent, listeningQuestions } from "../content/index.js";
import { canStudy } from "../progress.js";
import { BLOCKS, TOPICS, topicsInBlock } from "../syllabus.js";
import { getState, gradeSpeaking, gradeWriting, setUnlock } from "../store.js";
import { getSyncStatus, syncNow } from "../sync.js";
import { esc, formatStudy, tx } from "../util.js";

function mark(ok) {
  return ok ? "✓" : "·";
}

function topicRow(topic) {
  const state = getState().topics[String(topic.id)];
  const content = getContent(topic.id);
  const writing = state?.writing;
  const speaking = state?.speaking;
  const exerciseScore = state?.exercises?.completed
    ? `${state.exercises.points}/${(content?.exercises?.length || 20) * 5}`
    : mark(false);
  const listenScore = state?.listening?.completed
    ? `${state.listening.correct || 0}/${state.listening.total || listeningQuestions(content?.listening).length || 0}`
    : mark(false);
  return `
    <tr>
      <td>${topic.id}. ${tx(topic.short)}</td>
      <td>${mark(state?.grammar?.completed)}</td>
      <td>${exerciseScore}</td>
      <td>${mark(state?.reading?.completed)}</td>
      <td>${listenScore}</td>
      <td>${writing?.status === "graded" ? `${writing.score}` : writing?.status === "pending" ? "…" : "·"}</td>
      <td>${speaking?.status === "graded" ? `${speaking.score}` : speaking?.completed ? "…" : speaking?.status === "in_progress" ? "…" : "·"}</td>
      <td>${!content ? bi("soon") : canStudy(topic.id) ? `<a href="#/tema/${topic.id}">${bi("openLesson")}</a>` : bi("stateLocked")}</td>
    </tr>`;
}

function reviewCard(kind, topic, data) {
  const title = kind === "writing" ? "Writing" : "Speaking";
  return `
    <article class="card review-card">
      <p class="kicker">${title} · ${bi("topicWord")} ${topic.id}</p>
      <h3>${tx(topic.short)}</h3>
      ${kind === "writing"
        ? `<p class="writing-text">${esc(data.text || "")}</p><p class="sub">${data.words || 0} ${bi("words")}</p>`
        : `<p class="sub">${Math.round((data.elapsedSec || 0) / 60)} ${bi("minutes")}</p>
           <div class="transcript">${(data.transcript || []).map((line) => `<p><strong>${line.role === "learner" ? "Deni" : "Lina"}:</strong> ${esc(line.text)}</p>`).join("")}</div>`}
      <form data-grade="${kind}" data-topic="${topic.id}">
        <label>${bi("score")}
          <input class="text-input score-input" name="score" type="number" min="0" max="100" required />
        </label>
        <label>${bi("feedback")}
          <textarea class="write short" name="feedback" required></textarea>
        </label>
        <button class="btn btn-primary" type="submit">${bi("saveGrade")}</button>
      </form>
    </article>`;
}

export function renderAdmin() {
  const state = getState();
  const done = TOPICS.filter((topic) => state.topics[String(topic.id)]?.completed).length;
  const started = TOPICS.filter((topic) => (state.topics[String(topic.id)]?.points || 0) > 0);
  const maxPoints = Math.max(1, ...started.map((topic) => state.topics[String(topic.id)].points));
  const pendingWriting = TOPICS.filter((topic) => state.topics[String(topic.id)]?.writing?.status === "pending");
  const pendingSpeaking = TOPICS.filter((topic) => state.topics[String(topic.id)]?.speaking?.status === "pending");
  const status = getSyncStatus();
  const syncText = status === "ok" ? bi("synced") : status === "error" ? bi("syncError") : status === "syncing" ? bi("syncing") : bi("savedLocal");
  return `
    <main class="admin-wrap">
      <header class="lesson-head">
        <div class="crumb">Erik</div>
        <h1>${bi("overview")}</h1>
      </header>
      <div class="stat-row">
        <div class="stat"><span>${bi("points")}</span><b>${state.points || 0}</b></div>
        <div class="stat"><span>${bi("streak")}</span><b>${state.streak?.count || 0}</b></div>
        <div class="stat"><span>${bi("studied")}</span><b>${formatStudy(state.timeStudiedMs || 0)}</b></div>
        <div class="stat"><span>${bi("topicsDone")}</span><b>${done} / 58</b></div>
      </div>
      <p class="sync-line">${syncText} <button class="chip" type="button" id="syncNow">${bi("syncNow")}</button></p>
      <div class="admin-grid">
        <section class="card">
          <h2>${bi("pointsChart")}</h2>
          ${started.length === 0 ? `<p class="sub">${bi("emptyProgress")}</p>` : started.map((topic) => {
            const points = state.topics[String(topic.id)].points;
            return `
              <div class="chart-row">
                <span>${topic.id}. ${tx(topic.short)}</span>
                <div class="bar"><span style="width:${Math.round((points / maxPoints) * 100)}%"></span></div>
                <b>${points}</b>
              </div>`;
          }).join("")}
        </section>
        <section class="card">
          <h2>${bi("pendingReviews")}</h2>
          ${pendingWriting.length + pendingSpeaking.length === 0 ? `<p class="sub">${bi("noPending")}</p>` : ""}
          ${pendingWriting.map((topic) => reviewCard("writing", topic, state.topics[String(topic.id)].writing)).join("")}
          ${pendingSpeaking.map((topic) => reviewCard("speaking", topic, state.topics[String(topic.id)].speaking)).join("")}
        </section>
      </div>
      <section class="card">
        <h2>${bi("sections")}</h2>
        <div class="table-wrap">
          <table class="progress-table">
            <thead>
              <tr>
                <th>${bi("topicWord")}</th>
                <th>${bi("grammar")}</th>
                <th>${bi("exercises")}</th>
                <th>Reading</th>
                <th>Listening</th>
                <th>Writing</th>
                <th>Speaking</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${TOPICS.map(topicRow).join("")}
            </tbody>
          </table>
        </div>
      </section>
      <section class="card">
        <h2>${bi("unlocks")}</h2>
        <p class="sub">${bi("unlockHelp")}</p>
        ${BLOCKS.map((block) => `
          <details class="unlock-block" ${block.id === 1 ? "open" : ""}>
            <summary>${tx(block.kicker)} · ${tx(block.title)}</summary>
            <ul class="unlock-list">
              ${topicsInBlock(block.id).map((topic) => {
                const content = getContent(topic.id);
                const tag = !content ? bi("noContent") : content.status === "exam" ? bi("exam") : bi("ready");
                const on = (state.unlocks || []).includes(topic.id);
                return `
                  <li>
                    <label>
                      <input type="checkbox" data-unlock="${topic.id}" ${on ? "checked" : ""} />
                      ${topic.id}. ${tx(topic.short)}
                      <em>${tag}</em>
                    </label>
                  </li>`;
              }).join("")}
            </ul>
          </details>
        `).join("")}
      </section>
    </main>`;
}

export function bindAdmin() {
  document.getElementById("syncNow")?.addEventListener("click", () => {
    syncNow().then(() => window.dispatchEvent(new HashChangeEvent("hashchange")));
  });
  document.querySelectorAll("[data-unlock]").forEach((input) => {
    input.addEventListener("change", () => {
      setUnlock(Number(input.dataset.unlock), input.checked);
    });
  });
  document.querySelectorAll("form[data-grade]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const score = Math.max(0, Math.min(100, Number(data.get("score"))));
      const feedback = String(data.get("feedback") || "").trim();
      if (!feedback) return;
      const topicId = Number(form.dataset.topic);
      if (form.dataset.grade === "writing") gradeWriting(topicId, { score, feedback });
      else gradeSpeaking(topicId, { score, feedback });
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
  });
}
