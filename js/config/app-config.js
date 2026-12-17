// Global configuration. APP_VERSION is written by tools/sync.mjs from package.json "version" (also CACHE_VERSION in sw.js).
export const APP_VERSION = "2.14.0-en";
// Numeric part of the release (e.g. "1.8.67"): shown in the footer and in the Info title; it follows APP_VERSION automatically.
export const APP_VERSION_NUMERIC = APP_VERSION.split("-")[0];
// v2.0.0-en: new namespace. The English-only app with a new bank starts with clean progress; data of the bilingual 900/924-question
// versions (namespace "pmp26") is neither read nor deleted, and its backups are rejected on import.
// v2.0.0-en: true only once data/bank.bin is built from data/index.js (npm run build:bank) and precached in sw.js; a test checks the three agree.
export const BANK_BLOB = true;
export const STORAGE_NS = "pmp26en";
export const STORAGE_SCHEMA = 1;

// Valores por defecto de preferencias. Todos son editables por el usuario en Ajustes.
// IMPORTANTE: PMI no publica un porcentaje oficial de aprobación. Estos umbrales son
// criterios personales de práctica y readiness, no reglas oficiales.
export const DEFAULT_SETTINGS = Object.freeze({
  theme: "dark",
  passThreshold: 75,
  readiness: { consecutiveMocks: 3, minEachMock: 80, minAverage: 80, minDomain: 75 },   // v1.10.4: raised from 75/78/70 (the bank still carries form cues that inflate scores)
  showDraftQuestions: false,
  confidencePrompt: true
});

export const LIMITS = Object.freeze({
  passThreshold: [50, 95],
  consecutiveMocks: [1, 10],
  percent: [50, 100]
});
