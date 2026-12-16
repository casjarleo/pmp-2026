import { DOMAINS, APPROACHES, QUESTION_TYPES, ENABLED_TYPES, QUALITY_STATUS, taskById } from "../config/eco-config.js";
import { ENABLERS } from "../../data/eco/enablers-2026.js";
import { scenarioProblems } from "../core/scenario.js";

// v2.0.0-en: English-only schema. Every text field is { en: ... }; Spanish fields are neither required nor read.
const ID_RE = /^[A-Z0-9]{2,6}-[A-Z0-9.-]{2,24}$/;
// v2.13.0-en: options keep the minus sign (PES9-14: "CV = -$10,000" vs "CV = $10,000" are different options).
const normOpt = s => String(s || "").toLowerCase().replace(/[^a-z0-9 \-]/g, " ").replace(/\s+/g, " ").trim();
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const UNREVIEWED = new Set(["draft", "validated"]), DIFFICULTY = new Set(["foundation", "application", "advanced"]);
const OPTIONLESS = new Set(["matching", "calculation", "hotspot"]);
const IMG_RE = /^data\/img\/[a-z0-9-]+\.(png|jpg|webp|svg)$/;

export function validateQuestion(q) {
  const E = [], W = [], push = (a, c, m) => a.push({ id: q?.id ?? "?", code: c, msg: m });
  if (!q || typeof q !== "object") { push(E, "type", "not an object"); return { E, W }; }
  if (!ID_RE.test(q.id || "")) push(E, "id", "invalid id");
  if (!DOMAINS.some(d => d.id === q.domain)) push(E, "domain", `invalid domain: ${q.domain}`);
  const task = taskById(q.task);
  if (!task) push(E, "task", `unknown ECO task: ${q.task}`);
  else if (task.domain !== q.domain) push(E, "task-domain", `task ${q.task} does not belong to ${q.domain}`);
  if (!APPROACHES.some(a => a.id === q.approach)) push(E, "approach", "invalid approach");
  if (!QUESTION_TYPES.includes(q.type)) push(E, "qtype", "invalid type");
  else if (!ENABLED_TYPES.includes(q.type)) push(E, "qtype-disabled", "unsupported type");
  if (!QUALITY_STATUS.includes(q.quality?.status)) push(E, "status", "invalid quality.status");
  if (UNREVIEWED.has(q.quality?.status) && q.quality?.reviewRequired !== true) push(E, "review-required", "unreviewed content requires reviewRequired=true");
  if (!DIFFICULTY.has(q.difficulty)) push(E, "difficulty", "invalid difficulty");
  const allowed = ENABLERS[q.task] || [];
  if (!Array.isArray(q.enablers) || !q.enablers.length) push(E, "enablers", "empty enablers");
  else q.enablers.forEach(e => { if (!allowed.includes(e)) push(E, "enabler-task", `enabler does not belong to ${q.task}: ${e}`); });

  if (!q.stem?.en) push(E, "stem", "stem.en is required");
  if (q.type === "case" && !q.caseStem?.en) push(E, "case-stem", "a case item requires caseStem.en");
  if (q.caseImage !== undefined && (!IMG_RE.test(q.caseImage?.src || "") || !q.caseImage?.alt?.en)) push(E, "case-image", "caseImage requires src under data/img/ and alt.en");
  if (q.exhibit !== undefined && q.exhibit?.img !== undefined) {   // v2.10.0-en: exhibit image (src under data/img/, alt.en, optional note.en), no table
    const X = q.exhibit;
    if (!IMG_RE.test(X.img?.src || "") || !X.img?.alt?.en || X.head !== undefined || X.rows !== undefined || (X.note !== undefined && !X.note?.en)) push(E, "exhibit", "exhibit image requires img.src under data/img/, img.alt.en and optional note.en");
  } else if (q.exhibit !== undefined) {   // v2.9.0-en: exhibit table (head + rows of equal width, optional note.en)
    const X = q.exhibit, w = Array.isArray(X?.head) ? X.head.length : 0;
    if (w < 2 || !Array.isArray(X.rows) || !X.rows.length || X.rows.some(r => !Array.isArray(r) || r.length !== w || r.some(c => typeof c !== "string")) || X.head.some(c => typeof c !== "string" || !c) || (X.note !== undefined && !X.note?.en)) push(E, "exhibit", "exhibit requires head (>=2), rows of the same width and optional note.en");
  }
  const en = q.options?.en;
  if (!OPTIONLESS.has(q.type)) {
    if (!Array.isArray(en) || en.length < 3) push(E, "options", "invalid options.en");
    else {
      if (new Set(en.map(normOpt)).size !== en.length) push(E, "options-dup", "duplicate options");
      const ans = q.answer;
      if (!Array.isArray(ans) || !ans.length || ans.some(i => !Number.isInteger(i) || i < 0 || i >= en.length)) push(E, "answer", "answer out of range");
      if (q.type === "single" && en.length !== 4) push(E, "options-count", "single requires 4 options");
      const a = q.answer?.[0];
      if (Number.isInteger(a) && en.length >= 3) {
        const lens = en.map(x => String(x).length), others = lens.filter((_, i) => i !== a).sort((x, y) => x - y), med = others[Math.floor(others.length / 2)];
        if (med && lens[a] > med * 1.8) push(W, "cue-length", "correct answer noticeably longer");
      }
    }
  } else if (q.type === "matching") {
    const L = q.match?.left?.en, R = q.match?.right?.en;
    if (!Array.isArray(L) || !Array.isArray(R) || L.length < 2 || R.length < L.length) push(E, "match", "invalid match.left.en / match.right.en");
    else if (!Array.isArray(q.answer) || q.answer.length !== L.length || q.answer.some(i => !Number.isInteger(i) || i < 0 || i >= R.length)) push(E, "answer", "answer out of range");
  } else if (q.type === "calculation") {
    if (!Array.isArray(q.answer) || !Number.isFinite(Number(q.answer[0]))) push(E, "answer", "calculation requires a numeric answer");
  } else if (q.type === "hotspot") {
    const pts = q.visual?.hotspots;
    if (!q.visual?.title?.en || !Array.isArray(pts) || pts.length < 2 || pts.some(p => !p?.id || !p?.label?.en || !Number.isFinite(p?.value))) push(E, "visual", "invalid visual (title.en, hotspots with id, label.en, value)");
    else if (!Array.isArray(q.answer) || !pts.some(p => p.id === q.answer[0])) push(E, "answer", "answer is not a hotspot id");
  }

  if (!q.rationale?.en?.correct) push(E, "rationale", "rationale.en.correct is required");
  // v2.1.0-en: the source explains the options in one text (rationale.en.correct); per-option explanations are optional.
  const d = q.rationale?.en?.distractors;
  if (d !== undefined && !Array.isArray(d)) push(E, "rationale-distractors", "rationale.en.distractors must be an array when present");
  if (!Array.isArray(q.references) || !q.references.length) push(E, "references", "no ECO reference");
  return { E, W };
}

export function validateBank(bank) {
  const errors = [], warnings = [], ids = new Set(), stems = new Map(); let valid = [];
  for (const q of bank) {
    const { E, W } = validateQuestion(q);
    if (ids.has(q?.id)) E.push({ id: q.id, code: "id-dup", msg: "duplicate id" });
    ids.add(q?.id);
    const key = norm(q?.stem?.en);
    if (key) { if (stems.has(key)) E.push({ id: q.id, code: "stem-dup", msg: `stem duplicates ${stems.get(key)}` }); else stems.set(key, q.id); }
    errors.push(...E); warnings.push(...W); if (!E.length) valid.push(q);
  }
  // v1.9.2: scenario coherence (caseId): a scenario with any problem leaves the engine as a whole, so it is never loaded half-way.
  const badCase = new Set(), seen = new Set();
  for (const p of scenarioProblems(bank)) { const k = p.id + "|" + p.code; if (!seen.has(k)) { seen.add(k); errors.push({ id: p.id, code: p.code, msg: p.msg }); } badCase.add(p.caseId); }
  if (badCase.size) valid = valid.filter(q => q.caseId === undefined || !badCase.has(q.caseId));
  return { valid, errors, warnings };
}
