let cfg = {
  appsScriptUrl: "",
  apiToken: "",
  pins: { deni: "2468", erik: "1357" },
};

export async function loadConfig() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      cfg = {
        ...cfg,
        ...data,
        pins: { ...cfg.pins, ...(data.pins || {}) },
      };
    }
  } catch {
    /* Sin config.json se usan los valores de respaldo. */
  }
  return cfg;
}

export function getConfig() {
  return cfg;
}

export function checkPin(profile, pin) {
  const expected = String(cfg.pins?.[profile] ?? "");
  return expected.length > 0 && String(pin) === expected;
}
