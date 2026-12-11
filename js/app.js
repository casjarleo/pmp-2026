import { APP_VERSION, APP_VERSION_NUMERIC, STORAGE_NS, BANK_BLOB } from "./config/app-config.js";
import { t } from "./config/i18n.js";
import { EXAM } from "./config/eco-config.js";
// v1.8.91: the bank comes from ONE gzip file (data/bank.bin, derived from data/*.js by tools/content/build-bank-blob.mjs). It replaces 36 module
// fetches (3.9 MB) that cost about 210 ms of the cold restore. If the blob cannot be read or decoded, the app falls back to the ES modules.
async function loadBank() {
  if (!BANK_BLOB) return { raw: (await import("../data/index.js")).default, source: "modules" };   // v2.0.0-en: no blob until the new bank is built
  try {
    const res = await fetch("./data/bank.bin");
    if (!res.ok) throw new Error("bank.bin " + res.status);
    const raw = JSON.parse(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).text());
    if (!Array.isArray(raw) || !raw.length) throw new Error("bank.bin empty");
    return { raw, source: "blob" };
  } catch (e) {
    console.warn("Bank blob unavailable, using ES modules", e);
    return { raw: (await import("../data/index.js")).default, source: "modules" };
  }
}
const { raw: BANK_RAW, source: BANK_SOURCE } = await loadBank();
import { validateBank } from "./validators/schema-validator.js";
import { coverageReport } from "./validators/coverage-validator.js";
import { createRepository } from "./storage/repository.js";
import { filterPool, selectStratified, isUnreviewed, freshRank, freshShare } from "./core/selection-engine.js";
import { rng, newSeed } from "./core/random.js";
import { pacePlan, paceStatus, MODE_DEFS, planTimed, planFullExam, coverageCheck, planWithCases, expandDueWithCases, planSectionMock } from "./core/exam-plan.js";
import { multiQuestionCaseIds } from "./core/scenario.js";
import { createSession, normalizeSession, select, setResponse, check, addTime, finalize,
         sectionBounds, canGo, nextSection, isLastSection } from "./core/session-engine.js";
import { scoreSession, updateQuestionStats, gradeFlash } from "./core/scoring-engine.js";
import { dueIds } from "./core/srs-engine.js";
import { createTimer, fmt } from "./core/timer-engine.js";
import { createRouter } from "./ui/router.js";
import { h, mount, $ } from "./ui/dom.js";
import { renderHome } from "./views/home.js";
import { renderSetup } from "./views/setup.js";
import { renderExam } from "./views/exam.js";
import { renderBreak } from "./views/break.js";
import { renderFlash } from "./views/flash.js";
import { renderResults } from "./views/results.js";
import { renderHistory } from "./views/history.js";
import { renderSettings } from "./views/settings.js";
import { renderInfo } from "./views/info.js";
import { renderReadiness } from "./views/readiness.js";
import { assessReadiness } from "./analytics/readiness-engine.js";
import { analyze } from "./analytics/analytics-engine.js";

performance.mark("pmp:app-start");
const TAB_ID = Math.random().toString(36).slice(2) + Date.now().toString(36);
const repo = createRepository();
const FIRST_DATA = repo.hasUserData();          // v1.10.5: read before migrations write anything
const migration = repo.migrate(); repo.dropDoubts();
const audit = validateBank(BANK_RAW);
audit.coverage = coverageReport(audit.valid);
const bank = audit.valid;                                   // solo preguntas sin errores entran al motor
const bankIndex = new Map(bank.map(q => [q.id, q]));
performance.mark("pmp:bank-ready", { detail: { raw: BANK_RAW.length, valid: bank.length, source: BANK_SOURCE } });

let qStart = Date.now(), currentView = "home", examTimer = null, breakTimer = null, tickN = 0;

