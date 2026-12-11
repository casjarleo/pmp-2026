import { PACE_SEC } from "./exam-plan.js";

// Repetición espaciada tipo Leitner. box 0 = vencida ya; intervalos en días por caja.
export const INTERVALS_DAYS = Object.freeze([0, 1, 3, 7, 14, 30]);
export const DAY = 864e5;

// Acierto seguro sube de caja; acierto adivinado (confianza 1) baja a caja 1; error vuelve a 0.
export function srsUpdate(s, correct, confidence, now = Date.now()) {
  let box = s.box ?? 0;
  if (!correct) box = 0;
  else if (confidence === 1) box = 1;
  else box = Math.min(INTERVALS_DAYS.length - 1, box + 1);
  s.box = box; s.due = now + INTERVALS_DAYS[box] * DAY;
  s.lastCorrect = !!correct; s.lastConf = confidence ?? null;
  return s;
}

export function priority(s, now) {
  const overdueDays = Math.min(10, Math.max(0, (now - (s.due ?? now)) / DAY));
  const slow = s.attempts && s.timeMs / s.attempts > PACE_SEC * 1500;   // >1,5× ritmo de examen
  return (s.lastCorrect ? 0 : 30) + (s.lastConf === 1 ? 15 : 0) + (5 - (s.box ?? 0)) * 5 + (slow ? 5 : 0) + overdueDays;
}

export const isDue = (s, now) => s && (s.attempts > 0 || s.flash > 0) && (s.due ?? 0) <= now;

export function dueIds(stats, allowed, now = Date.now()) {
  return [...allowed].filter(id => isDue(stats[id], now)).sort((a, b) => priority(stats[b], now) - priority(stats[a], now));
}
