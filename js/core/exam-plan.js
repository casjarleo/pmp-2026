import { EXAM, DOMAINS } from "../config/eco-config.js";
import { apportion, preferFresh, pickByApproach } from "./selection-engine.js";
import { shuffle } from "./random.js";
import { completeScenarios, hasCaseId, multiQuestionCaseIds } from "./scenario.js";

// Definición de modos. Los modos cronometrados escalan tiempo y pretest si el banco no alcanza.
export const MODE_DEFS = Object.freeze({
  learn:    { feedback: true,  timed: false, counts: [10, 20, 30, 60] },
  practice: { feedback: false, timed: false, counts: [10, 20, 30, 60] },
  // v2.4.2-en: Short mock = one section of the real exam. Section 1: 40 questions, 60 min, opens with 3 case studies (15 questions);
  // sections 2 and 3 (identical format): 70 independent questions, 90 min. Minutes and sizes come from EXAM (240 · 180 · 90 rule).
  mock:     { feedback: false, timed: true, count: EXAM.sectionSizes[0], minutes: EXAM.sectionMinutes[0], sections: 1, pretest: 0,
              variants: { s1: { section: 1, count: EXAM.sectionSizes[0], minutes: EXAM.sectionMinutes[0], scenarios: EXAM.caseScenarios },
                          s2: { section: 2, count: EXAM.sectionSizes[1], minutes: EXAM.sectionMinutes[1], scenarios: 0 },
                          s3: { section: 3, count: EXAM.sectionSizes[2], minutes: EXAM.sectionMinutes[2], scenarios: 0 } } },
  full:     { feedback: false, timed: true, count: EXAM.totalQuestions, minutes: EXAM.minutes,
              sections: EXAM.breaks + 1, pretest: EXAM.pretestQuestions },
  review:   { feedback: true,  timed: false, counts: [10, 20, 30] },
  flash:    { feedback: true,  timed: false, counts: [10, 20, 30, 60] }
});
export const PACE_SEC = Math.round((EXAM.minutes * 60) / EXAM.totalQuestions); // 80 s por pregunta

// v2.2.0-en: cumulative section ends of the full exam following EXAM.sectionSizes (40/70/70 → [40,110,180]).
// With fewer questions the sizes are scaled; section 1 always holds the whole case-study block.
export function examSections(count, caseTotal = 0) {
  if (count < 15) return [count];
  const sizes = apportion(count, EXAM.sectionSizes);
  if (sizes[0] < caseTotal && count - caseTotal >= EXAM.sectionSizes.length - 1) { const rest = apportion(count - caseTotal, EXAM.sectionSizes.slice(1)); sizes.splice(0, sizes.length, caseTotal, ...rest); }
  let acc = 0; return sizes.map(x => (acc += x));
}

// v2.2.0-en: pace plan. Expected ELAPSED seconds at the start of every question (index 0..n) of a timed session.
// Each section gets its budget (full exam: 60/90/90 min scaled to the time limit; other timed modes: proportional to the size),
// shared inside the section by weight (case-study question 120 s, independent 72 s). Checkpoints = minutes left at each section start.
export function pacePlan(questions, sections, timeLimitSec, { full = false } = {}) {
  const n = questions.length; if (!n || !timeLimitSec) return null;
  const budgets = full && sections.length === EXAM.sectionMinutes.length
    ? apportion(timeLimitSec, EXAM.sectionMinutes) : apportion(timeLimitSec, sections.map((e, i) => e - (i ? sections[i - 1] : 0)));
  const w = questions.map(q => (q?.type === "case" ? EXAM.caseSecPerQuestion : EXAM.independentSecPerQuestion));
  const at = [0]; let start = 0, base = 0;
  sections.forEach((end, k) => { const tot = w.slice(start, end).reduce((a, b) => a + b, 0) || 1;
    let acc = 0; for (let i = start; i < end; i++) { acc += w[i]; at.push(Math.round(base + budgets[k] * acc / tot)); }
    base += budgets[k]; start = end; });
  const checkpoints = sections.map((e, k) => Math.round((timeLimitSec - at[k ? sections[k - 1] : 0]) / 60));
  return { at, checkpoints, marginSec: Math.round(EXAM.paceMarginMin * 60 * timeLimitSec / (EXAM.minutes * 60)) };   // ±10 min on the 240-min exam, scaled
}
// Pace status: positive = ahead of plan (seconds). `answeredBefore` = answered questions of closed sections + of the current one.
export function paceStatus(plan, elapsedSec, answered) {
  if (!plan) return null; const target = plan.at[Math.min(answered, plan.at.length - 1)], diff = target - elapsedSec, m = Math.max(60, plan.marginSec);
  return { diff, target, state: diff > m ? "ahead" : diff < -m ? "behind" : "on" };
}