const ctx = {
  repo, bank, bankIndex, audit, settings: repo.getSettings(),
  session: null, lastSession: null, lastResult: null, setupMode: null, flash: null,
  navigate: v => router.navigate(v),
  rerender: () => render(currentView),
  reload: () => { ctx.settings = repo.getSettings(); applyPrefs(); render(currentView); },
  toast,
  updateSettings(s) { repo.saveSettings(s); ctx.settings = repo.getSettings(); applyPrefs(); render(currentView); },

  readiness: () => assessReadiness(repo.getHistory(), ctx.settings),
  analytics: () => analyze(repo.getHistory(), repo.getStats()),
  launchRecommendation(a) { ctx.start(a.mode, a); },
  pool: f => filterPool(bank, { ...f, includeDrafts: ctx.settings.showDraftQuestions }),
  allowedIds: () => new Set(ctx.pool({}).map(q => q.id)),
  dueCount: () => dueIds(repo.getStats(), ctx.allowedIds()).length,
  openSetup(mode) { ctx.setupMode = mode; router.navigate("setup"); },

  start(mode, opts = {}) {
    const def = MODE_DEFS[mode], seed = newSeed(), rand = rng(seed);
    // v1.8.32: cfg is built after qs is selected. Since at least v1.8.28 cfg read qs before its declaration
    // (temporal dead zone), so every session start threw a ReferenceError.
    const cfg = { mode, seed, feedback: def.feedback, meta: { ...opts } };
    let qs;
    if (mode === "review") {   // v2.4.1-en: a due case question brings its whole scenario
      const r = expandDueWithCases(dueIds(repo.getStats(), ctx.allowedIds()).map(id => bankIndex.get(id)), bank, opts.count); qs = r.questions; cfg.meta.scenarios = r.scenarios;
    }
    else if (def.timed) {
      const pool = ctx.pool({});
      let p;
      if (mode === "full") {
        // v1.9.2 (RM-A): examen completo con sección de casos (escenarios completos) y descansos del ECO; sin escenarios en el banco, tres secciones iguales
        p = planFullExam(pool, rand, { allItems: bank, rank: freshRank(repo.getStats()) }); qs = p.questions;
        Object.assign(cfg, { pretestPool: p.pretestPool });
        cfg.meta.scenarios = p.caseSection.scenarios;
        cfg.meta.caseSection = { scenarios: p.caseSection.scenarios.length, questions: p.caseSection.questions, available: p.caseSection.available, target: p.caseSection.target };
      } else {   // v2.4.2-en: Short mock = one section of the real exam (s1: 40 q / 60 min with 3 cases first; s2, s3: 70 q / 90 min)
        const variant = MODE_DEFS.mock.variants[opts.variant] ? opts.variant : "s1";
        p = planSectionMock(pool, rand, variant, { allItems: bank, rank: freshRank(repo.getStats()) });
        qs = p.questions; cfg.meta.scenarios = p.scenarios; cfg.meta.variant = variant; cfg.meta.mockSection = p.section;
      }
      const fr = freshShare(qs, repo.getStats()); Object.assign(cfg.meta, { freshPct: fr.pct, freshCount: fr.fresh });   // v1.10.4: share of questions new to the user
      Object.assign(cfg, { timeLimitSec: p.timeLimitSec, sections: p.sections, pretest: p.pretest });
      cfg.meta.pace = pacePlan(qs, p.sections, p.timeLimitSec, { full: mode === "full" });   // v2.2.0-en: 240 · 180 · 90 pace plan
      const cov = coverageCheck(pool, p.count);
      cfg.meta.coverageLimited = cov.limited;
      cfg.meta.bankLimited = p.bankLimited || cov.limited;   // either limit excludes the attempt from readiness
    } else if (mode === "flash") {   // v2.4.1-en: flashcards exclude the questions of multi-question case studies
      const multi = multiQuestionCaseIds(bank); qs = selectStratified(ctx.pool(opts).filter(q => !(q.caseId && multi.has(q.caseId))), opts.count, rand);
    } else {   // v2.4.1-en: Learning and Practice keep case studies whole (task filter: a case enters if one of its questions matches)
      const r = planWithCases(ctx.pool(opts), ctx.pool({ ...opts, task: "all" }), bank, opts.count, rand, { task: opts.task, select: (items, k) => selectStratified(items, k, rand) });
      qs = r.questions; cfg.meta.scenarios = r.scenarios;
    }
    if (!qs.length) return toast(t("noQs"));
    Object.assign(cfg.meta, { draftsIncluded: qs.some(q => q.quality?.status === "draft"), unreviewedIncluded: qs.some(isUnreviewed) });
    if (mode === "flash") { ctx.flash = { ids: qs.map(q => q.id), cur: 0, flipped: false, knew: 0 }; return router.navigate("flash"); }
    ctx.session = createSession({ questions: qs, ...cfg }); claimSession();
    persist(); qStart = Date.now(); startClock(); router.navigate("exam");
  },

  setResponse(v, rerender = true) { setResponse(ctx.session,v); persist(); if (rerender) render("exam"); },
  choose(i) { const q = curQ(); select(ctx.session, i, q.type === "multiple"); persist(); render("exam"); },
  setConfidence(v) { ctx.session.items[ctx.session.cur].confidence = v; persist(); render("exam"); },
  checkCurrent() { if (check(ctx.session, curQ()) === null) return; tickTime(); persist(); render("exam"); },
  goTo(i) { const s = ctx.session; if (!canGo(s, i)) return; tickTime(); s.cur = i; persist(); render("exam"); focusStem(); },
  toggleFlag() { const it = ctx.session.items[ctx.session.cur]; it.flagged = !it.flagged; persist(); render("exam"); },
  exitSession() { if (!confirm(t("exitConfirm"))) return; stopClock(); ctx.session = null; clearOwnSession(); router.navigate("home"); },
  takeOverSession() { claimSession(); persist(); toast(t("sessionTakenOver")); render(currentView); },

  endSection() {
    const s = ctx.session, [a, b] = sectionBounds(s);
    const pending = s.items.slice(a, b).filter(x => !x.selected?.length).length;
    if (!confirm(t("endSectionConfirm", { n: pending }))) return;
    tickTime();
    if (isLastSection(s)) return ctx.finishSession(true);
    stopClock(); nextSection(s); s.onBreak = { startedAt: Date.now() }; persist(); router.navigate("break");
  },
  resumeAfterBreak() {
    const s = ctx.session; if (!s?.onBreak) return;
    breakTimer?.pause(); breakTimer = null;
    s.breaksTaken++; s.onBreak = null; persist(); qStart = Date.now(); startClock(); router.navigate("exam");
  },

  finishSession(force = false) {
    const s = ctx.session; if (!s) return;
    const pending = s.items.filter(x => !x.selected?.length).length;
    if (!force && !confirm(t("finishConfirm", { n: pending }))) return;
    tickTime(); stopClock(); finalize(s, bankIndex);
    const r = scoreSession(s, bankIndex, ctx.settings.passThreshold);
    repo.saveStats(updateQuestionStats(repo.getStats(), s));
    repo.addHistory({ date: Date.now(), mode: s.mode, mockSection: s.meta?.mockSection ?? null, ...r, timeLimitSec: s.timeLimitSec, clockMs: s.clockMs,
      freshPct: s.meta?.freshPct ?? null, freshCount: s.meta?.freshCount ?? null, bankLimited: !!s.meta?.bankLimited, coverageLimited: !!s.meta?.coverageLimited, draftsIncluded: !!s.meta?.draftsIncluded, unreviewedIncluded: !!s.meta?.unreviewedIncluded, filters: s.meta });
    clearOwnSession(); ctx.lastSession = s; ctx.lastResult = r; ctx.session = null; router.navigate("results");
  },

  flipFlash() { ctx.flash.flipped = true; render("flash"); },
  gradeFlash(knew) {
    const f = ctx.flash; repo.saveStats(gradeFlash(repo.getStats(), f.ids[f.cur], knew));
    if (knew) f.knew++; f.cur++; f.flipped = false; render("flash"); focusStem();
  }
};

