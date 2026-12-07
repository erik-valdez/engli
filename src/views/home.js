import { bi } from "../i18n.js";
import { BLOCKS, topicsInBlock } from "../syllabus.js";
import { getState } from "../store.js";
import { currentTopicId, visualFor } from "../progress.js";
import { cutout, tx } from "../util.js";
import { toast } from "./shell.js";

const CHECK = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>`;
const LOCK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
const SIDES = ["c", "r", "c", "l"];

function listClass(visual) {
  if (visual === "done") return "done";
  if (visual === "current") return "now";
  if (visual === "open") return "open";
  if (visual === "soon") return "soon";
  return "lock";
}

function sidePanel(profile) {
  const current = currentTopicId(profile);
  const block = BLOCKS.find((item) => item.id === (current ? BLOCKS.find((b) => current >= b.from && current <= b.to)?.id : 1)) || BLOCKS[0];
  const topics = topicsInBlock(block.id);
  const done = topics.filter((topic) => getState().topics[String(topic.id)]?.completed).length;
  const pct = Math.round((done / topics.length) * 100);
  const focus = topics.find((topic) => topic.id === current) || topics.find((topic) => visualFor(topic.id, profile) !== "done");
  const nextBlock = BLOCKS.find((item) => item.id === block.id + 1);
  const later = nextBlock
    ? `<p class="side-later">${bi("later")}: ${tx(nextBlock.kicker)} · ${tx(nextBlock.title)}</p>`
    : `<p class="side-later">${bi("lastBlock")}</p>`;
  const start = focus && visualFor(focus.id, profile) !== "soon" && visualFor(focus.id, profile) !== "locked"
    ? `<a class="next-box" href="#/tema/${focus.id}">
        <div>
          <div class="next-label">${bi("next")}</div>
          <div class="next-title">${bi("topicWord")} ${focus.id} · ${tx(focus.short)}</div>
        </div>
        <span class="btn btn-primary">${bi("start")}</span>
      </a>`
    : `<div class="next-box static">
        <div>
          <div class="next-label">${bi("next")}</div>
          <div class="next-title">${focus ? `${bi("topicWord")} ${focus.id} · ${tx(focus.short)}` : ""}</div>
        </div>
        <span class="soon-pill">${bi("soon")}</span>
      </div>`;
  return `
    <aside class="home-side">
      <div class="side-card">
        <nav class="block-nav">
          ${BLOCKS.map((item) => `<a href="#bloque-${item.id}" class="${item.id === block.id ? "on" : ""}">${item.id}</a>`).join("")}
        </nav>
        <div class="kicker">${tx(block.kicker)}</div>
        <h2>${tx(block.title)}</h2>
        <div class="side-progress">
          <div class="bar"><span style="width:${pct}%"></span></div>
          <div class="meta">${done} ${bi("ofTopics")} ${topics.length} ${bi("topicsWord")}</div>
        </div>
        ${start}
        <p class="state-legend">
          <span class="lg done">${bi("stateDone")}</span>
          <span class="lg open">${bi("stateOpen")}</span>
          <span class="lg lock">${bi("stateLocked")}</span>
        </p>
        <ul class="topic-list">
          ${topics.map((topic) => {
            const visual = visualFor(topic.id, profile);
            const mark = visual === "done" ? "✓" : visual === "current" || visual === "open" ? "●" : "○";
            return `<li class="${listClass(visual)}"><span>${mark}</span><span>${topic.id}. ${tx(topic.short)}</span></li>`;
          }).join("")}
        </ul>
        ${later}
      </div>
    </aside>`;
}

function orb(item) {
  if (item.kind === "chest") return `<span class="chest ${item.open ? "open" : ""}" aria-hidden="true">🎁</span>`;
  if (item.kind === "trophy") {
    const locked = item.visual === "locked" || item.visual === "soon";
    return `<span class="trophy ${locked ? "locked" : "open"}" aria-hidden="true">🏆</span>`;
  }
  if (item.visual === "done") return `<span class="orb done">${CHECK}</span>`;
  if (item.visual === "current") return `<span class="orb current">${item.topic.id}</span>`;
  if (item.visual === "open") return `<span class="orb open">${item.topic.id}</span>`;
  return `<span class="orb locked">${LOCK}</span>`;
}

function label(item) {
  if (item.kind === "chest") return `<span class="label">${bi("blockChest")}</span>`;
  const soon = item.visual === "soon" ? `<span class="soon-tag">${bi("soon")}</span>` : "";
  return `<span class="label">${tx(item.topic.short)}${soon}</span>`;
}

function blockPath(block, profile) {
  const topics = topicsInBlock(block.id);
  const items = topics.map((topic) => ({
    kind: topic.id === 58 ? "trophy" : "topic",
    topic,
    visual: visualFor(topic.id, profile),
  }));
  if (block.id < 5) {
    items.push({ kind: "chest", blockId: block.id, open: Boolean(getState().chests[block.id]) });
  }
  let cursor = 12;
  const rows = items.map((item, index) => {
    const hot = item.visual === "current";
    const h = hot ? 230 : 112;
    const mb = hot ? 70 : 0;
    const row = { ...item, hot, h, mb, y: cursor + h / 2, side: SIDES[index % 4] };
    cursor += h + mb;
    return row;
  });
  const total = cursor + 24;
  const xs = { l: 188, c: 360, r: 532 };
  let d = "";
  if (rows.length) {
    d = `M ${xs[rows[0].side]} ${rows[0].y}`;
    for (let i = 1; i < rows.length; i += 1) {
      const a = rows[i - 1];
      const b = rows[i];
      const mid = (a.y + b.y) / 2;
      d += ` C ${xs[a.side]} ${mid}, ${xs[b.side]} ${mid}, ${xs[b.side]} ${b.y}`;
    }
  }
  return `
    <section class="block-path" id="bloque-${block.id}">
      <header class="block-banner">
        <div class="kicker">${tx(block.kicker)}</div>
        <h2>${tx(block.title)}</h2>
      </header>
      <div class="path-wrap" style="height:${total}px">
        <svg class="road" viewBox="0 0 720 ${total}" width="100%" height="${total}" preserveAspectRatio="none" aria-hidden="true">
          <path d="${d}" fill="none" stroke="#f7c2d0" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${d}" fill="none" stroke="#e94f7c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.28"/>
        </svg>
        ${rows.map((row) => {
          const guide = row.visual === "current"
            ? `<div class="guide-slot">
                <button class="start-bubble" type="button" data-go="${row.topic.id}">${bi("start")}</button>
                <img class="float-anim" src="${cutout("lina-saludo")}" alt="Lina">
              </div>`
            : "";
          const go = row.kind === "topic" || row.kind === "trophy" ? `data-go="${row.topic.id}"` : `data-chest="${row.blockId}"`;
          return `
            <div class="node-row ${row.side} ${row.hot ? "hot" : ""}" style="height:${row.h}px;margin-bottom:${row.mb}px">
              <div class="node ${row.visual || ""} ${row.kind}" data-visual="${row.visual || ""}">
                ${guide}
                <button class="node-hit" type="button" ${go}>
                  ${orb(row)}
                  ${label(row)}
                </button>
              </div>
            </div>`;
        }).join("")}
      </div>
    </section>`;
}

export function renderHome(profile) {
  return `
    <main class="home">
      ${sidePanel(profile)}
      <div class="paths">
        ${BLOCKS.map((block) => blockPath(block, profile)).join("")}
      </div>
    </main>`;
}

export function bindHome(profile) {
  document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.go);
      const visual = visualFor(id, profile);
      if (visual === "soon") {
        toast(bi("comingToast"));
        return;
      }
      if (visual === "locked") {
        toast(bi("lockedToast"));
        return;
      }
      location.hash = `#/tema/${id}`;
    });
  });
  document.querySelectorAll("[data-chest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const open = Boolean(getState().chests[btn.dataset.chest]);
      toast(open ? bi("chestOpen") : bi("chestClosed"));
    });
  });
  document.querySelector(".node-row.hot")?.scrollIntoView({ block: "center" });
}
