import { canStudyState } from "./access.js";
import { getContent } from "./content/index.js";
import { getState } from "./store.js";
import { TOPICS } from "./syllabus.js";

export function canStudy(id) {
  const content = getContent(id);
  return canStudyState(id, content?.status, getState());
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