const curQ = () => bankIndex.get(ctx.session.items[ctx.session.cur].qid);
function tickTime() { if (!ctx.session) return; const now = Date.now(); addTime(ctx.session, now - qStart); qStart = now; }
function persist() { if (ctx.session && !ctx.sessionLocked) repo.saveSession(ctx.session); }
function claimSession() { repo.setSessionOwner(TAB_ID); ctx.sessionLocked = false; }
function clearOwnSession() { if (!ctx.sessionLocked) repo.clearSession(); ctx.sessionLocked = false; }
function focusStem() { requestAnimationFrame(() => $("qStem")?.focus({ preventScroll: true })); }
function announce(msg) { const el=$("announcer"); if(!el)return; el.textContent=""; requestAnimationFrame(()=>{el.textContent=msg;}); }

// Reloj del examen: corre solo en vistas de examen; se pausa en descansos.
function startClock() {
  stopClock(); const s = ctx.session; if (!s || s.timeLimitSec == null) return;
  examTimer = createTimer({ limitSec: s.timeLimitSec,
    onTick: ({ elapsed, remaining }) => {
      s.clockMs = elapsed; const el = $("timerDiv");
      if (el) { el.textContent = "⏱ " + fmt(remaining); el.classList.toggle("warn", remaining < 5 * 60e3); }
      updatePace(s, elapsed, remaining);
      if (++tickN % 20 === 0) persist();
    },
    onExpire: () => { toast(t("timeUp")); ctx.finishSession(true); } });
  examTimer.start(s.clockMs || 0);
}
// v2.2.0-en: pace line (240 · 180 · 90 rule, ±10 min) and last call (15 min left with unanswered questions: blanks count as wrong).
function updatePace(s, elapsedMs, remainingMs) {
  const pd = $("paceDiv"), lc = $("lastCall"), [, b] = sectionBounds(s);
  const answered = s.items.slice(0, b).filter(x => x.selected?.length).length, unanswered = s.items.length - s.items.filter(x => x.selected?.length).length;
  const st = paceStatus(s.meta?.pace, elapsedMs / 1000, answered);
  if (pd && st) { const min = Math.round(Math.abs(st.diff) / 60);
    pd.textContent = t("pace_" + st.state, { m: min }) + " · " + t("paceCheckpoints", { c: s.meta.pace.checkpoints.join(" · ") });
    pd.className = "pace pace-" + st.state; }
  const last = remainingMs <= EXAM.lastCallMinutes * 60e3 && unanswered > 0;
  if (lc) { lc.hidden = !last; if (last) lc.textContent = t("lastCall", { m: Math.ceil(remainingMs / 60e3), n: unanswered }); }
  if (last && !s.meta.lastCallShown) { s.meta.lastCallShown = true; toast(t("lastCall", { m: Math.ceil(remainingMs / 60e3), n: unanswered })); }
}
function stopClock() { examTimer?.pause(); examTimer = null; }
function startBreakClock() {
  breakTimer?.pause(); const s = ctx.session;
  breakTimer = createTimer({ limitSec: EXAM.breakMinutes * 60,
    onTick: ({ remaining }) => { const el = $("breakTimer"); if (el) el.textContent = fmt(remaining); },
    onExpire: () => ctx.resumeAfterBreak() });
  breakTimer.start(Math.max(0, Date.now() - s.onBreak.startedAt));
}

