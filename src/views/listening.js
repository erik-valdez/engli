import { bi, I18N } from "../i18n.js";
import { listeningQuestions, listeningTracks } from "../content/index.js";
import { finishListening, getState, markListeningHeard, saveListeningAnswer } from "../store.js";
import { esc, formatClock, tx, txf } from "../util.js";
import { buildTimeline, canSpeak, createStoryPlayer, hasVoices } from "../speech.js";
import { bindQuiz, renderQuiz } from "./quiz.js";

function allQuestions(listening) {
  return listeningQuestions(listening);
}

export function renderListening(content, topicId) {
  const tracks = listeningTracks(content.listening);
  const topic = getState().topics[String(topicId)];
  const questions = allQuestions(content.listening);
  const done = Boolean(topic?.listening?.completed);
  const saved = Number(sessionStorage.getItem(`engli.listen.${topicId}`) || 0);
  const trackIndex = Math.min(saved, Math.max(0, tracks.length - 1));
  const track = tracks[trackIndex];
  const trackQuestions = track?.questions || [];
  const cursor = trackQuestions.findIndex((q) => !topic?.listening?.items?.[q.id]?.correct);
  const qIndex = cursor === -1 ? trackQuestions.length : cursor;
  const trackDone = trackQuestions.length > 0 && qIndex >= trackQuestions.length;
  const totalTime = track ? buildTimeline(track.sentences, 0.75).total : 0;
  return `
    <div class="card listening-card">
      <h2>${tx(content.listening?.title) || bi("audioOf")}</h2>
      <p class="sub">${bi("listeningHint")}</p>
      ${canSpeak() ? "" : `<p class="note" id="noVoiceNote">${bi("noVoice")}</p>`}
      <div class="listen-tracks">
        ${tracks.map((item, index) => {
          const seconds = buildTimeline(item.sentences, 0.75).total;
          const ready = (item.questions || []).every((q) => topic?.listening?.items?.[q.id]?.correct);
          return `<button class="listen-track ${index === trackIndex ? "on" : ""}" type="button" data-track="${index}">
            <span>${bi("audioOf")} ${index + 1}${ready ? " ✓" : ""}</span>
            <strong>${tx(item.title)}</strong>
            <small>${formatClock(seconds)}</small>
          </button>`;
        }).join("")}
      </div>
      <div class="player" data-track-index="${trackIndex}">
        <div class="player-hero">
          <button class="play-big" type="button" id="playBtn" aria-pressed="false">
            <span class="play-ico" aria-hidden="true">▶</span>
            <span class="play-label">${bi("play")}</span>
          </button>
          <div class="player-meta">
            <div class="progress-rail" id="progressRail"><div class="progress-fill" id="progressFill"></div></div>
            <div class="time-row"><span id="elapsed">00:00</span><span id="totalTime">${formatClock(totalTime)}</span></div>
          </div>
        </div>
        <div class="player-groups">
          <div class="player-group">
            <span class="label">${bi("rewind")}</span>
            <div class="player-row">
              <button class="chip" type="button" data-rewind="3">−3s</button>
              <button class="chip" type="button" data-rewind="5">−5s</button>
              <button class="chip" type="button" data-rewind="10">−10s</button>
            </div>
          </div>
          <div class="player-group">
            <span class="label">${bi("speed")}</span>
            <div class="player-row">
              <button class="chip on" type="button" id="slowBtn" aria-pressed="false">${bi("normal")}</button>
            </div>
          </div>
          <div class="player-group">
            <span class="label">${bi("tools")}</span>
            <div class="player-row">
              <button class="chip" type="button" id="repeatBtn">${bi("repeatSentence")}</button>
              <button class="chip" type="button" id="transcriptBtn">${bi("showTranscript")}</button>
            </div>
          </div>
        </div>
        <div class="transcript" id="transcript" hidden>
          ${(track?.sentences || []).map((sentence, index) => `<p data-line="${index}">${esc(sentence)}</p>`).join("")}
        </div>
        <button class="btn btn-ghost" type="button" id="toQuestions">${bi("toQuestions")}</button>
      </div>
      <div id="listenQuestions" hidden>
        <h3>${bi("questions")} · ${bi("audioOf")} ${trackIndex + 1}</h3>
        ${done
          ? `<p class="score-lg">${topic.listening.correct || 0} / ${questions.length}</p>`
          : trackDone
            ? `<p class="status ok">${bi("trackDone")}</p>${tracks.slice(trackIndex + 1).some((item) => (item.questions || []).some((q) => !topic?.listening?.items?.[q.id]?.correct)) ? `<button class="btn btn-primary" type="button" id="nextTrackBtn">${bi("nextTrack")}</button>` : ""}`
            : `<div id="listenQuiz">${trackQuestions[qIndex] ? renderQuiz(trackQuestions[qIndex]) : ""}</div>
               <div class="nav-steps"><span></span><button class="btn btn-primary" type="button" id="listenNext" disabled>${bi("continue")}</button></div>`}
      </div>
    </div>`;
}

