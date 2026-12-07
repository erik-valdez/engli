import { BLOCKS } from "./syllabus.js";
import { clone, dayKey, yesterdayKey } from "./util.js";

const KEY = "engli.deni.v1";
const watchers = [];
const syncHandlers = [];
let state = null;
let applyingRemote = false;

function storageGet(key) {
  try {
    if (globalThis.localStorage) return localStorage.getItem(key);
  } catch {
    /* privado o bloqueado */
  }
  return null;
}

function storageSet(key, value) {
  try {
    if (globalThis.localStorage) localStorage.setItem(key, value);
  } catch {
    /* se queda en memoria */
  }
}

function blankTopic() {
  return {
    grammar: { steps: {}, completed: false },
    exercises: { items: {}, cursor: 0, completed: false, points: 0, best: 0 },
    reading: { done: {}, completed: false, points: 0 },
    listening: { items: {}, completed: false, points: 0, heard: false, correct: 0, total: 0 },
    writing: {
      text: "",
      words: 0,
      paragraphs: 0,
      status: null,
      score: null,
      feedback: "",
      submittedAt: null,
      gradedAt: null,
      points: 0,
    },
    speaking: {
      elapsedSec: 0,
      completed: false,
      status: null,
      transcript: [],
      promptIndex: 0,
      score: null,
      feedback: "",
      submittedAt: null,
      gradedAt: null,
      points: 0,
    },
    bonus: 0,
    completed: false,
    points: 0,
  };
}

function normalizeTopic(topic) {
  const base = blankTopic();
  if (!topic) return base;
  return {
    ...base,
    ...topic,
    grammar: { ...base.grammar, ...(topic.grammar || {}), steps: { ...(topic.grammar?.steps || {}) } },
    exercises: { ...base.exercises, ...(topic.exercises || {}), items: { ...(topic.exercises?.items || {}) } },
    reading: { ...base.reading, ...(topic.reading || {}), done: { ...(topic.reading?.done || {}) } },
    listening: { ...base.listening, ...(topic.listening || {}), items: { ...(topic.listening?.items || {}) } },
    writing: { ...base.writing, ...(topic.writing || {}) },
    speaking: {
      ...base.speaking,
      ...(topic.speaking || {}),
      transcript: Array.isArray(topic.speaking?.transcript) ? topic.speaking.transcript : [],
    },
  };
}

export function freshState() {
  return {
    version: 1,
    learner: "deni",
    updatedAt: "",
    points: 0,
    timeStudiedMs: 0,
    streak: { count: 0, lastDate: null, bonus: 0 },
    unlocks: [],
    unlockRevision: 0,
    chests: {},
    topics: {},
    events: [],
  };
}

function normalize(raw) {
  const base = freshState();
  const next = { ...base, ...(raw || {}) };
  next.streak = { ...base.streak, ...(raw?.streak || {}) };
  next.unlocks = Array.isArray(raw?.unlocks) ? raw.unlocks.map(Number) : [];
  next.chests = { ...(raw?.chests || {}) };
  next.events = Array.isArray(raw?.events) ? raw.events.slice(-300) : [];
  next.topics = {};
  Object.entries(raw?.topics || {}).forEach(([id, topic]) => {
    next.topics[id] = normalizeTopic(topic);
  });
  next.timeStudiedMs = Number(next.timeStudiedMs) || 0;
  next.unlockRevision = Number(next.unlockRevision) || 0;
  return next;
}

function touchStreak(target) {
  const today = dayKey();
  if (target.streak.lastDate === today) return;
  if (target.streak.lastDate === yesterdayKey()) target.streak.count += 1;
  else target.streak.count = 1;
  target.streak.lastDate = today;
}

