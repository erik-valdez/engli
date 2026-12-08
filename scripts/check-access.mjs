const mem = new Map();
globalThis.localStorage = {
  getItem: (key) => (mem.has(key) ? mem.get(key) : null),
  setItem: (key, value) => mem.set(key, String(value)),
  removeItem: (key) => mem.delete(key),
};

const { canStudyState, topicAccess } = await import("../src/access.js");
const { freshState, getState, initStore, replaceFromServer, setUnlock } = await import("../src/store.js");

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

function canStudy(id) {
  const status = id >= 1 && id <= 50 ? "ready" : id === 58 ? "exam" : undefined;
  return canStudyState(id, status, getState());
}

assert(topicAccess({ id: 1, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "el tema 1 empieza disponible");
assert(!topicAccess({ id: 6, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "un tema listo no se abre solo");
assert(topicAccess({ id: 6, status: "ready", completed: false, earlierAllCompleted: false, unlocked: true }), "el desbloqueo da acceso sin marcarlo contestado");
assert(topicAccess({ id: 2, status: "ready", completed: false, earlierAllCompleted: true, unlocked: false }), "terminar el anterior abre el siguiente");
assert(!topicAccess({ id: 3, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "el resto sigue cerrado");
assert(topicAccess({ id: 8, status: "ready", completed: true, earlierAllCompleted: false, unlocked: false }), "un tema ya hecho se puede repasar");
assert(!topicAccess({ id: 11, status: undefined, completed: false, earlierAllCompleted: false, unlocked: false }), "sin contenido no se abre");
assert(!topicAccess({ id: 11, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "el 11 listo sigue cerrado");
assert(topicAccess({ id: 11, status: "ready", completed: false, earlierAllCompleted: true, unlocked: false }), "al terminar los anteriores se abre el 11");
assert(!topicAccess({ id: 21, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "el 21 listo sigue cerrado");
assert(topicAccess({ id: 21, status: "ready", completed: false, earlierAllCompleted: true, unlocked: false }), "al terminar los anteriores se abre el 21");
assert(!topicAccess({ id: 31, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "el 31 listo sigue cerrado");
assert(topicAccess({ id: 31, status: "ready", completed: false, earlierAllCompleted: true, unlocked: false }), "al terminar los anteriores se abre el 31");
assert(!topicAccess({ id: 41, status: "ready", completed: false, earlierAllCompleted: false, unlocked: false }), "el 41 listo sigue cerrado");
assert(topicAccess({ id: 41, status: "ready", completed: false, earlierAllCompleted: true, unlocked: false }), "al terminar los anteriores se abre el 41");
assert(!topicAccess({ id: 58, status: "exam", completed: false, earlierAllCompleted: false, unlocked: false }), "el examen sigue el mismo cierre");

initStore();
const pointsBefore = getState().points;
const topicsBefore = JSON.stringify(getState().topics);
setUnlock(6, true);
const opened = getState();
assert(opened.unlocks.includes(6), "el desbloqueo queda en la lista");
assert(JSON.stringify(opened.topics) === topicsBefore, "desbloquear no crea ni contesta el tema");
assert(opened.points === pointsBefore, "desbloquear no suma puntos");
assert(canStudy(6), "el archivo del 6 más el desbloqueo dan acceso");
assert(!opened.topics["6"], "ese acceso no guarda respuestas");

const finished = {
  grammar: { steps: { 0: { passed: true, points: 10 } }, completed: true },
  exercises: { items: { a: { correct: true, points: 5 } }, cursor: 1, completed: true, points: 5, best: 1 },
  reading: { done: { main: true }, completed: true, points: 15 },
  listening: { items: {}, completed: true, points: 10, heard: true, correct: 1, total: 1 },
  writing: { text: "Hola.", words: 12, paragraphs: 2, status: "pending", points: 10, submittedAt: "2026-12-01T00:00:00.000Z" },
  speaking: { elapsedSec: 60, completed: true, status: "pending", transcript: [], points: 30, submittedAt: "2026-12-01T00:00:00.000Z" },
};
replaceFromServer({
  ...freshState(),
  unlocks: [],
  topics: { 1: finished },
});
assert(getState().topics["1"].completed, "el progreso real se conserva");
assert(canStudy(1), "el tema terminado sigue abierto");
assert(canStudy(2), "al completar el 1 se abre el 2");
assert(!canStudy(3), "el 3 sigue cerrado");
assert(!getState().topics["2"], "abrir el siguiente no lo contesta");
assert(!canStudy(6), "el 6 no queda abierto solo por tener contenido");
assert(!canStudy(11), "el 11 no se abre solo por tener contenido");
assert(!canStudy(21), "el 21 no se abre solo por tener contenido");
assert(!canStudy(31), "el 31 no se abre solo por tener contenido");
assert(!canStudy(41), "el 41 no se abre solo por tener contenido");

const kept = JSON.parse(JSON.stringify(getState().topics["1"]));
setUnlock(8, true);
assert(!getState().topics["8"], "desbloquear el 8 no crea respuestas");
assert(canStudy(8), "el 8 desbloqueado se puede abrir");
assert(JSON.stringify(getState().topics["1"]) === JSON.stringify(kept), "desbloquear no toca el progreso ya ganado");
assert(!canStudy(9), "completar no corre solo: el 9 espera su turno");

console.log("OK: acceso por progreso y desbloqueo, sin marcar contestado");
