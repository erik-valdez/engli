import { bi, I18N } from "../i18n.js";
import { finishListening, getState, markListeningHeard, saveListeningAnswer } from "../store.js";
import { esc, tx, txf } from "../util.js";
import { canSpeak, createStoryPlayer, hasVoices } from "../speech.js";
import { bindQuiz, renderQuiz } from "./quiz.js";

export function renderListening(content, topicId) {
  const listening = content.listening;
  const topic = getState().topics[String(topicId)];
  const heard = Boolean(topic?.listening?.heard) || !canSpeak();
  const done = Boolean(topic?.listening?.completed);
  const questions = listening.questions || [];
  const cursor = questions.findIndex((q) => !topic?.listening?.items?.[q.id]?.correct);
  const qIndex = cursor === -1 ? questions.length : cursor;
  return `
    <div class="card listening-card">
      <h2>${tx(listening.title)}</h2>
      <p class="sub">${bi("listeningHint")}</p>
      ${canSpeak() ? "" : `<p class="note" id="noVoiceNote">${bi("noVoice")}</p>`}
      <div class="player">
        <div class="player-main">
          <button class="btn btn-primary" type="button" id="playBtn">${bi("play")}</button>
          <span class="sentence-count" id="sentenceCount">1 / ${listening.sentences.length}</span>
        </div>
        <div class="player-controls">
          <button class="chip on" type="button" data-rate="0.75">${bi("normal")}</button>
          <button class="chip" type="button" data-rate="0.6">${bi("slow")}</button>
          <button class="chip" type="button" data-rewind="3">−3s</button>
          <button class="chip" type="button" data-rewind="5">−5s</button>
          <button class="chip" type="button" data-rewind="10">−10s</button>
          <button class="chip" type="button" id="repeatBtn">${bi("repeatSentence")}</button>
          <button class="chip" type="button" id="transcriptBtn">${canSpeak() ? bi("showTranscript") : bi("hideTranscript")}</button>
        </div>
        <div class="transcript" id="transcript" ${canSpeak() ? "hidden" : ""}>
          ${listening.sentences.map((sentence, index) => `<p data-line="${index}">${esc(sentence)}</p>`).join("")}
        </div>
        <button class="btn btn-ghost" type="button" id="toQuestions">${bi("toQuestions")}</button>
      </div>
      <div id="listenQuestions" ${heard ? "" : "hidden"}>
        <h3>${bi("questions")}</h3>
        ${done && qIndex >= questions.length
          ? `<p class="score-lg">${topic.listening.correct || 0} / ${questions.length}</p><p class="sub">${topic.listening.points || 0} pts</p>`
          : `<div id="listenQuiz">${questions[qIndex] ? renderQuiz(questions[qIndex]) : ""}</div>
             <div class="nav-steps"><span></span><button class="btn btn-primary" type="button" id="listenNext" disabled>${bi("continue")}</button></div>`}
      </div>
    </div>`;
}

export function bindListening(root, content, topicId) {
  const listening = content.listening;
  const pending = (listening.questions || []).filter((q) => getState().topics[String(topicId)]?.listening?.items?.[q.id]?.correct);
  if (!(getState().topics[String(topicId)]?.listening?.completed) && listening.questions?.length && pending.length >= listening.questions.length) {
    finishListening(topicId, listening.questions.length);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  const sentences = listening.sentences || [];
  let playing = false;
  const playBtn = root.querySelector("#playBtn");
  const count = root.querySelector("#sentenceCount");
  const transcript = root.querySelector("#transcript");
  const questionsBox = root.querySelector("#listenQuestions");

  const highlight = (index) => {
    transcript?.querySelectorAll("[data-line]").forEach((line) => {
      line.classList.toggle("now", Number(line.dataset.line) === index);
    });
    if (count) count.textContent = `${Math.min(index + 1, sentences.length)} / ${sentences.length}`;
  };

  const openQuestions = () => {
    markListeningHeard(topicId);
    if (questionsBox) questionsBox.hidden = false;
  };

  const player = createStoryPlayer(sentences, {
    onPosition: ({ sentence, playing: isPlaying }) => {
      playing = isPlaying;
      highlight(sentence);
      if (playBtn) playBtn.innerHTML = isPlaying ? bi("pause") : bi("play");
    },
    onEnd: () => {
      playing = false;
      if (playBtn) playBtn.innerHTML = bi("play");
      openQuestions();
    },
    onUnavailable: openQuestions,
    onError: openQuestions,
  });

  playBtn?.addEventListener("click", () => {
    if (!canSpeak()) {
      openQuestions();
      return;
    }
    if (playing) player.pause();
    else player.play();
  });
  root.querySelectorAll("[data-rate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll("[data-rate]").forEach((item) => item.classList.remove("on"));
      btn.classList.add("on");
      player.setRate(Number(btn.dataset.rate));
    });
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
  root.querySelector("#toQuestions")?.addEventListener("click", () => {
    if (transcript) transcript.hidden = false;
    openQuestions();
  });
  window.setTimeout(() => {
    if (!canSpeak() || hasVoices()) return;
    const playerBox = root.querySelector(".player");
    if (playerBox && !root.querySelector("#noVoiceNote")) {
      const note = document.createElement("p");
      note.id = "noVoiceNote";
      note.className = "note";
      note.innerHTML = bi("noVoice");
      playerBox.before(note);
    }
    if (transcript) transcript.hidden = false;
  }, 700);

  const topic = getState().topics[String(topicId)];
  const questions = listening.questions || [];
  const cursor = questions.findIndex((q) => !topic?.listening?.items?.[q.id]?.correct);
  const qIndex = cursor === -1 ? questions.length : cursor;
  const quiz = questions[qIndex];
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
  next?.addEventListener("click", () => {
    const fresh = getState().topics[String(topicId)];
    const correct = questions.filter((q) => fresh?.listening?.items?.[q.id]?.correct).length;
    if (correct >= questions.length) finishListening(topicId, questions.length);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });

  root.addEventListener("remove", () => player.stop(), { once: true });
  const stop = () => player.stop();
  window.addEventListener("hashchange", stop, { once: true });
}
