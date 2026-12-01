/** Palabras frecuentes. El glosario del tema gana si repite la clave. */
export const CORE = {
  a: { es: "un, una", ipa: "/ə/" },
  an: { es: "un, una", ipa: "/ən/" },
  the: { es: "el, la, los, las", ipa: "/ðə/" },
  i: { es: "yo", ipa: "/aɪ/" },
  you: { es: "tú / usted", ipa: "/juː/" },
  he: { es: "él", ipa: "/hiː/" },
  she: { es: "ella", ipa: "/ʃiː/" },
  it: { es: "eso (cosa o animal)", ipa: "/ɪt/" },
  we: { es: "nosotros", ipa: "/wiː/" },
  they: { es: "ellos, ellas", ipa: "/ðeɪ/" },
  am: { es: "soy / estoy", ipa: "/æm/" },
  is: { es: "es / está", ipa: "/ɪz/" },
  are: { es: "eres, son, estamos, están", ipa: "/ɑːr/" },
  my: { es: "mi, mis", ipa: "/maɪ/" },
  your: { es: "tu, su", ipa: "/jʊr/" },
  his: { es: "su (de él)", ipa: "/hɪz/" },
  her: { es: "su (de ella) / la", ipa: "/hɜːr/" },
  our: { es: "nuestro", ipa: "/aʊr/" },
  their: { es: "su (de ellos)", ipa: "/ðer/" },
  and: { es: "y", ipa: "/ænd/" },
  or: { es: "o", ipa: "/ɔːr/" },
  but: { es: "pero", ipa: "/bʌt/" },
  to: { es: "a, para", ipa: "/tuː/" },
  of: { es: "de", ipa: "/ʌv/" },
  in: { es: "en, dentro de", ipa: "/ɪn/" },
  on: { es: "en, sobre", ipa: "/ɑːn/" },
  at: { es: "en (lugar o hora)", ipa: "/æt/" },
  for: { es: "para / de (A is for apple)", ipa: "/fɔːr/" },
  with: { es: "con", ipa: "/wɪð/" },
  from: { es: "de, desde", ipa: "/frʌm/" },
  not: { es: "no", ipa: "/nɑːt/" },
  this: { es: "este, esta", ipa: "/ðɪs/" },
  that: { es: "ese, esa", ipa: "/ðæt/" },
  these: { es: "estos, estas", ipa: "/ðiːz/" },
  what: { es: "qué, cuál", ipa: "/wʌt/" },
  who: { es: "quién", ipa: "/huː/" },
  how: { es: "cómo", ipa: "/haʊ/" },
  do: { es: "hacer (auxiliar)", ipa: "/duː/" },
  does: { es: "hace (auxiliar)", ipa: "/dʌz/" },
  have: { es: "tener", ipa: "/hæv/" },
  has: { es: "tiene", ipa: "/hæz/" },
  can: { es: "poder", ipa: "/kæn/" },
  say: { es: "decir", ipa: "/seɪ/" },
  says: { es: "dice", ipa: "/sez/" },
  said: { es: "dijo", ipa: "/sed/" },
  like: { es: "como / gustar", ipa: "/laɪk/" },
  too: { es: "también", ipa: "/tuː/" },
  now: { es: "ahora", ipa: "/naʊ/" },
  today: { es: "hoy", ipa: "/təˈdeɪ/" },
  here: { es: "aquí", ipa: "/hɪr/" },
  there: { es: "allí", ipa: "/ðer/" },
  new: { es: "nuevo, nueva", ipa: "/nuː/" },
  good: { es: "bueno, buena", ipa: "/ɡʊd/" },
  happy: { es: "feliz", ipa: "/ˈhæpi/" },
  name: { es: "nombre", ipa: "/neɪm/" },
  day: { es: "día", ipa: "/deɪ/" },
  first: { es: "primer, primero", ipa: "/fɜːrst/" },
  little: { es: "un poco / pequeño", ipa: "/ˈlɪtəl/" },
  same: { es: "mismo", ipa: "/seɪm/" },
  next: { es: "siguiente / al lado de", ipa: "/nekst/" },
  inside: { es: "dentro", ipa: "/ɪnˈsaɪd/" },
  near: { es: "cerca de", ipa: "/nɪr/" },
  very: { es: "muy", ipa: "/ˈveri/" },
  because: { es: "porque", ipa: "/bɪˈkɔːz/" },
  yes: { es: "sí", ipa: "/jes/" },
  no: { es: "no", ipa: "/noʊ/" },
};

export function lookupWord(raw, glossary) {
  const word = String(raw || "")
    .toLowerCase()
    .replace(/’/g, "'");
  const keys = [word];
  if (word.endsWith("'s")) keys.push(word.slice(0, -2));
  if (word.endsWith("s") && word.length > 3) keys.push(word.slice(0, -1));
  for (const key of keys) {
    if (glossary && glossary[key]) return glossary[key];
    if (CORE[key]) return CORE[key];
  }
  return null;
}
