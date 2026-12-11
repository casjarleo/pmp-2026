import { STORAGE_NS, STORAGE_SCHEMA, DEFAULT_SETTINGS, LIMITS } from "../config/app-config.js";
import { INTERVALS_DAYS, DAY } from "../core/srs-engine.js";

// Repositorio local versionado. Todo acceso a localStorage pasa por aquí.
export function createRepository(store = globalThis.localStorage) {
  const k = name => `${STORAGE_NS}.${name}`;
  const read = (name, def) => { try { const v = store.getItem(k(name)); return v == null ? def : JSON.parse(v); } catch { return def; } };
  const write = (name, val) => { try { store.setItem(k(name), JSON.stringify(val)); return true; } catch { return false; } };
  const del = name => { try { store.removeItem(k(name)); } catch {} };

  const repo = {
    getSettings: () => sanitizeSettings(read("settings", {})),
    saveSettings: s => write("settings", sanitizeSettings(s)),
    getHistory: () => read("history", []),
    addHistory: e => { const h = repo.getHistory(); h.push(e); write("history", h.slice(-500)); },
    getStats: () => read("qstats", {}),
    // v1.10.5: true once the user has any saved data (settings, attempts, per-question stats or a session). Drives the start screen.
    hasUserData: () => ["settings", "history", "qstats", "session"].some(n => { try { const v = store.getItem(k(n)); if (v == null) return false; const j = JSON.parse(v); return Array.isArray(j) ? j.length > 0 : j && typeof j === "object" ? Object.keys(j).length > 0 : !!j; } catch { return false; } }),
    saveStats: s => write("qstats", s),
    getSession: () => read("session", null),
    saveSession: s => write("session", s),
    clearSession: () => del("session"),
    // v1.8.34: one tab owns the saved session; other tabs stop saving instead of silently overwriting it.
    getSessionOwner: () => read("sessionOwner", null),
    setSessionOwner: id => write("sessionOwner", id),
    clearProgress: () => { del("history"); del("qstats"); del("session"); },
    // v1.8.67: History has two separate actions. Clear deletes the attempt history only; Reset Stats deletes the per-question stats only.
    clearHistory: () => { del("history"); },
    resetStats: () => { del("qstats"); },
    exportAll: () => ({ app: STORAGE_NS, schema: STORAGE_SCHEMA, exportedAt: new Date().toISOString(),
      settings: repo.getSettings(), history: repo.getHistory(), qstats: repo.getStats() }),
    importAll(obj) {
      if (!obj || obj.app !== STORAGE_NS || typeof obj.schema !== "number" || obj.schema > STORAGE_SCHEMA) return false;
      if (!Array.isArray(obj.history) || !obj.qstats || typeof obj.qstats !== "object") return false;
      if (obj.history.some(e => !e || typeof e !== "object" || Array.isArray(e))) return false;
      // v1.8.34: atomic import. Snapshot the current values; if any write or migration fails, restore them all.
      const KEYS = ["settings", "history", "qstats", "schema"];
      const snap = Object.fromEntries(KEYS.map(n => { try { return [n, store.getItem(k(n))]; } catch { return [n, null]; } }));
      const restore = () => { for (const n of KEYS) { try { snap[n] == null ? store.removeItem(k(n)) : store.setItem(k(n), snap[n]); } catch {} } };
      try {
        const ok = write("settings", sanitizeSettings(obj.settings || {})) && write("history", obj.history.slice(-500))
          && write("qstats", obj.qstats) && write("schema", obj.schema);   // v2.3.1-en: "Doubt the key" removed; a "doubts" field in old backups is ignored
        if (!ok) { restore(); return false; }
        runMigrations({ read, write, del, store });   // respaldos antiguos se actualizan
        return true;
      } catch { restore(); return false; }
    },
    // v2.3.1-en: "Doubt the key" was removed; drop its stored list.
    dropDoubts: () => del("doubts"),
    migrate() { return runMigrations({ read, write, del, store }); }
  };
  return repo;
}

const clamp = (v, [a, b], d) => (v !== null && v !== "" && Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : d);

export function sanitizeSettings(s) {
  if (!s || typeof s !== "object" || Array.isArray(s)) s = {};   // v1.8.66: null, strings and arrays (e.g. a stored "null") fall back to the defaults
  const D = DEFAULT_SETTINGS, r = s.readiness || {};
  return {
    theme: s.theme === "light" ? "light" : "dark",
    passThreshold: clamp(s.passThreshold, LIMITS.passThreshold, D.passThreshold),
    readiness: {
      consecutiveMocks: clamp(r.consecutiveMocks, LIMITS.consecutiveMocks, D.readiness.consecutiveMocks),
      minEachMock: clamp(r.minEachMock, LIMITS.percent, D.readiness.minEachMock),
      minAverage: clamp(r.minAverage, LIMITS.percent, D.readiness.minAverage),
      minDomain: clamp(r.minDomain, LIMITS.percent, D.readiness.minDomain)
    },
    // v1.8.32: unreviewed content is opt-in. Only an explicit true enables it (before, a missing value enabled it).
    showDraftQuestions: s.showDraftQuestions === true,
    confidencePrompt: s.confidencePrompt !== false
  };
}

// Migraciones encadenadas. Cada una lleva el esquema de N-1 a N.
// v2.0.0-en: fresh storage namespace, so the migrations of the 1.x line (v0.1 history import, SRS seeding, draft opt-in reset) no longer apply.
const MIGRATIONS = {
  1: () => ({ fresh: true })
};

function runMigrations(ctx) {
  const from = ctx.read("schema", 0), log = [];
  // v1.8.34: the schema advances only after a step completes and is saved; a failed step stops and is retried next start.
  for (let v = from + 1; v <= STORAGE_SCHEMA; v++) {
    let res; try { res = MIGRATIONS[v]?.(ctx) || {}; } catch (e) { log.push({ v, failed: true }); break; }
    if (!ctx.write("schema", v)) { log.push({ v, failed: true }); break; }
    log.push({ v, ...res });
  }
  return { from, to: STORAGE_SCHEMA, log };
}
