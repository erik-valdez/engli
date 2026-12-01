const T = (id, block, es, en, shortEs, shortEn) => ({
  id,
  block,
  title: { es, en },
  short: { es: shortEs, en: shortEn },
});

export const TOPICS = [
  T(1, 1, "El alfabeto y pronunciación inicial", "The alphabet and first pronunciation", "Alfabeto", "Alphabet"),
  T(2, 1, "Saludos y presentaciones", "Greetings and introductions", "Saludos", "Greetings"),
  T(3, 1, "Pronombres sujeto", "Subject pronouns", "El sujeto", "The subject"),
  T(4, 1, "Verbo to be afirmativo", "Verb to be, affirmative", "To be — Afirmativo", "To be — Affirmative"),
  T(5, 1, "Verbo to be negativo y preguntas", "Verb to be, negative and questions", "To be — Negativo", "To be — Negative"),
  T(6, 1, "Información personal, países y nacionalidades", "Personal information, countries and nationalities", "Info personal", "Personal info"),
  T(7, 1, "Sustantivos singular y plural", "Singular and plural nouns", "Sustantivos", "Nouns"),
  T(8, 1, "Artículos a/an/the", "Articles a/an/the", "Artículos", "Articles"),
  T(9, 1, "Adjetivos básicos", "Basic adjectives", "Adjetivos", "Adjectives"),
  T(10, 1, "Posesión (adjetivos posesivos y 's)", "Possession (possessive adjectives and 's)", "Posesión", "Possession"),
  T(11, 1, "Pronombres de objeto y posesivos", "Object and possessive pronouns", "Pronombres", "Pronouns"),

  T(12, 2, "Presente simple afirmativo y ortografía de 3.ª persona", "Present simple affirmative and third-person spelling", "Presente simple", "Present simple"),
  T(13, 2, "Presente simple negativo y preguntas", "Present simple negative and questions", "Negativo y preguntas", "Negative and questions"),
  T(14, 2, "Adverbios de frecuencia", "Adverbs of frequency", "Frecuencia", "Frequency"),
  T(15, 2, "Preguntas Wh-", "Wh- questions", "Preguntas Wh-", "Wh- questions"),
  T(16, 2, "like / love / hate + -ing", "like / love / hate + -ing", "Like / love / hate", "Like / love / hate"),
  T(17, 2, "Días, meses y fechas", "Days, months and dates", "Días y meses", "Days and months"),
  T(18, 2, "La hora", "Telling the time", "La hora", "The time"),
  T(19, 2, "Preposiciones de tiempo in / on / at", "Prepositions of time in / on / at", "In / on / at", "In / on / at"),
  T(20, 2, "Conectores and / but / because / so", "Connectors and / but / because / so", "Conectores", "Connectors"),

  T(21, 3, "There is / are", "There is / are", "There is / are", "There is / are"),
  T(22, 3, "Preposiciones de lugar", "Prepositions of place", "Lugar", "Place"),
  T(23, 3, "Demostrativos", "Demonstratives", "Demostrativos", "Demonstratives"),
  T(24, 3, "Have / has", "Have / has", "Have / has", "Have / has"),
  T(25, 3, "Contables e incontables", "Countable and uncountable nouns", "Contables", "Countables"),
  T(26, 3, "Some / any", "Some / any", "Some / any", "Some / any"),
  T(27, 3, "Much / many / a lot of y how much / how many", "Much / many / a lot of and how much / how many", "Much / many", "Much / many"),
  T(28, 3, "Can / can't", "Can / can't", "Can / can't", "Can / can't"),
  T(29, 3, "Imperativos", "Imperatives", "Imperativos", "Imperatives"),
  T(30, 3, "Adjetivos de color y tamaño", "Color and size adjectives", "Color y tamaño", "Color and size"),
  T(31, 3, "Apariencia y personalidad", "Appearance and personality", "Apariencia", "Appearance"),
  T(32, 3, "Adverbios de modo", "Adverbs of manner", "Adverbios de modo", "Adverbs of manner"),
  T(33, 3, "Comparativos", "Comparatives", "Comparativos", "Comparatives"),
  T(34, 3, "Superlativos", "Superlatives", "Superlativos", "Superlatives"),
  T(35, 3, "Too / enough", "Too / enough", "Too / enough", "Too / enough"),

  T(36, 4, "Present continuous", "Present continuous", "Present continuous", "Present continuous"),
  T(37, 4, "Present simple y present continuous", "Present simple vs present continuous", "Simple vs continuous", "Simple vs continuous"),
  T(38, 4, "Was / were", "Was / were", "Was / were", "Was / were"),
  T(39, 4, "Past simple regular", "Regular past simple", "Pasado regular", "Regular past"),
  T(40, 4, "Past simple irregular (verbos comunes)", "Common irregular past simple", "Pasado irregular", "Irregular past"),
  T(41, 4, "Did / didn't", "Did / didn't", "Did / didn't", "Did / didn't"),
  T(42, 4, "Could / couldn't", "Could / couldn't", "Could / couldn't", "Could / couldn't"),
  T(43, 4, "Past continuous", "Past continuous", "Past continuous", "Past continuous"),
  T(44, 4, "Historias cortas en pasado", "Short stories in the past", "Historias", "Stories"),

  T(45, 5, "going to", "going to", "Going to", "Going to"),
  T(46, 5, "Present continuous para planes", "Present continuous for plans", "Planes", "Plans"),
  T(47, 5, "will", "will", "Will", "Will"),
  T(48, 5, "would like", "would like", "Would like", "Would like"),
  T(49, 5, "should", "should", "Should", "Should"),
  T(50, 5, "have to / must", "have to / must", "Have to / must", "Have to / must"),
  T(51, 5, "Present perfect con ever / never", "Present perfect with ever / never", "Ever / never", "Ever / never"),
  T(52, 5, "Present perfect con just / already / yet", "Present perfect with just / already / yet", "Just / already / yet", "Just / already / yet"),
  T(53, 5, "Preposiciones de movimiento", "Prepositions of movement", "Movimiento", "Movement"),
  T(54, 5, "Precios y compras", "Prices and shopping", "Compras", "Shopping"),
  T(55, 5, "Pedir comida", "Ordering food", "Comida", "Food"),
  T(56, 5, "Pedir direcciones", "Asking for directions", "Direcciones", "Directions"),
  T(57, 5, "Peticiones: Can you / Could you", "Requests: Can you / Could you", "Peticiones", "Requests"),
  T(58, 5, "Examen final tipo A2 Key (Cambridge)", "Final exam, A2 Key style (Cambridge)", "Examen final", "Final exam"),
];

