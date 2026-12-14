import { DOMAINS, APPROACHES } from "../config/eco-config.js";
import { srsUpdate } from "./srs-engine.js";

const pct = (c, n) => (n ? Math.round((c / n) * 100) : 0);
const blank = () => ({ c: 0, n: 0 });

// Score de práctica. Excluye preguntas pretest. El umbral es SIEMPRE un parámetro del usuario.
export function scoreSession(session, bankIndex, threshold) {
  const dom = Object.fromEntries(DOMAINS.map(d => [d.id, blank()]));
  const app = Object.fromEntries(APPROACHES.map(a => [a.id, blank()]));
  const task = {};
  let c = 0, total = 0, answered = 0, pretest = 0, timeMs = 0, timed = 0, lowConfCorrect = 0, changed = 0;
  for (const it of session.items) {
    if (it.timeMs > 0) { timeMs += it.timeMs; timed++; }
    if (it.pretest) { pretest++; continue; }
    const q = bankIndex.get(it.qid), ok = it.correct === true;
    total++; dom[q.domain].n++; app[q.approach].n++; (task[q.task] ||= blank()).n++;
    if (ok) { c++; dom[q.domain].c++; app[q.approach].c++; task[q.task].c++; if (it.confidence === 1) lowConfCorrect++; }
    if (it.selected?.length) answered++;
    if (it.changes) changed++;
  }
  const fin = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v, pct: pct(v.c, v.n) }]));
  const p = pct(c, total);
  return {
    correct: c, total, answered, pretest, pct: p, threshold, passed: p >= threshold,
    avgSec: timed ? Math.round(timeMs / timed / 1000) : 0, lowConfCorrect, changed,
    byDomain: fin(dom), byApproach: fin(app), byTask: fin(task)
  };
}

// Estadística por pregunta: numerador y denominador SIEMPRE por intento (corrige defecto ITIL) + estado SRS.
export function updateQuestionStats(stats, session, now = Date.now()) {
  for (const it of session.items) {
    if (!it.selected?.length) continue;
    const s = (stats[it.qid] ||= { attempts: 0, correct: 0, timeMs: 0, lowConfCorrect: 0, last: 0 });
    s.attempts++;
    if (it.correct) s.correct++;
    if (it.correct && it.confidence === 1) s.lowConfCorrect++;
    if (it.flagged) s.flagged = (s.flagged || 0) + 1;
    s.timeMs += it.timeMs; s.last = now;
    srsUpdate(s, it.correct, it.confidence, now);
  }
  return stats;
}

// Flashcards: autoevaluación; alimenta SRS pero no cuenta como intento de examen.
export function gradeFlash(stats, qid, knew, now = Date.now()) {
  const s = (stats[qid] ||= { attempts: 0, correct: 0, timeMs: 0, lowConfCorrect: 0, last: 0 });
  s.flash = (s.flash || 0) + 1; s.last = now;
  srsUpdate(s, knew, knew ? 3 : null, now);
  return stats;
}