export function recompute(target) {
  let points = 0;
  Object.values(target.topics).forEach((topic) => {
    const grammarPoints = Object.values(topic.grammar.steps || {}).reduce((sum, step) => sum + (step.points || 0), 0);
    const exerciseLive = Object.values(topic.exercises.items || {}).reduce((sum, item) => sum + (item.points || 0), 0);
    const listeningLive = Object.values(topic.listening.items || {}).reduce((sum, item) => sum + (item.points || 0), 0);
    const listeningBonus = topic.listening.completed ? 10 : 0;
    const topicPoints =
      grammarPoints +
      Math.max(topic.exercises.points || 0, exerciseLive) +
      (topic.reading.points || 0) +
      Math.max(topic.listening.points || 0, listeningLive + listeningBonus) +
      (topic.writing.points || 0) +
      (topic.speaking.points || 0) +
      (topic.bonus || 0);
    topic.points = topicPoints;
    topic.completed = Boolean(
      topic.grammar.completed &&
        topic.exercises.completed &&
        topic.reading.completed &&
        topic.listening.completed &&
        (topic.writing.status === "pending" || topic.writing.status === "graded") &&
        topic.speaking.completed
    );
    points += topicPoints;
  });
  BLOCKS.forEach((block) => {
    if (block.id === 5) return;
    const ids = [];
    for (let id = block.from; id <= block.to; id += 1) ids.push(id);
    if (ids.length && ids.every((id) => target.topics[String(id)]?.completed)) target.chests[block.id] = true;
  });
  const chestPoints = Object.values(target.chests).filter(Boolean).length * 20;
  target.points = points + chestPoints;
  return target;
}

function mergeWriting(left, right) {
  if (!left?.status) return right || left;
  if (!right?.status) return left;
  if (left.status === "graded" && right.status !== "graded") return left;
  if (right.status === "graded" && left.status !== "graded") return right;
  if (left.status === "graded" && right.status === "graded") {
    return (left.gradedAt || "") >= (right.gradedAt || "") ? left : right;
  }
  return (right.submittedAt || "") >= (left.submittedAt || "") ? right : left;
}

function mergeSpeaking(left, right) {
  const a = left || blankTopic().speaking;
  const b = right || blankTopic().speaking;
  if (a.status === "graded" && b.status !== "graded") return { ...a, transcript: a.transcript || [] };
  if (b.status === "graded" && a.status !== "graded") return { ...b, transcript: b.transcript || [] };
  if (a.status === "graded" && b.status === "graded") {
    return (a.gradedAt || "") >= (b.gradedAt || "") ? a : b;
  }
  const longer = (b.elapsedSec || 0) >= (a.elapsedSec || 0) ? b : a;
  const transcript = (b.transcript || []).length >= (a.transcript || []).length ? b.transcript || [] : a.transcript || [];
  const completed = Boolean(a.completed || b.completed);
  return {
    ...longer,
    transcript,
    elapsedSec: Math.max(a.elapsedSec || 0, b.elapsedSec || 0),
    points: Math.max(a.points || 0, b.points || 0),
    completed,
    status: completed ? "pending" : longer.status,
    submittedAt: completed ? longer.submittedAt || a.submittedAt || b.submittedAt || new Date().toISOString() : longer.submittedAt,
    promptIndex: Math.max(a.promptIndex || 0, b.promptIndex || 0),
  };
}