// Cortes acumulados de secciones: splitSections(180,3) → [60,120,180]
export function splitSections(n, k) {
  const sizes = apportion(n, Array(Math.max(1, k)).fill(1));
  let acc = 0; return sizes.map(s => (acc += s));
}

export function planTimed(mode, available, variant = null) {
  const d = mode === "mock" && variant ? { ...MODE_DEFS.mock, ...MODE_DEFS.mock.variants[variant] } : MODE_DEFS[mode];
  const count = Math.min(d.count, available);
  const ratio = d.count ? count / d.count : 0;
  const k = count >= d.sections * 5 ? d.sections : 1;      // no partir bancos mínimos en secciones
  return {
    count,
    timeLimitSec: Math.round(d.minutes * 60 * ratio),
    sections: splitSections(count, k),
    pretest: Math.round(d.pretest * ratio),
    bankLimited: count < d.count
  };
}

// v1.8.35: a timed attempt is representative only if every ECO domain can fill its quota at exam proportions.
// Until then the attempt is coverage-limited and does not count for readiness (it was counted before when the bank
// held only People questions, because the size check alone passed).
export function coverageCheck(pool, count) {
  const expected = apportion(count, DOMAINS.map(d => d.weight));
  const domains = DOMAINS.map((d, i) => ({ id: d.id, expected: expected[i], available: pool.filter(q => q.domain === d.id).length }));
  return { limited: domains.some(d => d.available < d.expected), domains };
}

