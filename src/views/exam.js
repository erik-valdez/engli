import { bi } from "../i18n.js";
import { tx } from "../util.js";

export function renderExam(content) {
  return `
    <header class="lesson-head">
      <div class="crumb">${tx(content.model ? { es: content.model, en: content.model } : { es: "Examen", en: "Exam" })}</div>
      <h1>${tx(content.title)}</h1>
    </header>
    <div class="card exam-card">
      <p>${tx(content.note)}</p>
      <p class="sub">${bi("structureNote")}</p>
      ${(content.parts || []).map((part) => `
        <section class="exam-part">
          <h2>${tx(part.title)} <span>${part.minutes || ""} ${bi("minutes")}</span></h2>
          <ol>
            ${(part.tasks || []).map((task) => `
              <li><strong>${task.name}.</strong> ${tx({ es: task.es, en: task.en })}</li>
            `).join("")}
          </ol>
          <p class="soon-pill">${bi("soon")}</p>
        </section>
      `).join("")}
    </div>`;
}

export function bindExam() {}
