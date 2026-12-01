const KEY = "engli.session";

export function getSession() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data?.profile !== "deni" && data?.profile !== "erik") return null;
    return data;
  } catch {
    return null;
  }
}

export function setSession(profile) {
  sessionStorage.setItem(KEY, JSON.stringify({ profile, at: Date.now() }));
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
}
