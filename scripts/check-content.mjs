import { readFileSync, readdirSync } from "node:fs";
import { BLOCKS, TOPICS } from "../src/syllabus.js";

const dir = new URL("../src/content/", import.meta.url);
const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
const byId = {};
for (const name of files) {
  const data = JSON.parse(readFileSync(new URL(name, dir), "utf8"));
  byId[data.id] = data;
}

const errors = [];
if (TOPICS.length !== 58) errors.push(`Se esperaban 58 temas y hay ${TOPICS.length}`);
const ids = TOPICS.map((topic) => topic.id);
if (new Set(ids).size !== 58 || ids[0] !== 1 || ids[57] !== 58) errors.push("Los ids del sílabo no van del 1 al 58");
for (const topic of TOPICS) {
  if (!topic.title.es || !topic.title.en || !topic.short.es || !topic.short.en) errors.push(`Falta título en el tema ${topic.id}`);
  if (/[ÃÂ]/.test(JSON.stringify(topic))) errors.push(`Codificación rara en el tema ${topic.id}`);
}
for (const block of BLOCKS) {
  const count = TOPICS.filter((topic) => topic.id >= block.from && topic.id <= block.to).length;
  if (count !== block.to - block.from + 1) errors.push(`El bloque ${block.id} no cubre sus temas`);
}

function need(id, checks) {
  const topic = byId[id];
  if (!topic) {
    errors.push(`Falta el archivo del tema ${id}`);
    return;
  }
  checks.forEach(([ok, message]) => {
    if (!ok) errors.push(`Tema ${id}: ${message}`);
  });
}

function tracksOf(topic) {
  return topic?.listening?.tracks || [];
}

function wordsIn(track) {
  return (track.sentences || []).join(" ").split(/\s+/).filter(Boolean).length;
}

function checkItem(item, label) {
  if (!item?.type || !item.options?.length || item.answer == null) {
    errors.push(`${label}: pregunta incompleta`);
    return;
  }
  const ids = item.options.map((opt) => opt.id);
  if (new Set(ids).size !== ids.length) errors.push(`${label}: ids de opciones repetidos`);
  if (item.type === "order") {
    if (!Array.isArray(item.answer) || [...item.answer].sort().join("|") !== [...ids].sort().join("|")) {
      errors.push(`${label}: el orden no usa las mismas opciones`);
    }
  } else if (!ids.includes(item.answer)) {
    errors.push(`${label}: la respuesta no está entre las opciones`);
  }
  if (item.sentence && !String(item.sentence).includes("____")) errors.push(`${label}: falta ____`);
}

function readyLesson(id, extra = []) {
  const topic = byId[id];
  const tracks = tracksOf(topic);
  need(id, [
    [topic?.status === "ready", "debe estar listo"],
    [(topic?.grammar || []).length >= 4, "faltan subtemas de gramática"],
    [(topic?.exercises || []).length === 20, "deben ser 20 ejercicios"],
    [(topic?.readings?.[0]?.paragraphs || []).length >= 20, "la lectura necesita 20 párrafos"],
    [tracks.length === 3, "hacen falta 3 audios"],
    [tracks.every((track) => {
      const n = wordsIn(track);
      return n >= 380 && n <= 450 && (track.questions || []).length >= 3;
    }), "cada audio necesita 380-450 palabras y preguntas"],
    [Boolean(topic?.writing?.prompt?.es), "falta el writing"],
    [(topic?.speaking?.prompts || []).length >= 4, "faltan prompts de speaking"],
    [topic?.speaking?.minutes === 15, "speaking debe durar 15 minutos"],
    ...extra,
  ]);
}

for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) readyLesson(id);
need(4, [[Boolean((byId[4]?.readings?.[0]?.paragraphs || []).some((p) => p.image === "oficina")), "falta oficina.jpg en la lectura"]]);

for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
  const topic = byId[id];
  if (!topic) continue;
  (topic.grammar || []).forEach((step) => checkItem(step.quiz, `Tema ${id} gramática ${step.id}`));
  const seen = new Set();
  (topic.exercises || []).forEach((item) => {
    if (seen.has(item.id)) errors.push(`Tema ${id}: ejercicio repetido ${item.id}`);
    seen.add(item.id);
    checkItem(item, `Tema ${id} ejercicio ${item.id}`);
  });
  tracksOf(topic).forEach((track) => {
    (track.questions || []).forEach((item) => checkItem(item, `Tema ${id} audio ${track.id} ${item.id}`));
  });
  const weird = JSON.stringify(topic);
  if (/[ÃÂ]/.test(weird)) errors.push(`Tema ${id}: codificación rara`);
}
need(58, [
  [byId[58]?.status === "exam", "el examen debe marcarse como exam"],
  [["reading", "writing", "listening"].every((id) => (byId[58]?.parts || []).some((part) => part.id === id)), "faltan partes del examen"],
]);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${TOPICS.length} temas, contenido listo en ${Object.keys(byId).join(", ")}`);
