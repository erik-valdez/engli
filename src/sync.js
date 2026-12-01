import { getConfig } from "./config.js";
import { actionForEvent, getState, mergeStates, onSync, replaceFromServer } from "./store.js";

let status = "local";
const listeners = [];
let timer = null;
let pending = null;
let sending = false;

function setStatus(next) {
  status = next;
  listeners.forEach((fn) => fn(status));
}

export function getSyncStatus() {
  return status;
}

export function onSyncStatus(fn) {
  listeners.push(fn);
}

export async function pushState(state, event, action) {
  const cfg = getConfig();
  const url = (cfg.appsScriptUrl || "").trim();
  if (!url) {
    setStatus("local");
    return { ok: true, mode: "local" };
  }
  const res = await fetch(url, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: action || actionForEvent(event),
      learner: "deni",
      token: cfg.apiToken || "",
      event: event || null,
      state,
    }),
  });
  const text = await res.text();
  const data = JSON.parse(text);
  if (!data.ok) throw new Error(data.error || "sync");
  return data;
}

async function pull() {
  const cfg = getConfig();
  const urlValue = (cfg.appsScriptUrl || "").trim();
  if (!urlValue) {
    setStatus("local");
    return;
  }
  const url = new URL(urlValue);
  url.searchParams.set("action", "progress");
  url.searchParams.set("learner", "deni");
  if (cfg.apiToken) url.searchParams.set("token", cfg.apiToken);
  const res = await fetch(url.toString(), { redirect: "follow" });
  const data = JSON.parse(await res.text());
  if (!data.ok) throw new Error(data.error || "pull");
  if (data.state) {
    const merged = mergeStates(getState(), data.state);
    replaceFromServer(merged);
    const localTime = Date.parse(getState().updatedAt || "") || 0;
    const remoteTime = Date.parse(data.state.updatedAt || "") || 0;
    if (localTime > remoteTime) schedulePush(getState(), { type: "sync", detail: "arranque" }, "putState");
  } else if ((Date.parse(getState().updatedAt || "") || 0) > 0) {
    schedulePush(getState(), { type: "sync", detail: "arranque" }, "putState");
  }
  setStatus("ok");
}

async function flush() {
  if (!pending || sending) return;
  const cfg = getConfig();
  if (!(cfg.appsScriptUrl || "").trim()) {
    pending = null;
    setStatus("local");
    return;
  }
  sending = true;
  const job = pending;
  pending = null;
  try {
    setStatus("syncing");
    const data = await pushState(job.state, job.event, job.action);
    if (data.state) replaceFromServer(mergeStates(getState(), data.state));
    setStatus("ok");
  } catch {
    pending = job;
    setStatus("error");
  } finally {
    sending = false;
    if (pending) {
      clearTimeout(timer);
      timer = setTimeout(flush, 2500);
    }
  }
}

export function schedulePush(state, event, action) {
  pending = {
    state: JSON.parse(JSON.stringify(state)),
    event,
    action: action || actionForEvent(event),
  };
  if (!(getConfig().appsScriptUrl || "").trim()) {
    setStatus("local");
    return;
  }
  clearTimeout(timer);
  timer = setTimeout(flush, 700);
}

export async function syncNow() {
  if (!(getConfig().appsScriptUrl || "").trim()) {
    setStatus("local");
    return;
  }
  try {
    await pull();
  } catch {
    setStatus("error");
  }
  await flush();
}

export async function initSync() {
  onSync((state, event) => schedulePush(state, event));
  if (!(getConfig().appsScriptUrl || "").trim()) {
    setStatus("local");
    return;
  }
  try {
    await pull();
  } catch {
    setStatus("error");
  }
}
