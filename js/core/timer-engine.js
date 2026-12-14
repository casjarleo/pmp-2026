// Temporizador sin deriva: calcula con marcas de tiempo, no con conteo de ticks.
// Soporta pausa (descansos del examen completo).
export function createTimer({ limitSec = null, onTick = () => {}, onExpire = () => {}, now = () => Date.now() } = {}) {
  let startedAt = null, accumulated = 0, handle = null, expired = false;
  const elapsed = () => accumulated + (startedAt !== null ? now() - startedAt : 0);
  const remaining = () => (limitSec == null ? null : Math.max(0, limitSec * 1000 - elapsed()));
  const tick = () => { onTick({ elapsed: elapsed(), remaining: remaining() });
    if (limitSec != null && remaining() <= 0 && !expired) { expired = true; api.pause(); onExpire(); } };
  const api = {
    start(prevElapsed = 0) { accumulated = prevElapsed; startedAt = now();
      if (typeof setInterval !== "undefined") handle = setInterval(tick, 500); tick(); },
    pause() { if (startedAt !== null) { accumulated += now() - startedAt; startedAt = null; } if (handle) clearInterval(handle); handle = null; },
    resume() { if (startedAt === null) { startedAt = now(); if (typeof setInterval !== "undefined") handle = setInterval(tick, 500); } },
    elapsed, remaining, tick
  };
  return api;
}
export const fmt = ms => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = n => String(n).padStart(2, "0"); return (h ? h + ":" + p(m) : p(m)) + ":" + p(r); };
