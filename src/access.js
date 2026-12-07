/**
 * Acceso, no avance. Un tema se puede abrir si tiene contenido y además
 * es el primero, ya está terminado (para repasarlo), Erik lo desbloqueó,
 * o todos los anteriores están terminados. Tener el archivo listo no abre
 * el tema ni lo marca como contestado.
 */
export function topicAccess({ id, status, completed, earlierAllCompleted, unlocked }) {
  const playable = status === "ready" || status === "exam";
  if (!playable) return false;
  if (completed) return true;
  if (Number(id) === 1) return true;
  if (unlocked) return true;
  return Boolean(earlierAllCompleted);
}

export function canStudyState(id, status, state) {
  const numeric = Number(id);
  let earlierAllCompleted = numeric > 1;
  const topics = state?.topics || {};
  for (let prev = 1; prev < numeric; prev += 1) {
    if (!topics[String(prev)]?.completed) {
      earlierAllCompleted = false;
      break;
    }
  }
  return topicAccess({
    id: numeric,
    status,
    completed: Boolean(topics[String(numeric)]?.completed),
    earlierAllCompleted,
    unlocked: (state?.unlocks || []).map(Number).includes(numeric),
  });
}
