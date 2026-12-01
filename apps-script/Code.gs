/**
 * engli — API para la hoja de cálculo.
 * El cliente manda el estado completo. Aquí se mezcla con lo ya guardado
 * para no perder una revisión de Erik ni un desbloqueo más nuevo.
 * Mantén esta mezcla alineada con mergeStates() en src/store.js.
 */

var SHEET = {
  STATE: "Estado",
  PROGRESS: "Progreso",
  WRITING: "Escritura",
  SPEAKING: "Habla",
  EVENTS: "Eventos",
};

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function readBody_(e) {
  try {
    if (e && e.postData && e.postData.contents) return JSON.parse(e.postData.contents);
    if (e && e.parameter && e.parameter.payload) return JSON.parse(e.parameter.payload);
  } catch (err) {
    return { error: String(err) };
  }
  return {};
}

function tokenOk_(token) {
  var expected = PropertiesService.getScriptProperties().getProperty("ENGLI_TOKEN");
  if (!expected) return true;
  return String(token || "") === expected;
}

function ss_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Abre el script desde la hoja (Extensiones > Apps Script).");
  return ss;
}

function sheet_(name, headers) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers && headers.length) sh.appendRow(headers);
  }
  if (headers && sh.getLastRow() === 0) sh.appendRow(headers);
  return sh;
}

function setup() {
  sheet_(SHEET.STATE, ["learner", "json", "updatedAt"]);
  sheet_(SHEET.PROGRESS, ["learner", "topicId", "grammar", "exercises", "reading", "listening", "writing", "speaking", "completed", "points", "updatedAt"]);
  sheet_(SHEET.WRITING, ["learner", "topicId", "text", "words", "status", "score", "feedback", "submittedAt", "gradedAt"]);
  sheet_(SHEET.SPEAKING, ["learner", "topicId", "transcript", "durationSec", "status", "score", "feedback", "submittedAt", "gradedAt"]);
  sheet_(SHEET.EVENTS, ["at", "learner", "type", "topicId", "detail"]);
  SpreadsheetApp.getActiveSpreadsheet().toast("Hojas de engli listas.");
}

function findRow_(sh, learner, topicId) {
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(learner) && String(values[i][1]) === String(topicId)) return i + 1;
  }
  return 0;
}

function readState_(learner) {
  var sh = sheet_(SHEET.STATE, ["learner", "json", "updatedAt"]);
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(learner) && values[i][1]) {
      try {
        return JSON.parse(values[i][1]);
      } catch (err) {
        return null;
      }
    }
  }
  return null;
}

function writeStateCell_(learner, state) {
  var sh = sheet_(SHEET.STATE, ["learner", "json", "updatedAt"]);
  var values = sh.getDataRange().getValues();
  var row = 0;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(learner)) row = i + 1;
  }
  var payload = [learner, JSON.stringify(state), state.updatedAt || ""];
  if (row) sh.getRange(row, 1, 1, 3).setValues([payload]);
  else sh.appendRow(payload);
}

function blankTopic_() {
  return {
    grammar: { steps: {}, completed: false },
    exercises: { items: {}, completed: false, points: 0, best: 0 },
    reading: { done: {}, completed: false, points: 0 },
    listening: { items: {}, completed: false, points: 0 },
    writing: { status: null },
    speaking: { status: null, transcript: [], elapsedSec: 0 },
  };
}

function mergeWriting_(a, b) {
  if (!a || !a.status) return b || a;
  if (!b || !b.status) return a;
  if (a.status === "graded" && b.status !== "graded") return a;
  if (b.status === "graded" && a.status !== "graded") return b;
  if (a.status === "graded" && b.status === "graded") return (a.gradedAt || "") >= (b.gradedAt || "") ? a : b;
  return (b.submittedAt || "") >= (a.submittedAt || "") ? b : a;
}

function mergeSpeaking_(a, b) {
  a = a || blankTopic_().speaking;
  b = b || blankTopic_().speaking;
  if (a.status === "graded" && b.status !== "graded") return a;
  if (b.status === "graded" && a.status !== "graded") return b;
  if (a.status === "graded" && b.status === "graded") return (a.gradedAt || "") >= (b.gradedAt || "") ? a : b;
  var longer = (b.elapsedSec || 0) >= (a.elapsedSec || 0) ? b : a;
  var transcript = (b.transcript || []).length >= (a.transcript || []).length ? b.transcript || [] : a.transcript || [];
  var completed = Boolean(a.completed || b.completed);
  longer.transcript = transcript;
  longer.elapsedSec = Math.max(a.elapsedSec || 0, b.elapsedSec || 0);
  longer.points = Math.max(a.points || 0, b.points || 0);
  longer.completed = completed;
  if (completed && longer.status !== "graded") longer.status = "pending";
  return longer;
}

