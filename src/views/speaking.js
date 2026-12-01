import { bi } from "../i18n.js";
import { chatAdapter } from "../ai/adapter.js";
import { completeSpeaking, getState, saveSpeakingProgress } from "../store.js";
import { canRecognize, createRecognizer, speak } from "../speech.js";
import { cutout, esc, formatClock, tx } from "../util.js";

function hits(text, keywords) {
  const norm = text.toLowerCase();
  return (keywords || []).filter((word) => norm.includes(String(word).toLowerCase()));
}

export function renderSpeaking(content, topicId) {
  const speaking = content.speaking;
  const saved = getState().topics[String(topicId)]?.speaking;
  const total = (speaking.minutes || 15) * 60;
  const elapsed = Math.min(saved?.elapsedSec || 0, total);
  const done = Boolean(saved?.completed);
  const transcript = saved?.transcript || [];
  const started = elapsed > 0 || transcript.some((line) => line.role === "learner");
  const unsupported = !canRecognize();
  return `
    <div class="card speaking-card">
      <div class="speaking-head">
        <img class="float-anim" src="${cutout(done ? "lina-celebra" : "lina-explica")}" alt="Lina">
        <div>
          <h2>Speaking</h2>
          <p class="speak-help">${bi("speakLine1")}</p>
          <p class="speak-help">${bi("speakLine2")}</p>
          <p class="speak-help">${bi("speakLine3")}</p>
        </div>
      </div>
      ${done ? `<p class="status ${saved.status === "graded" ? "ok" : "wait"}">${saved.status === "graded" ? bi("graded") : bi("speakingDone")}</p>` : `
        ${started ? "" : `<button class="btn btn-primary btn-xl" type="button" id="startSession">${bi("startSpeaking")}</button>`}
        <div id="sessionLive" ${started ? "" : "hidden"}>
          <div class="timer" id="timer">${formatClock(total - elapsed)}</div>
          <p class="sub center" id="pauseNote" hidden>${bi("sessionPaused")}</p>
          <button class="btn btn-primary btn-xl" type="button" id="resumeSession" hidden>${bi("resumeSession")}</button>
        </div>`}
      <div class="prompt-card" id="promptCard" ${started || done ? "" : "hidden"}>
        <p class="kicker">${bi("partner")}</p>
        <p class="prompt" id="partnerLine"></p>
        <p class="sub" id="partnerTip"></p>
        ${done ? "" : `<button class="btn btn-ghost" type="button" id="nextPrompt">${bi("nextPrompt")}</button>`}
      </div>
      ${saved?.status === "graded" ? `<div class="feedback-box"><strong>${bi("feedback")} · ${saved.score}/100</strong><p>${esc(saved.feedback || "")}</p></div>` : ""}
      ${done ? "" : `
        <div class="mic-wrap" id="micWrap" ${started ? "" : "hidden"}>
          ${unsupported ? "" : `
            <button class="mic" type="button" id="micBtn" aria-pressed="false">${bi("mic")}</button>
            <p class="mic-state" id="micState">${bi("micReady")}</p>`}
          <p class="note" id="micError" hidden></p>
          <p class="live-line" id="liveLine">${bi("liveEmpty")}</p>
          ${unsupported ? `<p class="note">${bi("voiceUnsupported")}</p>` : `
            <button class="linkish" type="button" id="showType">${bi("typeInstead")}</button>`}
          <div id="typeBox" ${unsupported ? "" : "hidden"}>
            <label class="pin-label" for="speakType">${bi("typeFallback")}</label>
            <div class="type-row">
              <input id="speakType" class="text-input" type="text" autocomplete="off" />
              <button class="btn btn-ghost" type="button" id="typeSend">${bi("sendLine")}</button>
            </div>
          </div>
          <button class="btn btn-primary" type="button" id="finishSend">${bi("finishSend")}</button>
        </div>`}
      <div class="transcript" id="speakLog">
        ${transcript.map((line) => `<p class="${line.role}"><strong>${line.role === "learner" ? "Deni" : "Lina"}:</strong> ${esc(line.text)}</p>`).join("")}
      </div>
      <p class="feedback" id="speakFeedback"></p>
    </div>`;
}

