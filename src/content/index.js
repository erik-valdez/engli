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
