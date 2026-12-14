// Escenarios (v1.9.2, RM-A). Un escenario del ECO es un texto de caso con una SERIE de preguntas basadas en toda su información.
// En el banco: ítems type "case" que comparten `caseId` y un `caseStem` idéntico (EN), con el mismo dominio y enfoque, y al menos MIN_SCENARIO_QUESTIONS ítems.
// Los 18 ítems "case" heredados (v1.9.1) llevan cada uno su propio caseId: son escenarios de UNA pregunta. Siguen siendo preguntas válidas con su texto de caso, se presentan como cualquier otra
// pregunta independiente y NO forman sección de casos (el ECO define el caso como una serie de preguntas): solo los escenarios con al menos MIN_SCENARIO_QUESTIONS la forman.
// Este módulo no importa nada de la aplicación: lo usan la validación del banco (en el navegador) y la auditoría integral (en Node).
export const CASE_ID_RE = /^[A-Z0-9][A-Z0-9.-]{2,47}$/;
export const MIN_SCENARIO_QUESTIONS = 2;

export const hasCaseId = q => q != null && q.caseId !== undefined;
const sameStem = (a, b) => (a?.caseStem?.en ?? "") === (b?.caseStem?.en ?? "");

// Agrupa por caseId conservando el orden de entrada. Devuelve Map<caseId, ítems[]>.
export function groupByCaseId(items) {
  const m = new Map();
  for (const q of items) if (hasCaseId(q)) { if (!m.has(q.caseId)) m.set(q.caseId, []); m.get(q.caseId).push(q); }
  return m;
}

// Problemas de coherencia de los escenarios de un banco: [{id, caseId, code, msg}]. Los problemas de grupo se informan en CADA ítem del grupo.
export function scenarioProblems(items) {
  const out = [], P = (q, code, msg) => out.push({ id: q.id, caseId: q.caseId, code, msg });
  for (const q of items) if (hasCaseId(q)) {
    if (typeof q.caseId !== "string" || !CASE_ID_RE.test(q.caseId)) P(q, "case-id", `invalid caseId: ${q.caseId}`);
    if (q.type !== "case") P(q, "case-type", "an item with caseId must be of type case");
    if (!q.caseStem?.en) P(q, "case-stem", "caseStem (EN) is required");
  }
  for (const [id, g] of groupByCaseId(items)) {
    if (g.some(q => !sameStem(q, g[0]))) for (const q of g) P(q, "case-stem-mismatch", `the questions of scenario ${id} do not share the same caseStem`);
    if (g.some(q => q.domain !== g[0].domain || q.approach !== g[0].approach)) for (const q of g) P(q, "case-mismatch", `the questions of scenario ${id} do not share domain and approach`);
  }
  return out;
}

// Escenarios de VARIAS preguntas (≥ MIN_SCENARIO_QUESTIONS), completos y coherentes: todos sus ítems están en `pool` (p. ej. sin borradores) y no tienen problemas.
// `all` es el banco completo (para saber cuántas preguntas tiene cada escenario). Orden de las preguntas: por id, estable.
export function completeScenarios(pool, all = pool) {
  const inPool = new Set(pool.map(q => q.id)), bad = new Set(scenarioProblems(all).map(p => p.caseId)), out = [];
  for (const [key, g] of groupByCaseId(all)) {
    if (g.length < MIN_SCENARIO_QUESTIONS || bad.has(key) || g.some(q => !inPool.has(q.id))) continue;
    const items = g.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    out.push({ key, items, domain: items[0].domain, approach: items[0].approach });
  }
  return out;
}

// Ids de caseId que agrupan varias preguntas (pertenecen a un escenario de sección de casos), completos o no: sus preguntas nunca entran como preguntas sueltas.
export function multiQuestionCaseIds(all) { const out = new Set(); for (const [k, g] of groupByCaseId(all)) if (g.length >= MIN_SCENARIO_QUESTIONS) out.add(k); return out; }