export function bindSpeaking(root, content, topicId) {
  const speaking = content.speaking;
  const prompts = speaking.prompts || [];
  const total = (speaking.minutes || 15) * 60;
  const saved = getState().topics[String(topicId)]?.speaking || {};
  if (saved.completed) {
    const lineEl = root.querySelector("#partnerLine");
    const tipEl = root.querySelector("#partnerTip");
    const item = prompts[Math.min(saved.promptIndex || 0, Math.max(0, prompts.length - 1))];
    if (lineEl && item) lineEl.textContent = item.say;
    if (tipEl && item) tipEl.innerHTML = tx(item.tip);
    return;
  }

  let elapsed = saved.elapsedSec || 0;
  let promptIndex = Math.min(saved.promptIndex || 0, Math.max(0, prompts.length - 1));
  let transcript = Array.isArray(saved.transcript) ? saved.transcript.map((line) => ({ ...line })) : [];
  let running = false;
  let last = 0;
  let timerId = null;
  let rec = null;
  let wantListen = false;
  let heard = "";
  let interim = "";
  let restartTimer = null;

  const timerEl = root.querySelector("#timer");
  const lineEl = root.querySelector("#partnerLine");
  const tipEl = root.querySelector("#partnerTip");
  const log = root.querySelector("#speakLog");
  const feedback = root.querySelector("#speakFeedback");
  const mic = root.querySelector("#micBtn");
  const micState = root.querySelector("#micState");
  const live = root.querySelector("#liveLine");
  const micError = root.querySelector("#micError");
  const nextBtn = root.querySelector("#nextPrompt");

  const prompt = () => prompts[promptIndex] || prompts[prompts.length - 1];

  const paintPrompt = () => {
    const item = prompt();
    if (!item) return;
    if (lineEl) lineEl.textContent = item.say;
    if (tipEl) tipEl.innerHTML = tx(item.tip);
    if (nextBtn) {
      const last = promptIndex >= prompts.length - 1;
      nextBtn.disabled = last;
      nextBtn.innerHTML = last ? bi("lastPrompt") : bi("nextPrompt");
    }
  };

  const paintLog = () => {
    if (!log) return;
    log.innerHTML = transcript
      .map((line) => `<p class="${line.role}"><strong>${line.role === "learner" ? "Deni" : "Lina"}:</strong> ${esc(line.text)}</p>`)
      .join("");
    log.scrollTop = log.scrollHeight;
  };

  const setMicState = (state) => {
    if (!mic || !micState) return;
    mic.classList.remove("listening", "processing");
    mic.setAttribute("aria-pressed", state === "listening" ? "true" : "false");
    if (state === "listening") mic.classList.add("listening");
    if (state === "processing") mic.classList.add("processing");
    const key = state === "listening" ? "micListening" : state === "processing" ? "micProcessing" : "micReady";
    micState.innerHTML = bi(key);
  };

  const showError = (html) => {
    if (!micError) return;
    if (!html) {
      micError.hidden = true;
      micError.innerHTML = "";
      return;
    }
    micError.hidden = false;
    micError.innerHTML = html;
    const box = root.querySelector("#typeBox");
    if (box) box.hidden = false;
  };

  const persist = () => {
    if (getState().topics[String(topicId)]?.speaking?.completed) return;
    saveSpeakingProgress(topicId, { elapsedSec: Math.round(elapsed), transcript, promptIndex });
  };

  const stopRec = () => {
    wantListen = false;
    clearTimeout(restartTimer);
    const current = rec;
    rec = null;
    current?.stop?.();
    setMicState("ready");
  };

  const finish = () => {
    if (getState().topics[String(topicId)]?.speaking?.completed) return;
    running = false;
    clearTimeout(timerId);
    stopRec();
    const sent = Math.max(1, Math.round(Math.min(total, elapsed)));
    completeSpeaking(topicId, { transcript, elapsedSec: sent });
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };

  const tick = () => {
    if (!running) return;
    const now = Date.now();
    elapsed += (now - last) / 1000;
    last = now;
    const left = Math.max(0, total - elapsed);
    if (timerEl) {
      timerEl.textContent = formatClock(left);
      timerEl.classList.toggle("warn", left < 60);
    }
    if (left <= 0) {
      elapsed = total;
      finish();
      return;
    }
    if (Math.round(elapsed) % 5 === 0) persist();
    timerId = setTimeout(tick, 250);
  };

  const setRunning = (on) => {
    if (getState().topics[String(topicId)]?.speaking?.completed) return;
    running = on;
    const note = root.querySelector("#pauseNote");
    const resume = root.querySelector("#resumeSession");
    if (note) note.hidden = on;
    if (resume) resume.hidden = on || elapsed <= 0;
    if (on) {
      last = Date.now();
      clearTimeout(timerId);
      tick();
    } else {
      clearTimeout(timerId);
      stopRec();
      persist();
    }
  };

  const revealSession = () => {
    const liveBox = root.querySelector("#sessionLive");
    const card = root.querySelector("#promptCard");
    const wrap = root.querySelector("#micWrap");
    const start = root.querySelector("#startSession");
    if (liveBox) liveBox.hidden = false;
    if (card) card.hidden = false;
    if (wrap) wrap.hidden = false;
    if (start) start.hidden = true;
  };

  const sayCurrent = (resumeMic) => {
    const item = prompt();
    if (!item) return;
    const was = resumeMic || wantListen;
    stopRec();
    speak(item.say, {
      rate: 0.9,
      onend: () => {
        if (was && running) startRec();
      },
    });
  };

  const addLearner = async (text) => {
    const clean = text.trim();
    if (!clean) {
      showError(bi("micNoSpeech"));
      return;
    }
    showError("");
    transcript.push({ role: "learner", text: clean, promptIndex, at: new Date().toISOString() });
    const item = prompt();
    const found = hits(clean, item?.keywords || []);
    if (chatAdapter.enabled) {
      try {
        await chatAdapter.complete(transcript, clean);
      } catch {
        /* El adaptador sigue apagado. */
      }
    }
    paintLog();
    if (feedback) {
      if (!item?.keywords?.length || found.length) {
        feedback.className = "feedback show ok";
        feedback.innerHTML = bi("wellHeard");
      } else {
        feedback.className = "feedback show bad";
        feedback.innerHTML = `${bi("almostKeyword")}: ${esc((item.keywords || []).slice(0, 3).join(", "))}`;
      }
    }
    if (live) live.innerHTML = bi("liveEmpty");
    persist();
  };

  function startRec() {
    if (!canRecognize() || !running) return;
    wantListen = true;
    heard = "";
    interim = "";
    setMicState("listening");
    showError("");
    rec = createRecognizer({
      onText: ({ finalText, interim: liveText }) => {
        if (finalText) heard = `${heard} ${finalText}`.trim();
        interim = liveText || "";
        if (live) live.textContent = `${heard} ${interim}`.trim() || "…";
        if (finalText) {
          setMicState("processing");
          const said = heard;
          heard = "";
          interim = "";
          addLearner(said);
          setMicState(wantListen ? "listening" : "ready");
        }
      },
      onEnd: () => {
        rec = null;
        if (!wantListen) {
          setMicState("ready");
          return;
        }
        setMicState("processing");
        restartTimer = window.setTimeout(() => {
          if (wantListen) startRec();
        }, 250);
      },
      onError: (code) => {
        if (code === "no-speech") {
          showError(bi("micNoSpeech"));
          return;
        }
        wantListen = false;
        if (code === "not-allowed" || code === "service-not-allowed") showError(bi("micDenied"));
        else if (code === "network") showError(bi("micNetwork"));
        else if (code === "unsupported") showError(bi("voiceUnsupported"));
        else showError(bi("micError"));
        setMicState("ready");
      },
    });
    if (!rec) {
      wantListen = false;
      showError(bi("voiceUnsupported"));
    }
  }

  root.querySelector("#startSession")?.addEventListener("click", () => {
    revealSession();
    if (transcript.length === 0 && prompts[0]) {
      transcript.push({ role: "partner", text: prompts[0].say, at: new Date().toISOString() });
    }
    paintPrompt();
    paintLog();
    setRunning(true);
    sayCurrent(false);
    persist();
  });

  root.querySelector("#resumeSession")?.addEventListener("click", () => setRunning(true));

  nextBtn?.addEventListener("click", () => {
    if (promptIndex >= prompts.length - 1) return;
    promptIndex += 1;
    const item = prompt();
    if (item) transcript.push({ role: "partner", text: item.say, at: new Date().toISOString() });
    paintPrompt();
    paintLog();
    persist();
    sayCurrent(wantListen);
  });

  mic?.addEventListener("click", () => {
    if (!running) return;
    if (wantListen) {
      const pending = `${heard} ${interim}`.trim();
      stopRec();
      if (pending) addLearner(pending);
      return;
    }
    startRec();
  });

  root.querySelector("#showType")?.addEventListener("click", () => {
    const box = root.querySelector("#typeBox");
    if (box) box.hidden = false;
  });
  root.querySelector("#typeSend")?.addEventListener("click", () => {
    const input = root.querySelector("#speakType");
    const text = input?.value || "";
    if (input) input.value = "";
    if (!running) return;
    addLearner(text);
  });
  root.querySelector("#speakType")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      root.querySelector("#typeSend")?.click();
    }
  });
  root.querySelector("#finishSend")?.addEventListener("click", finish);

  const started = elapsed > 0 || transcript.some((line) => line.role === "learner");
  paintPrompt();
  paintLog();
  if (timerEl) timerEl.textContent = formatClock(Math.max(0, total - elapsed));
  if (started) {
    revealSession();
    setRunning(false);
    const resume = root.querySelector("#resumeSession");
    if (resume) resume.hidden = false;
    const note = root.querySelector("#pauseNote");
    if (note) note.hidden = false;
  }

  const stop = () => {
    running = false;
    clearTimeout(timerId);
    stopRec();
    persist();
  };
  window.addEventListener("hashchange", stop, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running) setRunning(false);
  });
}
