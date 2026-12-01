const WORDS_PER_SEC = 2.45;
const CHUNK = 18;

export function mockMicEnabled() {
  if (typeof location === "undefined") return false;
  return new URLSearchParams(location.search).get("mockMic") === "1";
}

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function hasVoices() {
  if (!canSpeak()) return false;
  return window.speechSynthesis.getVoices().length > 0;
}

export function canRecognize() {
  if (mockMicEnabled()) return true;
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function speak(text, { rate = 0.9, lang = "en-US", onend } = {}) {
  if (!canSpeak() || !text) {
    onend?.();
    return false;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  utterance.onend = () => onend?.();
  utterance.onerror = () => onend?.();
  window.speechSynthesis.cancel();
  window.setTimeout(() => {
    window.speechSynthesis.speak(utterance);
  }, 60);
  return true;
}

export function createRecognizer({ onText, onEnd, onError }) {
  if (mockMicEnabled()) return mockRecognizer({ onText, onEnd, onError });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    onError?.("unsupported");
    return null;
  }
  const rec = new SR();
  rec.lang = "en-US";
  rec.interimResults = true;
  rec.continuous = true;
  rec.onresult = (event) => {
    let finalText = "";
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const chunk = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += chunk;
      else interim += chunk;
    }
    onText?.({ finalText, interim });
  };
  rec.onerror = (event) => {
    const code = event.error || "error";
    if (code === "aborted") return;
    onError?.(code);
  };
  rec.onend = () => onEnd?.();
  try {
    rec.start();
  } catch (error) {
    onError?.(error?.message || "start");
    return null;
  }
  return rec;
}

function mockRecognizer({ onText, onEnd }) {
  let stopped = false;
  const timers = [
    window.setTimeout(() => {
      if (!stopped) onText?.({ finalText: "", interim: "Hello" });
    }, 180),
    window.setTimeout(() => {
      if (!stopped) onText?.({ finalText: "Hello, I am Deni.", interim: "" });
    }, 420),
  ];
  return {
    stop() {
      stopped = true;
      timers.forEach((id) => window.clearTimeout(id));
      onEnd?.();
    },
  };
}

export function wordsOf(sentence) {
  return String(sentence || "").trim().split(/\s+/).filter(Boolean);
}

export function buildTimeline(sentences, rate) {
  let at = 0;
  const items = (sentences || []).map((text) => {
    const words = wordsOf(text);
    const seconds = Math.max(1.15, words.length / (WORDS_PER_SEC * rate));
    const start = at;
    at += seconds;
    return { text, words, seconds, start, end: at };
  });
  return { items, total: at, rate };
}

export function locate(timeline, time) {
  if (!timeline.items.length) return { index: 0, local: 0, word: 0, time: 0 };
  const t = Math.max(0, Math.min(time, Math.max(0, timeline.total - 0.05)));
  let index = timeline.items.findIndex((row) => t < row.end);
  if (index < 0) index = timeline.items.length - 1;
  const item = timeline.items[index];
  const local = Math.max(0, t - item.start);
  const word = item.words.length
    ? Math.min(item.words.length - 1, Math.floor((local / item.seconds) * item.words.length))
    : 0;
  return { index, local, word, time: item.start + local };
}

/**
 * Reproductor continuo por frases. La pausa no usa speechSynthesis.pause
 * (en Chrome se queda trabada): cancela y vuelve a hablar desde la frase actual.
 * Cada frase tiene una duración estimada; −3s/−5s/−10s restan ese tiempo.
 */
