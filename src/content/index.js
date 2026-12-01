const modules = import.meta.glob("./topic-*.json", { eager: true, import: "default" });

const byId = {};
Object.values(modules).forEach((mod) => {
  if (mod && mod.id) byId[Number(mod.id)] = mod;
});

export function getContent(id) {
  return byId[Number(id)] || null;
}

export function listContent() {
  return Object.values(byId).sort((a, b) => a.id - b.id);
}

export function listeningTracks(listening) {
  if (!listening) return [];
  if (Array.isArray(listening.tracks) && listening.tracks.length) {
    return listening.tracks.map((track, index) => ({
      id: track.id || `t${index + 1}`,
      title: track.title || { es: `Audio ${index + 1}`, en: `Audio ${index + 1}` },
      sentences: track.sentences || [],
      questions: track.questions || [],
    }));
  }
  if (listening.sentences?.length) {
    return [{
      id: "main",
      title: listening.title || { es: "Audio", en: "Audio" },
      sentences: listening.sentences,
      questions: listening.questions || [],
    }];
  }
  return [];
}

export function listeningQuestions(listening) {
  return listeningTracks(listening).flatMap((track) => track.questions || []);
}