const VIEWS = {
  home: renderHome, setup: renderSetup, exam: renderExam, break: renderBreak, flash: renderFlash, results: renderResults,
  history: renderHistory, readiness: renderReadiness, settings: renderSettings, info: renderInfo
};
// v1.8.66: Analytics lives inside History and the bank audit inside Info. Old links (#/analytics, #/bank) still resolve.
const ALIAS = { analytics: "history", bank: "info" };
const ROUTES = { ...VIEWS, ...Object.fromEntries(Object.entries(ALIAS).map(([k, v]) => [k, VIEWS[v]])) };
const NAV = [["home", "navHome"], ["readiness", "navReadiness"], ["history", "navHist"], ["settings", "navSettings"], ["info", "navInfo"]];

function render(view) {
  view = ALIAS[view] || view;
  const s = ctx.session;
  if (s?.onBreak && view !== "break") view = "break";                       // no se puede saltar el estado de descanso
  if (s && !s.onBreak && ["home", "setup", "flash"].includes(view)) view = "exam"; // sesión activa: volver al examen
  if (view === "exam" && (!s || s.onBreak)) view = s?.onBreak ? "break" : "home";
  if (view === "break" && !s?.onBreak) view = s ? "exam" : "home";
  if (view === "results" && !ctx.lastResult) view = "home";
  if (view === "setup" && !ctx.setupMode) view = "home";
  if (view === "flash" && !ctx.flash) view = "home";
  if (location.hash !== "#/" + view) history.replaceState(null, "", "#/" + view);
  const changed = view !== currentView; currentView = view;
  document.body.classList.toggle("in-exam", view === "exam" || view === "break");   // v1.10.4: on small screens the main navigation is hidden during an exam (CSS)
  $("mainTitle").textContent = t("title");
  $("skipLink").textContent = t("skip"); $("nav").setAttribute("aria-label", t("navLabel"));
  mount($("nav"), NAV.map(([v, k]) => h("button", { type: "button", class: v === view ? "active" : "",
    "aria-current": v === view ? "page" : null, onclick: () => router.navigate(v) }, t(k))));
  mount($("app"), VIEWS[view](ctx));
  announce($("app").querySelector("h2")?.textContent || t("title"));
  $("footer").textContent = t("footer", { v: APP_VERSION_NUMERIC });
  if (view === "exam") examTimer?.tick();
  if (view === "break") { if (!breakTimer) startBreakClock(); else breakTimer.tick(); }
  if (changed) { window.scrollTo(0, 0); requestAnimationFrame(() => (["exam", "flash"].includes(view) ? $("qStem") : $("app").querySelector("h2"))?.focus?.({ preventScroll: true })); }
}

