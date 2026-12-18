// Offline app shell. CACHE_VERSION is written by tools/sync.mjs from package.json "version".
const CACHE_VERSION = "pmp26-2.18.0-en";
const ASSETS = [
  "./", "./index.html", "./manifest.json", "./assets/icon.svg", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/maskable-512.png",
  "./css/tokens.css", "./css/base.css", "./css/components.css",
  "./js/app.js", "./js/config/app-config.js", "./js/config/eco-config.js", "./js/config/i18n.js",
  "./js/core/question-model.js", "./js/core/random.js", "./js/core/scenario.js", "./js/core/selection-engine.js", "./js/core/session-engine.js", "./js/core/scoring-engine.js", "./js/core/timer-engine.js", "./js/core/exam-plan.js", "./js/core/srs-engine.js",
  "./js/analytics/readiness-engine.js", "./js/analytics/analytics-engine.js", "./js/analytics/recommendation-engine.js", "./js/analytics/progress-engine.js",
  "./js/storage/repository.js", "./js/validators/schema-validator.js", "./js/validators/coverage-validator.js",
  "./js/ui/dom.js", "./js/ui/router.js",
  "./js/views/home.js", "./js/views/setup.js", "./js/views/exam.js", "./js/views/break.js", "./js/views/flash.js", "./js/views/results.js", "./js/views/history.js", "./js/views/bank.js", "./js/views/progress.js", "./js/views/settings.js", "./js/views/info.js", "./js/views/readiness.js", "./js/views/analytics.js", "./js/views/question-types.js",
  "./data/eco/enablers-2026.js", "./data/eco/bank-target.js", "./data/bank.bin", "./data/img/cs50-case09-risk-matrix.png", "./data/img/pes7-14-control-chart.svg", "./data/img/pes8-05-burndown-chart.svg", "./data/img/pes8-15-burnup-chart.svg"
];
self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE_VERSION);
  for (const url of ASSETS) {
    const response = await fetch(url, { cache: "reload" });
    if (!response.ok) throw new Error(`Precache failed: ${url} (${response.status})`);
    await cache.put(url, response);
  }
  await self.skipWaiting();
})()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith("pmp26-") && k !== CACHE_VERSION).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).then(r => r.ok ? r : Promise.reject()).catch(() => caches.match("./index.html")));
    return;
  }
  // v1.8.73: exact-URL match. With ignoreSearch:true every lookup cost ~1.2 ms instead of ~0.65 ms on the 70-entry cache, about 40 ms at startup
  // (replicated A/B, 30 rounds, B/A 0.915; reports/E2_REPLICATION/). The app makes no same-origin request with a query string or fragment;
  // tests/e2e/browser-smoke-sw-exact.py fails if that ever changes. If you need to version assets with ?v=, change this and re-measure.
  event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) caches.open(CACHE_VERSION).then(c => c.put(req, res.clone()));
    return res;
  }).catch(() => new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } }))));
});
self.addEventListener("message", event => { if (event.data === "SKIP_WAITING") self.skipWaiting(); });
