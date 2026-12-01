import { bi, I18N } from "../i18n.js";
import { chatAdapter } from "../ai/adapter.js";
import { completeSpeaking, getState, saveSpeakingProgress } from "../store.js";
import { canRecognize, createRecognizer, speak } from "../speech.js";
import { cutout, esc, formatClock, tx, txf } from "../util.js";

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
  return `
    <div class="card speaking-card">
      <div class="speaking-head">
        <img class="float-anim" src="${cutout(done ? "lina-celebra" : "lina-explica")}" alt="Lina">
        <div>
          <h2>Speaking</h2>
          <p class="sub">${tx(speaking.intro) || bi("speakingIntro")}</p>
        </div>
      </div>
      <div class="timer ${elapsed > total - 60 ? "warn" : ""}" id="timer">${formatClock(total - elapsed)}</div>
      ${done ? `<p class="status ${saved.status === "graded" ? "ok" : "wait"}">${saved.status === "graded" ? bi("graded") : bi("speakingDone")}</p>` : `
        <div class="player-controls">
          <button class="btn btn-primary" type="button" id="timerBtn">${bi("play")}</button>
        </div>`}
      <div class="prompt-card">
        <p class="kicker">${bi("partner")}</p>
        <p class="prompt" id="partnerLine"></p>
        <p class="sub" id="partnerTip"></p>
      </div>
      ${saved?.status === "graded" ? `<div class="feedback-box"><strong>${bi("feedback")} · ${saved.score}/100</strong><p>${esc(saved.feedback || "")}</p></div>` : ""}
      <div class="speaking-controls">
        ${done ? "" : `<button class="mic" type="button" id="micBtn" ${canRecognize() ? "" : "hidden"}>${bi("mic")}</button>`}
      </div>
      ${canRecognize() || done ? "" : `<p class="note">${bi("voiceUnsupported")}</p>`}
      ${done ? "" : `
        <label class="pin-label" for="speakType">${bi("typeFallback")}</label>
        <div class="type-row">
          <input id="speakType" class="text-input" type="text" autocomplete="off" />
          <button class="btn btn-ghost" type="button" id="typeSend">${bi("sendLine")}</button>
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
  let elapsed = saved.elapsedSec || 0;
  let promptIndex = saved.promptIndex || 0;
  let transcript = Array.isArray(saved.transcript) ? [...saved.transcript] : [];
  let running = false;
  let last = 0;
  let timerId = null;
  let rec = null;
  let heard = "";
  let interim = "";
  const timerEl = root.querySelector("#timer");
  const timerBtn = root.querySelector("#timerBtn");
  const lineEl = root.querySelector("#partnerLine");
  const tipEl = root.querySelector("#partnerTip");
  const log = root.querySelector("#speakLog");
  const feedback = root.querySelector("#speakFeedback");
  const mic = root.querySelector("#micBtn");

  const prompt = () => prompts[promptIndex % Math.max(prompts.length, 1)];

  const paintPrompt = (sayIt) => {
    const item = prompt();
    if (!item) return;
    if (lineEl) lineEl.textContent = item.say;
    if (tipEl) tipEl.innerHTML = tx(item.tip);
    if (sayIt) speak(item.say, { rate: 0.9 });
  };

  const paintLog = () => {
    if (!log) return;
    log.innerHTML = transcript
      .map((line) => `<p class="${line.role}"><strong>${line.role === "learner" ? "Deni" : "Lina"}:</strong> ${esc(line.text)}</p>`)
      .join("");
    log.scrollTop = log.scrollHeight;
  };

  const persist = () => {
    if (saved.completed || getState().topics[String(topicId)]?.speaking?.completed) return;
    saveSpeakingProgress(topicId, { elapsedSec: Math.round(elapsed), transcript, promptIndex });
  };

  const finish = () => {
    running = false;
    clearTimeout(timerId);
    rec?.stop?.();
    elapsed = total;
    if (timerEl) timerEl.textContent = formatClock(0);
    completeSpeaking(topicId, { transcript, elapsedSec: total });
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
      finish();
      return;
    }
    if (Math.round(elapsed) % 5 === 0) persist();
    timerId = setTimeout(tick, 250);
  };

  const setRunning = (on) => {
    if (getState().topics[String(topicId)]?.speaking?.completed) return;
    running = on;
    if (timerBtn) timerBtn.innerHTML = on ? bi("pause") : (elapsed > 0 ? bi("resume") : bi("play"));
    if (on) {
      last = Date.now();
      tick();
    } else {
      clearTimeout(timerId);
      persist();
    }
  };

  timerBtn?.addEventListener("click", () => setRunning(!running));

  const respond = async (text) => {
    const clean = text.trim();
    if (!clean) {
      if (feedback) {
        feedback.className = "feedback show bad";
        feedback.innerHTML = bi("nothingHeard");
      }
      return;
    }
    transcript.push({ role: "learner", text: clean, at: new Date().toISOString() });
    const item = prompt();
    const found = hits(clean, item?.keywords || []);
    let reply = "";
    if (chatAdapter.enabled) {
      try {
        const ai = await chatAdapter.complete(transcript, clean);
        reply = ai?.text || "";
      } catch {
        reply = "";
      }
    }
    if (!reply) {
      promptIndex += 1;
      reply = prompt()?.say || "";
    }
    if (reply) {
      transcript.push({ role: "partner", text: reply, at: new Date().toISOString() });
      speak(reply, { rate: 0.9 });
    }
    paintPrompt(false);
    if (lineEl && reply) lineEl.textContent = reply;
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
    persist();
  };

  mic?.addEventListener("click", () => {
    if (rec) {
      rec.stop();
      rec = null;
      mic.innerHTML = bi("mic");
      mic.classList.remove("on");
      const said = `${heard} ${interim}`.trim();
      heard = "";
      interim = "";
      if (said) respond(said);
      return;
    }
    heard = "";
    mic.classList.add("on");
    mic.innerHTML = bi("micStop");
    rec = createRecognizer({
      onText: ({ finalText, interim: live }) => {
        if (finalText) heard = `${heard} ${finalText}`.trim();
        interim = live || "";
        if (feedback && (interim || heard)) {
          feedback.className = "feedback show";
          feedback.textContent = `${heard} ${interim}`.trim();
        }
      },
      onEnd: () => {
        mic.classList.remove("on");
        mic.innerHTML = bi("mic");
        rec = null;
      },
      onError: () => {
        mic.classList.remove("on");
        mic.innerHTML = bi("mic");
        rec = null;
      },
    });
  });

  root.querySelector("#typeSend")?.addEventListener("click", () => {
    const input = root.querySelector("#speakType");
    const text = input?.value || "";
    if (input) input.value = "";
    respond(text);
  });
  root.querySelector("#speakType")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      root.querySelector("#typeSend")?.click();
    }
  });

  if (!saved.completed && transcript.length === 0 && prompts[0]) {
    transcript.push({ role: "partner", text: prompts[0].say, at: new Date().toISOString() });
  }
  paintPrompt(!saved.completed && transcript.filter((line) => line.role === "learner").length === 0);
  paintLog();
  if (timerEl) timerEl.textContent = formatClock(Math.max(0, total - elapsed));
  if (timerBtn && elapsed > 0) timerBtn.innerHTML = bi("resume");

  const stop = () => {
    running = false;
    clearTimeout(timerId);
    rec?.stop?.();
    persist();
  };
  window.addEventListener("hashchange", stop, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running) setRunning(false);
  });
}