function applyPrefs() {
  document.body.classList.toggle("light", ctx.settings.theme === "light");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ctx.settings.theme === "light" ? "#f0f2f5" : "#0d1117");
  $("btnTheme").textContent = ctx.settings.theme === "light" ? "🌙" : "☀️";
}

function toast(msg) { const el = $("toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("show"), 2600); }

const router = createRouter(ROUTES, render);

$("btnTheme").addEventListener("click", () => ctx.updateSettings({ ...ctx.settings, theme: ctx.settings.theme === "light" ? "dark" : "light" }));

document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input,select,textarea")) return;
  const k = e.key.toLowerCase();
  if (currentView === "flash" && ctx.flash && ctx.flash.cur < ctx.flash.ids.length) {
    if (k === " " && !ctx.flash.flipped) { e.preventDefault(); ctx.flipFlash(); }
    else if (ctx.flash.flipped && (k === "n" || k === "y")) ctx.gradeFlash(k === "y");
    return;
  }
  if (currentView !== "exam" || !ctx.session) return;
  const s = ctx.session, it = s.items[s.cur];
  const idx = "abcdef".indexOf(k) >= 0 ? "abcdef".indexOf(k) : "123456".indexOf(k);
  const confIdx = "qwe".indexOf(k);
  if (idx >= 0 && idx < it.order.length) { e.preventDefault(); ctx.choose(idx); }
  else if (confIdx >= 0 && ctx.settings.confidencePrompt) ctx.setConfidence(confIdx + 1);
  else if (k === "arrowleft") ctx.goTo(s.cur - 1);
  else if (k === "arrowright") ctx.goTo(s.cur + 1);
  else if (k === "f") ctx.toggleFlag();
  else if (k === "enter" && e.target.tagName !== "BUTTON") { e.preventDefault();
    if (s.feedback && !it.checked) ctx.checkCurrent(); else ctx.goTo(s.cur + 1); }
});
addEventListener("storage", e => {
  if (e.key !== `${STORAGE_NS}.sessionOwner` || !ctx.session || ctx.sessionLocked) return;
  let owner = null; try { owner = JSON.parse(e.newValue); } catch {}
  if (owner && owner !== TAB_ID) { ctx.sessionLocked = true; toast(t("sessionConflict")); render(currentView); }
});
addEventListener("pagehide", () => { tickTime(); if (examTimer && ctx.session) ctx.session.clockMs = examTimer.elapsed(); persist(); });

applyPrefs();
performance.mark("pmp:before-resume");
const saved = normalizeSession(repo.getSession());
if (saved && saved.items.every(i => bankIndex.has(i.qid)) && confirm(t("resume"))) {
  ctx.session = saved; claimSession(); qStart = Date.now();
  if (!saved.onBreak) startClock();
  history.replaceState(null, "", saved.onBreak ? "#/break" : "#/exam");
} else repo.clearSession();
performance.mark("pmp:after-resume");
// v1.10.5: start screen. With no hash in the URL, a first visit (no saved data) opens Info; with saved data it opens Home. An explicit hash is honored.
if (!location.hash.replace(/^#\/?/, "") && !FIRST_DATA) history.replaceState(null, "", "#/info");
router.start();
performance.mark("pmp:first-render");
if (audit.errors.length) console.warn("Bank validation errors", audit.errors);

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  const hadController = !!navigator.serviceWorker.controller;   // solo notificar actualizaciones reales
  navigator.serviceWorker.register("./sw.js").then(reg => reg.addEventListener("updatefound", () => {
    const nw = reg.installing; nw?.addEventListener("statechange", () => {
      if (nw.state === "activated" && hadController) toast(t("updated")); });
  })).catch(err => console.warn("SW registration failed", err));
}