// v1.9.2 (RM-A): examen completo con sección de casos, como el ECO describe el examen real:
//   [sección de casos: escenarios completos] — descanso 1 — [preguntas independientes, primera mitad] — descanso 2 — [independientes, segunda mitad].
// El ECO no fija cuántas preguntas tiene la sección de casos: EXAM.caseScenarios escenarios por examen es un supuesto del dashboard (4 por defecto).
// Las cuotas de dominio (33/41/26) se calculan sobre el TOTAL, casos incluidos; las preguntas pretest salen solo de las independientes (los escenarios quedan completos y puntuados).
// Las preguntas de un escenario de varias preguntas solo aparecen como parte de su escenario: una pregunta de un escenario no elegido (o incompleto) no entra como pregunta suelta.
// Los 18 casos de una sola pregunta (cada uno con su caseId) entran como preguntas independientes.
// Sin escenarios completos en el banco el examen se arma sin sección de casos y con tres secciones iguales (como hasta v1.9.1).
export function planFullExam(pool, rand, { total = EXAM.totalQuestions, scenariosPerExam = EXAM.caseScenarios, allItems = pool, rank = null } = {}) {
  // v1.10.4: with a rank (freshRank), scenarios with fewer seen questions and independent questions not seen (or seen longest ago) come first.
  const scRank = rank && (sc => { const r = sc.items.map(rank), seen = r.filter(x => x >= 0); return seen.length * 1e13 + (seen.length ? Math.max(...seen) : -1); });
  const weights = DOMAINS.map(d => d.weight);
  const scenarios = completeScenarios(pool, allItems), multi = multiQuestionCaseIds(allItems), independent = pool.filter(q => !(hasCaseId(q) && multi.has(q.caseId)));
  const scByDom = DOMAINS.map(d => preferFresh(shuffle(scenarios.filter(x => x.domain === d.id), rand), scRank));
  // 1. escenarios: reparto por dominio proporcional al ECO, con redistribución cuando un dominio no tiene escenarios suficientes
  let k = Math.min(Math.max(0, scenariosPerExam | 0), scenarios.length);
  let want = apportion(k, weights.map((w, i) => (scByDom[i].length ? w : 0))).map((n, i) => Math.min(n, scByDom[i].length));
  for (let left = k - want.reduce((a, b) => a + b, 0), guard = 0; left > 0 && guard < 100; guard++) for (let i = 0; i < want.length && left > 0; i++) if (want[i] < scByDom[i].length) { want[i]++; left--; }
  const chosen = want.flatMap((n, i) => scByDom[i].slice(0, n));
  // 2. cuotas de dominio sobre el total
  const nByDom = i => independent.filter(q => q.domain === DOMAINS[i].id).length + chosen.filter(x => x.domain === DOMAINS[i].id).reduce((a, x) => a + x.items.length, 0);
  const caseQ = i => chosen.filter(x => x.domain === DOMAINS[i].id).reduce((a, x) => a + x.items.length, 0);
  const present = DOMAINS.map((d, i) => nByDom(i) > 0);
  const avail = independent.length + chosen.reduce((a, x) => a + x.items.length, 0);
  let quota = apportion(Math.min(total, avail), weights.map((w, i) => (present[i] ? w : 0)));
  // un dominio cuyo cupo no alcanza para sus escenarios cede escenarios (caso extremo de bancos o totales muy pequeños)
  for (let guard = 0; guard < 50; guard++) { const i = DOMAINS.findIndex((d, j) => caseQ(j) > quota[j]); if (i < 0) break; const idx = chosen.findIndex(x => x.domain === DOMAINS[i].id); if (idx < 0) break; chosen.splice(idx, 1); }
  // 3. preguntas independientes por dominio, con redistribución de faltantes
  const indByDom = DOMAINS.map(d => preferFresh(shuffle(independent.filter(q => q.domain === d.id), rand), rank));
  let need = quota.map((qd, i) => Math.max(0, qd - caseQ(i))), deficit = 0;
  need = need.map((n, i) => { const take = Math.min(n, indByDom[i].length); deficit += n - take; return take; });
  const target = Math.max(0, Math.min(total - chosen.reduce((a, x) => a + x.items.length, 0), independent.length));
  for (let guard = 0; deficit > 0 && guard < 1000; guard++) { let moved = false; for (let i = 0; i < need.length && deficit > 0; i++) if (need[i] < indByDom[i].length) { need[i]++; deficit--; moved = true; } if (!moved) break; }
  // v1.11.0 (G3): inside each domain, the independent questions follow the ECO approach mix (about 40 % predictive), counting the case scenarios already chosen for that domain.
  const reservedByDom = DOMAINS.map(d => chosen.filter(x => x.domain === d.id).reduce((o, x) => { o[x.approach] = (o[x.approach] || 0) + x.items.length; return o; }, {}));
  let picked = need.flatMap((n, i) => pickByApproach(independent.filter(q => q.domain === DOMAINS[i].id), n, rand, rank, reservedByDom[i]));
  if (picked.length > target) picked = picked.slice(0, target);
  const indep = shuffle(picked, rand), order = shuffle(chosen, rand);
  // 4. orden, secciones y escenarios con sus posiciones
  const questions = [], caseScenarios = [];
  for (const sc of order) { const from = questions.length; questions.push(...sc.items); caseScenarios.push({ key: sc.key, from, to: questions.length, domain: sc.domain, approach: sc.approach }); }
  const caseTotal = questions.length; questions.push(...indep);
  const count = questions.length, m = indep.length;
  // v2.2.0-en: sections 40 / 70 / 70 (scaled when the bank is short); the case studies open section 1 and never cross its end.
  const sections = examSections(count, caseTotal);
  const ratio = count / EXAM.totalQuestions;
  return {
    questions, count, sections,
    timeLimitSec: Math.round(EXAM.minutes * 60 * ratio),
    pretest: Math.round(EXAM.pretestQuestions * ratio),
    pretestPool: Array.from({ length: m }, (_, i) => caseTotal + i),
    bankLimited: count < total,
    caseSection: { scenarios: caseScenarios, questions: caseTotal, available: scenarios.length, target: scenariosPerExam }
  };
}

