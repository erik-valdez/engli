import { getContent } from "./content/index.js";
import { getState } from "./store.js";
import { TOPICS } from "./syllabus.js";

export function canStudy(id, profile) {
  const content = getContent(id);
  if (!content) return false;
  const playable = content.status === "ready" || content.status === "exam";
  if (!playable) return false;
  if (profile === "erik") return true;
  if (id === 1 && content.status === "ready") return true;
  const state = getState();
  if ((state.unlocks || []).includes(Number(id))) return true;
  for (let prev = 1; prev < Number(id); prev += 1) {
    if (!state.topics[String(prev)]?.completed) return false;
  }
  return true;
}

export function currentTopicId(profile) {
  for (const topic of TOPICS) {
    const content = getContent(topic.id);
    if (!content || content.status !== "ready") continue;
    if (getState().topics[String(topic.id)]?.completed) continue;
    if (canStudy(topic.id, profile)) return topic.id;
  }
  return null;
}

export function visualFor(id, profile) {
  if (getState().topics[String(id)]?.completed) return "done";
  const content = getContent(id);
  if (!content || (content.status !== "ready" && content.status !== "exam")) return "soon";
  if (!canStudy(id, profile)) return "locked";
  if (content.status === "ready" && id === currentTopicId(profile)) return "current";
  return "open";
}