export function createStoryPlayer(sentences, hooks = {}) {
  let rate = 0.75;
  let timeline = buildTimeline(sentences, rate);
  let index = 0;
  let local = 0;
  let word = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let speakGen = 0;
  let speechState = "idle";

  function elapsed() {
    const item = timeline.items[index];
    if (!item) return timeline.total;
    return item.start + Math.min(local, item.seconds);
  }

  function emit() {
    hooks.onPosition?.({
      sentence: index,
      word,
      playing,
      rate,
      elapsed: elapsed(),
      total: timeline.total,
      ended: index >= timeline.items.length,
    });
  }

  function cancelSpeech() {
    speakGen += 1;
    speechState = "idle";
    window.speechSynthesis?.cancel();
  }

  function startUtterance() {
    const item = timeline.items[index];
    if (!item || !playing) return;
    if (!canSpeak()) {
      speechState = "idle";
      return;
    }
    speakGen += 1;
    const gen = speakGen;
    window.speechSynthesis.cancel();
    const slice = item.words.slice(word, word + CHUNK);
    if (!slice.length) {
      speechState = "done";
      local = item.seconds;
      return;
    }
    const utterance = new SpeechSynthesisUtterance(slice.join(" "));
    utterance.lang = "en-US";
    utterance.rate = rate;
    speechState = "starting";
    utterance.onstart = () => {
      if (gen === speakGen) speechState = "speaking";
    };
    utterance.onend = () => {
      if (gen !== speakGen || !playing) return;
      const nextWord = word + slice.length;
      if (nextWord < item.words.length) {
        word = nextWord;
        startUtterance();
        return;
      }
      speechState = "done";
      local = item.seconds;
    };
    utterance.onerror = (event) => {
      if (gen !== speakGen) return;
      const code = event?.error || "";
      if (code === "interrupted" || code === "canceled" || code === "cancelled") return;
      speechState = "idle";
    };
    window.setTimeout(() => {
      if (gen !== speakGen || !playing) return;
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        speechState = "idle";
      }
    }, 50);
    window.setTimeout(() => {
      if (gen === speakGen && speechState === "starting") speechState = "idle";
    }, 700);
  }

  function advance() {
    index += 1;
    local = 0;
    word = 0;
    speechState = "idle";
    if (index >= timeline.items.length) {
      playing = false;
      cancelSpeech();
      emit();
      hooks.onEnd?.();
      return;
    }
    startUtterance();
    emit();
  }

  function frame(now) {
    if (!playing) return;
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const item = timeline.items[index];
    if (!item) {
      advance();
      return;
    }
    local += dt;
    const waitingOnSpeech = speechState === "speaking" || speechState === "starting";
    const cap = item.seconds + (waitingOnSpeech ? 2 : 0);
    if (local >= item.seconds && speechState === "done") advance();
    else if (local >= item.seconds && !waitingOnSpeech) advance();
    else if (local >= cap) advance();
    else emit();
    if (playing) raf = window.requestAnimationFrame(frame);
  }

  function play() {
    if (!timeline.items.length) {
      hooks.onEnd?.();
      return;
    }
    if (index >= timeline.items.length) {
      index = 0;
      local = 0;
      word = 0;
    }
    playing = true;
    last = performance.now();
    const item = timeline.items[index];
    if (item?.words.length) {
      word = Math.min(item.words.length - 1, Math.floor((Math.min(local, item.seconds) / item.seconds) * item.words.length));
    }
    startUtterance();
    cancelAnimationFrame(raf);
    raf = window.requestAnimationFrame(frame);
    emit();
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    cancelSpeech();
    emit();
  }

  function place(time) {
    const spot = locate(timeline, time);
    index = spot.index;
    local = spot.local;
    word = spot.word;
    if (playing) startUtterance();
    else cancelSpeech();
    emit();
  }

  return {
    play,
    pause() {
      pause();
    },
    toggle() {
      if (playing) pause();
      else play();
    },
    setRate(next) {
      const item = timeline.items[index];
      const frac = item && item.seconds ? Math.min(1, local / item.seconds) : 0;
      rate = next;
      timeline = buildTimeline(sentences, rate);
      if (timeline.items[index]) local = frac * timeline.items[index].seconds;
      if (playing) startUtterance();
      emit();
    },
    rewind(seconds) {
      place(elapsed() - seconds);
    },
    repeat() {
      local = 0;
      word = 0;
      if (!playing) play();
      else startUtterance();
      emit();
    },
    stop() {
      playing = false;
      cancelAnimationFrame(raf);
      cancelSpeech();
    },
    get() {
      return { index, playing, rate, elapsed: elapsed(), total: timeline.total };
    },
  };
}