export const BLOCKS = [
  {
    id: 1,
    from: 1,
    to: 11,
    title: { es: "Las primeras oraciones", en: "First sentences" },
    kicker: { es: "Bloque 1 · Repaso A1", en: "Block 1 · A1 review" },
  },
  {
    id: 2,
    from: 12,
    to: 20,
    title: { es: "Oraciones cotidianas", en: "Everyday sentences" },
    kicker: { es: "Bloque 2 · Repaso A1", en: "Block 2 · A1 review" },
  },
  {
    id: 3,
    from: 21,
    to: 35,
    title: { es: "El entorno y las necesidades", en: "Surroundings and needs" },
    kicker: { es: "Bloque 3", en: "Block 3" },
  },
  {
    id: 4,
    from: 36,
    to: 44,
    title: { es: "Hablar del presente y del pasado", en: "Talking about the present and the past" },
    kicker: { es: "Bloque 4", en: "Block 4" },
  },
  {
    id: 5,
    from: 45,
    to: 58,
    title: { es: "Comunicación A2", en: "A2 communication" },
    kicker: { es: "Bloque 5", en: "Block 5" },
  },
];

export function topicById(id) {
  return TOPICS.find((topic) => topic.id === Number(id)) || null;
}

export function topicsInBlock(blockId) {
  const block = BLOCKS.find((item) => item.id === blockId);
  if (!block) return [];
  return TOPICS.filter((topic) => topic.id >= block.from && topic.id <= block.to);
}

export function blockByTopic(id) {
  const topic = topicById(id);
  if (!topic) return null;
  return BLOCKS.find((block) => block.id === topic.block) || null;
}