function mergeStates_(prev, next) {
  if (!prev) return next;
  if (!next) return prev;
  var out = JSON.parse(JSON.stringify(next));
  out.timeStudiedMs = Math.max(prev.timeStudiedMs || 0, next.timeStudiedMs || 0);
  var prevDay = (prev.streak && prev.streak.lastDate) || "";
  var nextDay = (next.streak && next.streak.lastDate) || "";
  out.streak = nextDay > prevDay ? next.streak : prev.streak;
  if (out.streak) out.streak.bonus = Math.max((prev.streak && prev.streak.bonus) || 0, (next.streak && next.streak.bonus) || 0);
  if ((prev.unlockRevision || 0) > (next.unlockRevision || 0)) {
    out.unlocks = prev.unlocks || [];
    out.unlockRevision = prev.unlockRevision || 0;
  }
  out.chests = Object.assign({}, prev.chests || {}, next.chests || {});
  var topics = {};
  var ids = {};
  Object.keys(prev.topics || {}).forEach(function (id) { ids[id] = true; });
  Object.keys(next.topics || {}).forEach(function (id) { ids[id] = true; });
  Object.keys(ids).forEach(function (id) {
    var a = (prev.topics || {})[id] || blankTopic_();
    var b = (next.topics || {})[id] || blankTopic_();
    var steps = Object.assign({}, (a.grammar && a.grammar.steps) || {});
    Object.keys((b.grammar && b.grammar.steps) || {}).forEach(function (key) {
      var step = b.grammar.steps[key];
      if (!steps[key] || !steps[key].passed || (step.points || 0) > (steps[key].points || 0)) steps[key] = step;
    });
    var items = Object.assign({}, (a.exercises && a.exercises.items) || {});
    Object.keys((b.exercises && b.exercises.items) || {}).forEach(function (key) {
      if (!items[key] || b.exercises.items[key].correct) items[key] = b.exercises.items[key];
    });
    topics[id] = {
      grammar: { steps: steps, completed: Boolean((a.grammar && a.grammar.completed) || (b.grammar && b.grammar.completed)) },
      exercises: {
        items: items,
        cursor: Math.max((a.exercises && a.exercises.cursor) || 0, (b.exercises && b.exercises.cursor) || 0),
        completed: Boolean((a.exercises && a.exercises.completed) || (b.exercises && b.exercises.completed)),
        points: Math.max((a.exercises && a.exercises.points) || 0, (b.exercises && b.exercises.points) || 0),
        best: Math.max((a.exercises && a.exercises.best) || 0, (b.exercises && b.exercises.best) || 0),
      },
      reading: {
        done: Object.assign({}, (a.reading && a.reading.done) || {}, (b.reading && b.reading.done) || {}),
        completed: Boolean((a.reading && a.reading.completed) || (b.reading && b.reading.completed)),
        points: Math.max((a.reading && a.reading.points) || 0, (b.reading && b.reading.points) || 0),
      },
      listening: {
        items: Object.assign({}, (a.listening && a.listening.items) || {}, (b.listening && b.listening.items) || {}),
        completed: Boolean((a.listening && a.listening.completed) || (b.listening && b.listening.completed)),
        points: Math.max((a.listening && a.listening.points) || 0, (b.listening && b.listening.points) || 0),
        heard: Boolean((a.listening && a.listening.heard) || (b.listening && b.listening.heard)),
        correct: Math.max((a.listening && a.listening.correct) || 0, (b.listening && b.listening.correct) || 0),
        total: Math.max((a.listening && a.listening.total) || 0, (b.listening && b.listening.total) || 0),
      },
      writing: mergeWriting_(a.writing, b.writing),
      speaking: mergeSpeaking_(a.speaking, b.speaking),
      bonus: Math.max(a.bonus || 0, b.bonus || 0),
      completed: Boolean(a.completed || b.completed),
      points: Math.max(a.points || 0, b.points || 0),
    };
  });
  out.topics = topics;
  var prevTime = Date.parse(prev.updatedAt || "") || 0;
  var nextTime = Date.parse(next.updatedAt || "") || 0;
  out.updatedAt = nextTime >= prevTime ? next.updatedAt : prev.updatedAt;
  return out;
}

