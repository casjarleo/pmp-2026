// Línea base normativa: PMP Examination Content Outline (julio 2026).
// Nombres de dominios y tareas: texto oficial EN del ECO de julio de 2026. v2.0.0-en: se retiraron los nombres en español.
export const ECO_VERSION = "PMP-ECO-2026";

export const EXAM = Object.freeze({
  totalQuestions: 180,
  scoredQuestions: 170,
  pretestQuestions: 10,
  minutes: 240,
  breaks: 2,
  breakMinutes: 10,
  approachTarget: { predictive: 40, agileHybrid: 60 },
  // v2.2.0-en: real exam format given by Leonardo (exam guidance by the question author):
  //   3 sections of 40 / 70 / 70 questions; section 1 starts with the case studies (about 3 scenarios, about 15 questions);
  //   pace rule 240 · 180 · 90 = minutes left on the clock at the start of sections 1 · 2 · 3 (60 / 90 / 90 minutes), ±10 min margin;
  //   about 2 min per case-study question (reading included), about 72 s per independent question;
  //   2 optional 10-minute breaks that are NOT taken from the 240-minute clock (260 min in the room); no return to a closed section;
  //   blanks count as wrong: answer everything; last call with 15 minutes left.
  caseScenarios: 3,
  sectionSizes: [40, 70, 70],
  sectionMinutes: [60, 90, 90],
  paceMarginMin: 10,
  caseSecPerQuestion: 120,
  independentSecPerQuestion: 72,
  lastCallMinutes: 15,
  staminaFullExams: 5
});

export const DOMAINS = Object.freeze([
  { id: "people",   code: "D1", weight: 33, color: "#58a6ff", icon: "👥",
    name: { en: "People" } },
  { id: "process",  code: "D2", weight: 41, color: "#bc8cff", icon: "⚙️",
    name: { en: "Process" } },
  { id: "business", code: "D3", weight: 26, color: "#f0883e", icon: "🏛️",
    name: { en: "Business Environment" } }
]);

const t = (id, domain, en) => ({ id, domain, name: { en } });

export const TASKS = Object.freeze([
  t("1.1","people","Develop a common vision"),
  t("1.2","people","Manage conflicts"),
  t("1.3","people","Lead the project team"),
  t("1.4","people","Engage stakeholders"),
  t("1.5","people","Align stakeholder expectations"),
  t("1.6","people","Manage stakeholder expectations"),
  t("1.7","people","Help ensure knowledge transfer"),
  t("1.8","people","Plan and manage communication"),
  t("2.1","process","Develop an integrated project management plan and plan delivery"),
  t("2.2","process","Develop and manage project scope"),
  t("2.3","process","Help ensure value-based delivery"),
  t("2.4","process","Plan and manage resources"),
  t("2.5","process","Plan and manage procurement"),
  t("2.6","process","Plan and manage finance"),
  t("2.7","process","Plan and optimize quality of products/deliverables"),
  t("2.8","process","Plan and manage schedule"),
  t("2.9","process","Evaluate project status"),
  t("2.10","process","Manage project closure"),
  t("3.1","business","Define and establish project governance"),
  t("3.2","business","Plan and manage project compliance"),
  t("3.3","business","Manage and control changes"),
  t("3.4","business","Remove impediments and manage issues"),
  t("3.5","business","Plan and manage risk"),
  t("3.6","business","Continuous improvement"),
  t("3.7","business","Support organizational change"),
  t("3.8","business","Evaluate external business environment changes")
]);

export const APPROACHES = Object.freeze([
  { id: "predictive", name: { en: "Predictive" } },
  { id: "agile",      name: { en: "Agile" } },
  { id: "hybrid",     name: { en: "Hybrid" } }
]);

export const QUESTION_TYPES = Object.freeze([
  "single", "multiple", "matching", "ordering", "calculation", "hotspot", "case"
]);
export const ENABLED_TYPES = Object.freeze(["single", "multiple", "matching", "ordering", "calculation", "hotspot", "case"]);

export const QUALITY_STATUS = Object.freeze(["draft", "validated", "reviewed", "approved", "retired"]);

export const domainById = id => DOMAINS.find(d => d.id === id);
export const taskById = id => TASKS.find(x => x.id === id);
