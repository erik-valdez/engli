export function asset(path) {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}assets/${path}`;
}

export function cutout(name) {
  return asset(`cutouts/${name}.png`);
}

export function scene(name) {
  return asset(`gemini/${name}.jpg`);
}

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

export function rich(value) {
  return esc(value)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

export function txf(es, en) {
  return `<span class="lang-es">${es}</span><span class="lang-en">${en}</span>`;
}

export function tx(pair) {
  if (!pair) return "";
  if (typeof pair === "string") return `<span class="lang-es">${rich(pair)}</span>`;
  return txf(rich(pair.es || ""), rich(pair.en || pair.es || ""));
}

export function countWords(text) {
  return (String(text || "").trim().match(/\S+/g) || []).length;
}

export function countParagraphs(text) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => countWords(part) > 0).length;
}

export function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatStudy(ms) {
  const min = Math.floor((ms || 0) / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function yesterdayKey() {
  return dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
}

export function tokenize(text) {
  const re = /[A-Za-z][A-Za-z'’-]*/g;
  const out = [];
  let last = 0;
  let match;
  while ((match = re.exec(text))) {
    if (match.index > last) out.push({ type: "text", text: text.slice(last, match.index) });
    out.push({ type: "word", text: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

export function clone(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}