// v2.4.1-en: case studies are a unit in every mode (Learning, Practice, Short mock). A multi-question scenario enters complete
// (all its questions, together, with its case text) or not at all; its questions never appear as stand-alone questions.
// - scenarioPool: questions eligible as scenario members (same domain/approach filters, task filter NOT applied: a scenario
//   qualifies when at least one of its questions matches `task`). independentPool: the normal filtered pool.
// - Share of case questions = the share in the eligible pool (60/740 ≈ 8.7 % for the whole bank); scenarios = n·share/5,
//   rounded down; between 0.5 and 1 it becomes one, below 0.5 it becomes one with that probability (20 questions → 0 or 1 case;
//   60 and 80 → 1 case).
//   If n covers every eligible question, every eligible scenario enters.
// - casesFirst (Short mock): scenarios open the attempt, as in the exam; otherwise each block is placed at a random position.
export function planWithCases(independentPool, scenarioPool, allItems, n, rand, { task = "all", rank = null, casesFirst = false, select } = {}) {
  const multi = multiQuestionCaseIds(allItems), indep = independentPool.filter(q => !(hasCaseId(q) && multi.has(q.caseId)));
  const scen = completeScenarios(scenarioPool, allItems).filter(sc => !task || task === "all" || sc.items.some(q => q.task === task));
  const scQ = scen.reduce((a, sc) => a + sc.items.length, 0), avail = indep.length + scQ;
  const scRank = rank ? sc => sc.items.reduce((a, q) => a + rank(q), 0) / sc.items.length : null;
  const order = preferFresh(shuffle(scen, rand), scRank);
  let picked;
  if (n >= avail) picked = order;
  else {
    const x = avail ? (n * scQ / avail) / 5 : 0; let k = Math.floor(x);
    if (k === 0 && x > 0 && (x >= 0.5 || rand() < x)) k = 1;   // v2.6.0-en: from half a case up, one case (keeps 60 → 1 case as the bank grows)
    picked = []; let used = 0;
    for (const sc of order) { if (picked.length >= k) break; if (used + sc.items.length <= n) { picked.push(sc); used += sc.items.length; } }
  }
  const caseTotal = picked.reduce((a, sc) => a + sc.items.length, 0);
  const rest = select(indep, Math.min(n - caseTotal, indep.length));
  // place the blocks
  let blocks = rest.map(q => [q]);
  if (casesFirst) blocks = [...picked.map(sc => sc.items), ...blocks];
  else for (const sc of picked) blocks.splice(Math.floor(rand() * (blocks.length + 1)), 0, sc.items);
  const questions = [], scenarios = [];
  for (const b of blocks) { if (hasCaseId(b[0]) && multi.has(b[0].caseId)) scenarios.push({ key: b[0].caseId, from: questions.length, to: questions.length + b.length, domain: b[0].domain }); questions.push(...b); }
  return { questions, scenarios, caseQuestions: caseTotal };
}

// v2.4.1-en: Smart review keeps scenarios whole. A due question that belongs to a multi-question scenario brings its whole scenario
// (once, in id order). Stops at `count`; a scenario that does not fit is skipped unless nothing has been added yet.
export function expandDueWithCases(dueQs, allItems, count) {
  const multi = multiQuestionCaseIds(allItems), byCase = new Map(); for (const q of allItems) if (hasCaseId(q) && multi.has(q.caseId)) { if (!byCase.has(q.caseId)) byCase.set(q.caseId, []); byCase.get(q.caseId).push(q); }
  const out = [], scenarios = [], done = new Set();
  for (const q of dueQs) {
    if (out.length >= count) break;
    if (!(hasCaseId(q) && multi.has(q.caseId))) { out.push(q); continue; }
    if (done.has(q.caseId)) continue; done.add(q.caseId);
    const g = byCase.get(q.caseId).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (out.length && out.length + g.length > count) continue;
    scenarios.push({ key: q.caseId, from: out.length, to: out.length + g.length, domain: g[0].domain }); out.push(...g);
  }
  return { questions: out, scenarios };
}

// v2.4.2-en: Short mock of one exam section. Same selection as the full exam (domain quotas 33/41/26 on the total, approach mix,
// complete case studies first, fresh questions first), one section, the section's minutes, all questions scored (no pretest).
export function planSectionMock(pool, rand, variant, { allItems = pool, rank = null } = {}) {
  const v = MODE_DEFS.mock.variants[variant] || MODE_DEFS.mock.variants.s1;
  const p = planFullExam(pool, rand, { total: v.count, scenariosPerExam: v.scenarios, allItems, rank });
  const ratio = p.count / v.count;
  return { questions: p.questions, count: p.count, sections: [p.count], timeLimitSec: Math.round(v.minutes * 60 * ratio), pretest: 0,
           bankLimited: p.count < v.count, section: v.section, scenarios: p.caseSection.scenarios };
}
