// Question Progress (v1.8.67). One status per question, derived from the per-question stats the app already keeps (qstats):
//   unseen    never answered and never graded as a flashcard
//   weak      the last answer was wrong (Leitner box 0: it is due for review right away)
//   mastered  the last answer was right AND the question reached box >= 3, i.e. three confident correct answers in a row since the last
//             mistake (a correct but low-confidence answer drops it back to box 1; Leitner interval from 7 days up)
//   progress  seen, not weak and not yet mastered
// The thresholds are personal study criteria, not official PMI rules.
export const MASTERED_BOX = 3;
export const PROGRESS_STATUSES = Object.freeze(["mastered", "progress", "weak", "unseen"]);

export function questionStatus(s) {
  if (!s || !((s.attempts || 0) > 0 || (s.flash || 0) > 0)) return "unseen";
  if (s.lastCorrect === false) return "weak";
  if (s.lastCorrect === true && (s.box ?? 0) >= MASTERED_BOX) return "mastered";
  return "progress";
}

// ids: question ids in display order (the position in the list is the number shown). Returns {cells:[{n,id,status,attempts,correct}], counts}
export function progressMap(stats, ids) {
  const counts = { mastered: 0, progress: 0, weak: 0, unseen: 0 };
  const cells = ids.map((id, i) => {
    const s = stats?.[id], status = questionStatus(s);
    counts[status]++;
    return { n: i + 1, id, status, attempts: s?.attempts || 0, correct: s?.correct || 0 };
  });
  return { cells, counts };
}
