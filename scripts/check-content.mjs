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

need(1, [
  [byId[1]?.status === "ready", "debe estar listo"],
  [(byId[1]?.grammar || []).length >= 4, "faltan subtemas de gramática"],
  [(byId[1]?.exercises || []).length === 20, "deben ser 20 ejercicios"],
  [(byId[1]?.readings?.[0]?.paragraphs || []).length >= 10, "la lectura necesita 10 párrafos"],
  [(byId[1]?.listening?.sentences || []).length >= 6, "el listening está corto"],
  [(byId[1]?.listening?.questions || []).length >= 3, "faltan preguntas de listening"],
  [Boolean(byId[1]?.writing?.prompt?.es), "falta el writing"],
  [(byId[1]?.speaking?.prompts || []).length >= 4, "faltan prompts de speaking"],
  [byId[1]?.speaking?.minutes === 15, "speaking debe durar 15 minutos"],
]);
need(4, [
  [byId[4]?.status === "ready", "debe estar listo"],
  [(byId[4]?.grammar || []).length === 4, "el tema 4 tiene 4 subtemas"],
  [(byId[4]?.exercises || []).length === 20, "deben ser 20 ejercicios"],
  [(byId[4]?.readings?.[0]?.paragraphs || []).length >= 10, "la lectura necesita 10 párrafos"],
  [Boolean((byId[4]?.readings?.[0]?.paragraphs || []).some((p) => p.image === "oficina")), "falta oficina.jpg en la lectura"],
  [(byId[4]?.listening?.questions || []).length >= 3, "faltan preguntas de listening"],
  [byId[4]?.speaking?.minutes === 15, "speaking debe durar 15 minutos"],
]);
need(58, [
  [byId[58]?.status === "exam", "el examen debe marcarse como exam"],
  [["reading", "writing", "listening"].every((id) => (byId[58]?.parts || []).some((part) => part.id === id)), "faltan partes del examen"],
]);

if (!byId[2] && !byId[3]) {
  /* Los temas 2 y 3 se publican después. */
} else {
  errors.push("Los temas 2 y 3 deben seguir como Próximamente, sin archivo.");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${TOPICS.length} temas, contenido listo en ${Object.keys(byId).join(", ")}`);
