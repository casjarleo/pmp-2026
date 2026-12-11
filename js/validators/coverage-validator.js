import { DOMAINS, TASKS, APPROACHES, EXAM } from "../config/eco-config.js";
import { FINAL_BANK_SIZE, MIN_PER_CELL } from "../../data/eco/bank-target.js";

// v2.0.0-en: the target comes from data/eco/bank-target.js, never typed here.
export const BANK_TARGET = FINAL_BANK_SIZE;
export { MIN_PER_CELL };

// Cobertura del banco frente al ECO. Separa explícitamente peso del examen y composición del banco.
export function coverageReport(bank) {
  const n = bank.length || 1;
  const domains = DOMAINS.map(d => {
    const count = bank.filter(q => q.domain === d.id).length;
    return { id: d.id, weight: d.weight, count, bankPct: Math.round((count / n) * 100),
      target: Math.round((d.weight / 100) * BANK_TARGET) };
  });
  const tasks = TASKS.map(t => {
    const qs = bank.filter(q => q.task === t.id);
    return { id: t.id, domain: t.domain, count: qs.length,
      approaches: Object.fromEntries(APPROACHES.map(a => [a.id, qs.filter(q => q.approach === a.id).length])) };
  });
  // v1.11.0: floor of MIN_PER_CELL questions in every task x approach cell. Reported as data (not as warnings: the audit counts warnings and the app keeps working with a partial extension).
  const cellsBelowFloor = tasks.reduce((a, t) => a + APPROACHES.filter(ap => t.approaches[ap.id] < MIN_PER_CELL).length, 0), cellsTotal = tasks.length * APPROACHES.length;
  const pred = bank.filter(q => q.approach === "predictive").length;
  const status = {}; for (const q of bank) status[q.quality.status] = (status[q.quality.status] || 0) + 1;
  const warnings = [];
  tasks.filter(t => t.count === 0).forEach(t => warnings.push({ id: t.id, code: "task-uncovered", msg: "ECO task without questions" }));
  const predPct = Math.round((pred / n) * 100);
  if (Math.abs(predPct - EXAM.approachTarget.predictive) > 5)
    warnings.push({ id: "bank", code: "approach-mix", msg: `Predictive ${predPct}% (target ${EXAM.approachTarget.predictive}%)` });
  domains.forEach(d => { if (Math.abs(d.bankPct - d.weight) > 3)
    warnings.push({ id: d.id, code: "domain-mix", msg: `bank ${d.bankPct}% vs exam weight ${d.weight}%` }); });
  return { total: bank.length, target: BANK_TARGET, floor: { min: MIN_PER_CELL, cellsTotal, cellsBelow: cellsBelowFloor }, domains, tasks,
    approach: { predictivePct: predPct, agileHybridPct: 100 - predPct }, status, warnings };
}