export function bindListening(root, content, topicId) {
  const tracks = listeningTracks(content.listening);
  const questions = allQuestions(content.listening);
  const topicState = getState().topics[String(topicId)];
  const correctNow = questions.filter((q) => topicState?.listening?.items?.[q.id]?.correct).length;
  if (!topicState?.listening?.completed && questions.length && correctNow >= questions.length) {
    finishListening(topicId, questions.length);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }

  const saved = Number(sessionStorage.getItem(`engli.listen.${topicId}`) || 0);
  const trackIndex = Math.min(saved, Math.max(0, tracks.length - 1));
  const track = tracks[trackIndex];
  const sentences = track?.sentences || [];
  let playing = false;
  let slow = false;
  const playBtn = root.querySelector("#playBtn");
  const transcript = root.querySelector("#transcript");
  const questionsBox = root.querySelector("#listenQuestions");
  const fill = root.querySelector("#progressFill");
  const elapsedEl = root.querySelector("#elapsed");

  const paintPlay = (isPlaying) => {
    playing = isPlaying;
    if (!playBtn) return;
    playBtn.setAttribute("aria-pressed", isPlaying ? "true" : "false");
    playBtn.querySelector(".play-ico").textContent = isPlaying ? "❚❚" : "▶";
    playBtn.querySelector(".play-label").innerHTML = isPlaying ? bi("pause") : bi("play");
  };

  const highlight = (index) => {
    transcript?.querySelectorAll("[data-line]").forEach((line) => {
      const on = Number(line.dataset.line) === index;
      line.classList.toggle("now", on);
      if (on && !transcript.hidden) line.scrollIntoView({ block: "nearest" });
    });
  };

  const openQuestions = () => {
    markListeningHeard(topicId);
    if (questionsBox) questionsBox.hidden = false;
  };

  const player = createStoryPlayer(sentences, {
    onPosition: ({ sentence, playing: isPlaying, elapsed, total }) => {
      paintPlay(isPlaying);
      highlight(sentence);
      if (fill) fill.style.width = `${total ? Math.min(100, (elapsed / total) * 100) : 0}%`;
      if (elapsedEl) elapsedEl.textContent = formatClock(elapsed);
    },
    onEnd: () => {
      paintPlay(false);
      if (fill) fill.style.width = "100%";
      openQuestions();
      const note = root.querySelector("#audioReady");
      if (!note && questionsBox) {
        const p = document.createElement("p");
        p.id = "audioReady";
        p.className = "status ok";
        p.innerHTML = bi("audioReady");
        questionsBox.prepend(p);
      }
    },
    onUnavailable: openQuestions,
    onError: openQuestions,
  });

  playBtn?.addEventListener("click", () => player.toggle());
  root.querySelector("#slowBtn")?.addEventListener("click", () => {
    slow = !slow;
    const btn = root.querySelector("#slowBtn");
    btn.classList.toggle("on", true);
    btn.setAttribute("aria-pressed", slow ? "true" : "false");
    btn.innerHTML = slow ? bi("slow") : bi("normal");
    player.setRate(slow ? 0.6 : 0.75);
    const total = player.get().total;
    const totalEl = root.querySelector("#totalTime");
    if (totalEl) totalEl.textContent = formatClock(total);
  });
  root.querySelectorAll("[data-rewind]").forEach((btn) => {
    btn.addEventListener("click", () => player.rewind(Number(btn.dataset.rewind)));
  });
  root.querySelector("#repeatBtn")?.addEventListener("click", () => player.repeat());
  root.querySelector("#transcriptBtn")?.addEventListener("click", () => {
    const hidden = transcript.hidden;
    transcript.hidden = !hidden;
    root.querySelector("#transcriptBtn").innerHTML = hidden ? bi("hideTranscript") : bi("showTranscript");
  });
  root.querySelector("#toQuestions")?.addEventListener("click", openQuestions);
  root.querySelectorAll("[data-track]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = Number(btn.dataset.track);
      if (next === trackIndex) return;
      player.stop();
      sessionStorage.setItem(`engli.listen.${topicId}`, String(next));
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
  });

  window.setTimeout(() => {
    if (!canSpeak() || hasVoices()) return;
    if (!root.querySelector("#noVoiceNote")) {
      const note = document.createElement("p");
      note.id = "noVoiceNote";
      note.className = "note";
      note.innerHTML = bi("noVoice");
      root.querySelector(".listen-tracks")?.before(note);
    }
    if (transcript) transcript.hidden = false;
    const toggle = root.querySelector("#transcriptBtn");
    if (toggle) toggle.innerHTML = bi("hideTranscript");
  }, 700);

  const topic = getState().topics[String(topicId)];
  const trackQuestions = track?.questions || [];
  const cursor = trackQuestions.findIndex((q) => !topic?.listening?.items?.[q.id]?.correct);
  const qIndex = cursor === -1 ? trackQuestions.length : cursor;
  const quiz = trackQuestions[qIndex];
  const el = root.querySelector(".quiz");
  const next = root.querySelector("#listenNext");
  if (quiz && el) {
    bindQuiz(el, quiz, {
      onSolved: ({ firstTry }) => {
        saveListeningAnswer(topicId, quiz.id, { points: firstTry ? 5 : 2 });
        const feedback = el.querySelector(".feedback");
        const awarded = firstTry ? 5 : 2;
        if (feedback) feedback.innerHTML = txf(`${I18N.correct.es} +${awarded}`, `${I18N.correct.en} +${awarded}`);
        if (next) next.disabled = false;
      },
    });
  }
  root.querySelector("#nextTrackBtn")?.addEventListener("click", () => {
    const fresh = getState().topics[String(topicId)];
    const nextTrack = tracks.findIndex((item, index) => index > trackIndex && (item.questions || []).some((q) => !fresh?.listening?.items?.[q.id]?.correct));
    if (nextTrack >= 0) sessionStorage.setItem(`engli.listen.${topicId}`, String(nextTrack));
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  next?.addEventListener("click", () => {
    const fresh = getState().topics[String(topicId)];
    const correct = questions.filter((q) => fresh?.listening?.items?.[q.id]?.correct).length;
    if (correct >= questions.length) finishListening(topicId, questions.length);
    else if (cursor !== -1 && qIndex >= trackQuestions.length - 1) {
      const nextTrack = tracks.findIndex((item, index) => index > trackIndex && (item.questions || []).some((q) => !fresh?.listening?.items?.[q.id]?.correct));
      if (nextTrack >= 0) sessionStorage.setItem(`engli.listen.${topicId}`, String(nextTrack));
    }
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });

  if (topic?.listening?.heard && questionsBox) questionsBox.hidden = false;

  const stop = () => player.stop();
  window.addEventListener("hashchange", stop, { once: true });
}