function mirror_(learner, state, event) {
  var progress = sheet_(SHEET.PROGRESS, ["learner", "topicId", "grammar", "exercises", "reading", "listening", "writing", "speaking", "completed", "points", "updatedAt"]);
  var writing = sheet_(SHEET.WRITING, ["learner", "topicId", "text", "words", "status", "score", "feedback", "submittedAt", "gradedAt"]);
  var speaking = sheet_(SHEET.SPEAKING, ["learner", "topicId", "transcript", "durationSec", "status", "score", "feedback", "submittedAt", "gradedAt"]);
  var events = sheet_(SHEET.EVENTS, ["at", "learner", "type", "topicId", "detail"]);
  var topics = state.topics || {};
  Object.keys(topics).forEach(function (id) {
    var t = topics[id];
    var row = [
      learner,
      id,
      t.grammar && t.grammar.completed ? "lista" : "",
      t.exercises && t.exercises.completed ? String(t.exercises.points || 0) : "",
      t.reading && t.reading.completed ? "lista" : "",
      t.listening && t.listening.completed ? String(t.listening.correct || 0) + "/" + String(t.listening.total || 0) : "",
      t.writing && t.writing.status ? t.writing.status : "",
      t.speaking && t.speaking.status ? t.speaking.status : "",
      t.completed ? "sí" : "",
      t.points || 0,
      state.updatedAt || "",
    ];
    var at = findRow_(progress, learner, id);
    if (at) progress.getRange(at, 1, 1, row.length).setValues([row]);
    else progress.appendRow(row);
    if (t.writing && t.writing.status) {
      var w = [learner, id, t.writing.text || "", t.writing.words || 0, t.writing.status, t.writing.score, t.writing.feedback || "", t.writing.submittedAt || "", t.writing.gradedAt || ""];
      var wr = findRow_(writing, learner, id);
      if (wr) writing.getRange(wr, 1, 1, w.length).setValues([w]);
      else writing.appendRow(w);
    }
    if (t.speaking && (t.speaking.status || (t.speaking.transcript || []).length)) {
      var transcript = (t.speaking.transcript || []).map(function (line) {
        return (line.role || "") + ": " + (line.text || "");
      }).join("\n");
      var s = [learner, id, transcript, t.speaking.elapsedSec || 0, t.speaking.status || "", t.speaking.score, t.speaking.feedback || "", t.speaking.submittedAt || "", t.speaking.gradedAt || ""];
      var sr = findRow_(speaking, learner, id);
      if (sr) speaking.getRange(sr, 1, 1, s.length).setValues([s]);
      else speaking.appendRow(s);
    }
  });
  if (event && event.type) {
    events.appendRow([event.at || new Date().toISOString(), learner, event.type, event.topicId || "", event.detail || ""]);
  }
}

function save_(body) {
  var learner = body.learner || "deni";
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var prev = readState_(learner);
    var merged = mergeStates_(prev, body.state || {});
    writeStateCell_(learner, merged);
    mirror_(learner, merged, body.event);
    return merged;
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    if (!tokenOk_(params.token)) return json_({ ok: false, error: "token" });
    var action = params.action || "ping";
    if (action === "ping") return json_({ ok: true, service: "engli" });
    if (action === "progress" || action === "state") {
      return json_({ ok: true, learner: params.learner || "deni", state: readState_(params.learner || "deni") });
    }
    return json_({ ok: false, error: "acción desconocida" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var body = readBody_(e);
    if (body.error) return json_({ ok: false, error: "json" });
    if (!tokenOk_(body.token)) return json_({ ok: false, error: "token" });
    var action = body.action || "putState";
    var allowed = {
      saveQuiz: true,
      saveExercise: true,
      saveProgress: true,
      saveWriting: true,
      saveSpeaking: true,
      grade: true,
      putState: true,
    };
    if (!allowed[action]) return json_({ ok: false, error: "acción desconocida" });
    if (!body.state) return json_({ ok: false, error: "falta state" });
    var merged = save_(body);
    return json_({ ok: true, action: action, state: merged });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
