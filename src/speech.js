export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function hasVoices() {
  if (!canSpeak()) return false;
  return window.speechSynthesis.getVoices().length > 0;
}

export function canRecognize() {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function speak(text, { rate = 0.9, lang = "en-US" } = {}) {
  if (!canSpeak() || !text) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function createRecognizer({ onText, onEnd, onError }) {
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
  rec.onerror = (event) => onError?.(event.error || "error");
  rec.onend = () => onEnd?.();
  try {
    rec.start();
  } catch (error) {
    onError?.(error?.message || "start");
    return null;
  }
  return rec;
}

/**
 * Reproductor por frases. El retroceso es aproximado:
 * usa límites de palabra cuando el navegador los da y, si no, salta frases.
 */
export function createStoryPlayer(sentences, hooks) {
  let index = 0;
  let wordIndex = 0;
  let playing = false;
  let rate = 0.75;
  let generation = 0;
  let hadBoundary = false;
  let keep = null;

  const wordsOf = (i) => String(sentences[i] || "").split(/\s+/).filter(Boolean);

  function stopKeep() {
    if (keep) {
      clearInterval(keep);
      keep = null;
    }
  }

  function armKeep() {
    if (keep || !canSpeak()) return;
    keep = setInterval(() => {
      if (!playing || !window.speechSynthesis?.speaking) return;
      window.speechSynthesis.pause();
      window.speechSynthesis.resume();
    }, 10000);
  }

  function emit() {
    hooks.onPosition?.({ sentence: index, word: wordIndex, playing, rate, ended: index >= sentences.length });
  }

  function speakFrom(i, w) {
    if (!canSpeak()) {
      playing = false;
      hooks.onUnavailable?.();
      return;
    }
    generation += 1;
    const gen = generation;
    window.speechSynthesis.cancel();
    if (i >= sentences.length) {
      playing = false;
      stopKeep();
      hooks.onEnd?.();
      emit();
      return;
    }
    const words = wordsOf(i);
    const start = Math.min(w, Math.max(0, words.length - 1));
    const text = words.slice(start).join(" ");
    if (!text) {
      index = i + 1;
      wordIndex = 0;
      if (playing) speakFrom(index, 0);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.onboundary = (event) => {
      if (gen !== generation || event.name !== "word") return;
      hadBoundary = true;
      const spoken = text.slice(0, event.charIndex).trim();
      const extra = spoken ? spoken.split(/\s+/).length : 0;
      wordIndex = start + extra;
      emit();
    };
    utterance.onend = () => {
      if (gen !== generation || !playing) return;
      index = i + 1;
      wordIndex = 0;
      if (index >= sentences.length) {
        playing = false;
        stopKeep();
        hooks.onEnd?.();
        emit();
        return;
      }
      emit();
      speakFrom(index, 0);
    };
    utterance.onerror = () => {
      if (gen !== generation) return;
      playing = false;
      stopKeep();
      hooks.onError?.();
    };
    window.setTimeout(() => {
      if (gen !== generation) return;
      window.speechSynthesis.speak(utterance);
    }, 70);
    emit();
  }

  function jumpWords(back) {
    let left = back;
    while (left > 0 && (index > 0 || wordIndex > 0)) {
      if (wordIndex > 0) {
        const step = Math.min(wordIndex, left);
        wordIndex -= step;
        left -= step;
      } else {
        index -= 1;
        wordIndex = wordsOf(index).length;
      }
    }
  }

  return {
    play() {
      if (index >= sentences.length) {
        index = 0;
        wordIndex = 0;
      }
      playing = true;
      armKeep();
      speakFrom(index, wordIndex);
    },
    pause() {
      playing = false;
      generation += 1;
      stopKeep();
      window.speechSynthesis?.cancel();
      emit();
    },
    setRate(next) {
      rate = next;
      if (playing) speakFrom(index, wordIndex);
      else emit();
    },
    rewind(seconds) {
      if (!hadBoundary) {
        const jump = seconds >= 10 ? 2 : 1;
        index = Math.max(0, index - jump);
        wordIndex = 0;
      } else {
        const wordsBack = Math.max(1, Math.round(seconds * 2.3 * rate));
        jumpWords(wordsBack);
      }
      if (playing) speakFrom(index, wordIndex);
      else emit();
    },
    repeat() {
      wordIndex = 0;
      playing = true;
      armKeep();
      speakFrom(index, 0);
    },
    stop() {
      playing = false;
      generation += 1;
      stopKeep();
      window.speechSynthesis?.cancel();
    },
    get() {
      return { index, wordIndex, playing, rate };
    },
  };
}