function mergeTopic(left, right) {
  const a = normalizeTopic(left);
  const b = normalizeTopic(right);
  const steps = { ...a.grammar.steps };
  Object.entries(b.grammar.steps || {}).forEach(([key, step]) => {
    if (!steps[key]?.passed || (step.points || 0) > (steps[key]?.points || 0)) steps[key] = step;
  });
  const items = { ...a.exercises.items };
  Object.entries(b.exercises.items || {}).forEach(([key, item]) => {
    if (!items[key] || item.correct) items[key] = item;
  });
  const readingDone = { ...a.reading.done, ...b.reading.done };
  const listeningItems = { ...a.listening.items };
  Object.entries(b.listening.items || {}).forEach(([key, item]) => {
    if (!listeningItems[key] || item.correct) listeningItems[key] = item;
  });
  return normalizeTopic({
    grammar: { steps, completed: a.grammar.completed || b.grammar.completed },
    exercises: {
      items,
      cursor: Math.max(a.exercises.cursor || 0, b.exercises.cursor || 0),
      completed: a.exercises.completed || b.exercises.completed,
      points: Math.max(a.exercises.points || 0, b.exercises.points || 0),
      best: Math.max(a.exercises.best || 0, b.exercises.best || 0),
    },
    reading: {
      done: readingDone,
      completed: a.reading.completed || b.reading.completed,
      points: Math.max(a.reading.points || 0, b.reading.points || 0),
    },
    listening: {
      items: listeningItems,
      completed: a.listening.completed || b.listening.completed,
      points: Math.max(a.listening.points || 0, b.listening.points || 0),
      heard: a.listening.heard || b.listening.heard,
      correct: Math.max(a.listening.correct || 0, b.listening.correct || 0),
      total: Math.max(a.listening.total || 0, b.listening.total || 0),
    },
    writing: mergeWriting(a.writing, b.writing),
    speaking: mergeSpeaking(a.speaking, b.speaking),
    bonus: Math.max(a.bonus || 0, b.bonus || 0),
  });
}

export function mergeStates(local, remote) {
  if (!remote) return normalize(local);
  if (!local) return recompute(normalize(remote));
  const left = normalize(local);
  const right = normalize(remote);
  const leftTime = Date.parse(left.updatedAt || "") || 0;
  const rightTime = Date.parse(right.updatedAt || "") || 0;
  const base = rightTime > leftTime ? right : left;
  const out = clone(base);
  out.timeStudiedMs = Math.max(left.timeStudiedMs || 0, right.timeStudiedMs || 0);
  const leftDay = left.streak?.lastDate || "";
  const rightDay = right.streak?.lastDate || "";
  out.streak = rightDay > leftDay ? { ...right.streak } : { ...left.streak };
  out.streak.bonus = Math.max(left.streak?.bonus || 0, right.streak?.bonus || 0);
  if ((right.unlockRevision || 0) > (left.unlockRevision || 0)) {
    out.unlocks = right.unlocks;
    out.unlockRevision = right.unlockRevision;
  } else {
    out.unlocks = left.unlocks;
    out.unlockRevision = left.unlockRevision || 0;
  }
  out.chests = { ...left.chests, ...right.chests };
  const ids = new Set([...Object.keys(left.topics), ...Object.keys(right.topics)]);
  out.topics = {};
  ids.forEach((id) => {
    out.topics[id] = mergeTopic(left.topics[id], right.topics[id]);
  });
  const seen = new Set();
  out.events = [];
  [...left.events, ...right.events]
    .sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")))
    .forEach((event) => {
      const key = `${event.at}|${event.type}|${event.topicId}|${event.detail}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.events.push(event);
    });
  if (out.events.length > 300) out.events = out.events.slice(-300);
  out.updatedAt = rightTime > leftTime ? right.updatedAt : left.updatedAt;
  return recompute(out);
}

function persist() {
  storageSet(KEY, JSON.stringify(state));
}

function emit(event, { sync = true } = {}) {
  if (sync && !applyingRemote) syncHandlers.forEach((fn) => fn(state, event));
  watchers.forEach((fn) => fn(state));
}

function stamp(target) {
  target.updatedAt = new Date().toISOString();
}

export function initStore() {
  try {
    const raw = storageGet(KEY);
    state = raw ? normalize(JSON.parse(raw)) : freshState();
  } catch {
    state = freshState();
  }
  recompute(state);
  persist();
  return state;
}

export function getState() {
  return state;
}

export function ensureTopic(target, topicId) {
  const key = String(topicId);
  if (!target.topics[key]) target.topics[key] = blankTopic();
  return target.topics[key];
}

export function subscribe(fn) {
  watchers.push(fn);
  return () => {
    const index = watchers.indexOf(fn);
    if (index >= 0) watchers.splice(index, 1);
  };
}

export function onSync(fn) {
  syncHandlers.push(fn);
}

export function replaceFromServer(next) {
  applyingRemote = true;
  state = recompute(normalize(next));
  persist();
  applyingRemote = false;
  watchers.forEach((fn) => fn(state));
}

function commit(mutator, event, { skipStreak = false } = {}) {
  mutator(state);
  if (!skipStreak) touchStreak(state);
  stamp(state);
  if (event) {
    state.events.push({ ...event, at: state.updatedAt });
    if (state.events.length > 300) state.events.splice(0, state.events.length - 300);
  }
  recompute(state);
  persist();
  emit(event);
}

export function passGrammarStep(topicId, index, { firstTry }) {
  const key = String(index);
  const existing = state.topics[String(topicId)]?.grammar?.steps?.[key];
  if (existing?.passed) return false;
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.grammar.steps[key] = {
      passed: true,
      firstTry: Boolean(firstTry),
      points: firstTry ? 10 : 5,
    };
  }, { type: "quiz", topicId, detail: `gramática ${Number(index) + 1}` });
  return true;
}

export function completeGrammar(topicId) {
  if (state.topics[String(topicId)]?.grammar?.completed) return;
  commit((draft) => {
    ensureTopic(draft, topicId).grammar.completed = true;
  }, { type: "progress", topicId, detail: "gramática" });
}

export function saveExerciseAnswer(topicId, exerciseId, { points }) {
  const prev = state.topics[String(topicId)]?.exercises?.items?.[exerciseId];
  if (prev?.correct) return;
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.exercises.items[exerciseId] = { correct: true, points, at: new Date().toISOString() };
  }, { type: "exercise", topicId, detail: exerciseId });
}

export function setExerciseCursor(topicId, cursor) {
  const topic = ensureTopic(state, topicId);
  topic.exercises.cursor = cursor;
  stamp(state);
  persist();
  emit(null);
}

export function finishExercises(topicId, total) {
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    const correct = Object.values(topic.exercises.items).filter((item) => item.correct).length;
    const sum = Object.values(topic.exercises.items).reduce((acc, item) => acc + (item.points || 0), 0);
    topic.exercises.best = Math.max(topic.exercises.best || 0, correct);
    topic.exercises.points = Math.max(topic.exercises.points || 0, sum);
    topic.exercises.completed = correct >= total;
    topic.exercises.total = total;
  }, { type: "progress", topicId, detail: "ejercicios" });
}

export function retryExercises(topicId) {
  const topic = ensureTopic(state, topicId);
  topic.exercises.items = {};
  topic.exercises.cursor = 0;
  stamp(state);
  recompute(state);
  persist();
  emit({ type: "progress", topicId, detail: "reintento ejercicios" });
}

export function completeReading(topicId, readingId) {
  if (state.topics[String(topicId)]?.reading?.done?.[readingId]) return false;
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.reading.done[readingId] = true;
    topic.reading.completed = true;
    topic.reading.points = Math.max(topic.reading.points || 0, 15);
  }, { type: "reading", topicId, detail: readingId });
  return true;
}

export function markListeningHeard(topicId) {
  const topic = ensureTopic(state, topicId);
  if (topic.listening.heard) return;
  topic.listening.heard = true;
  stamp(state);
  persist();
  emit(null);
}

export function saveListeningAnswer(topicId, questionId, { points }) {
  const prev = state.topics[String(topicId)]?.listening?.items?.[questionId];
  if (prev?.correct) return;
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.listening.items[questionId] = { correct: true, points };
  }, { type: "listening", topicId, detail: questionId });
}

export function finishListening(topicId, total) {
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    const correct = Object.values(topic.listening.items).filter((item) => item.correct).length;
    const sum = Object.values(topic.listening.items).reduce((acc, item) => acc + (item.points || 0), 0);
    const done = correct >= total;
    topic.listening.correct = correct;
    topic.listening.total = total;
    topic.listening.completed = done;
    topic.listening.heard = true;
    topic.listening.points = Math.max(topic.listening.points || 0, done ? sum + 10 : sum);
  }, { type: "progress", topicId, detail: "listening" });
}

export function submitWriting(topicId, { text, words, paragraphs }) {
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    if (topic.writing.status === "graded") return;
    topic.writing.text = text;
    topic.writing.words = words;
    topic.writing.paragraphs = paragraphs;
    topic.writing.status = "pending";
    topic.writing.submittedAt = new Date().toISOString();
    topic.writing.points = Math.max(topic.writing.points || 0, 10);
    topic.writing.score = null;
    topic.writing.feedback = "";
  }, { type: "writing", topicId, detail: `${words} palabras` });
}

export function gradeWriting(topicId, { score, feedback }) {
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.writing.status = "graded";
    topic.writing.score = score;
    topic.writing.feedback = feedback;
    topic.writing.gradedAt = new Date().toISOString();
  }, { type: "grade", topicId, detail: `writing ${score}` }, { skipStreak: true });
}

export function saveSpeakingProgress(topicId, patch) {
  const topic = ensureTopic(state, topicId);
  if (topic.speaking.status === "graded" || topic.speaking.completed) {
    topic.speaking.transcript = patch.transcript || topic.speaking.transcript;
    stamp(state);
    persist();
    emit(null);
    return;
  }
  topic.speaking.elapsedSec = patch.elapsedSec;
  topic.speaking.transcript = patch.transcript || [];
  topic.speaking.promptIndex = patch.promptIndex || 0;
  topic.speaking.status = "in_progress";
  stamp(state);
  persist();
  emit(null);
}

export function completeSpeaking(topicId, { transcript, elapsedSec }) {
  if (state.topics[String(topicId)]?.speaking?.completed) return false;
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.speaking.completed = true;
    topic.speaking.status = "pending";
    topic.speaking.transcript = transcript || [];
    topic.speaking.elapsedSec = elapsedSec;
    topic.speaking.points = Math.max(topic.speaking.points || 0, 30);
    topic.speaking.submittedAt = new Date().toISOString();
  }, { type: "speaking", topicId, detail: `${elapsedSec}s` });
  return true;
}

export function gradeSpeaking(topicId, { score, feedback }) {
  commit((draft) => {
    const topic = ensureTopic(draft, topicId);
    topic.speaking.status = "graded";
    topic.speaking.score = score;
    topic.speaking.feedback = feedback;
    topic.speaking.gradedAt = new Date().toISOString();
  }, { type: "grade", topicId, detail: `speaking ${score}` }, { skipStreak: true });
}

export function setUnlock(topicId, on) {
  commit((draft) => {
    const id = Number(topicId);
    const set = new Set((draft.unlocks || []).map(Number));
    if (on) set.add(id);
    else set.delete(id);
    draft.unlocks = [...set].sort((a, b) => a - b);
    draft.unlockRevision = (draft.unlockRevision || 0) + 1;
  }, { type: "unlock", topicId, detail: on ? "abre" : "cierra" }, { skipStreak: true });
}

export function addStudyMs(ms) {
  if (!ms || ms < 0) return;
  state.timeStudiedMs = (state.timeStudiedMs || 0) + ms;
  touchStreak(state);
  stamp(state);
  recompute(state);
  persist();
  emit(null);
}

export function actionForEvent(event) {
  if (!event) return "saveProgress";
  if (event.type === "quiz") return "saveQuiz";
  if (event.type === "exercise") return "saveExercise";
  if (event.type === "writing") return "saveWriting";
  if (event.type === "speaking") return "saveSpeaking";
  if (event.type === "grade") return "grade";
  return "saveProgress";
}
