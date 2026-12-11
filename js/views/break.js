import { h } from "../ui/dom.js";
import { t } from "../config/i18n.js";
import { hasCaseSection, sectionInfo } from "../core/session-engine.js";
import { fmt } from "../core/timer-engine.js";

export function renderBreak(ctx) {
  const s = ctx.session, total = s.sections.length - 1, nx = hasCaseSection(s) ? sectionInfo(s, s.section) : null;
  return [h("div", { class: "results-box center break-box" },
    h("h2", {}, t("breakTitle", { i: s.breaksTaken + 1, t: total })),
    h("div", { id: "breakTimer", class: "score-big", role: "timer" }),
    h("p", { class: "muted" }, t("breakInfo")),
    s.meta?.pace && h("p", { class: "break-pace" }, t("breakPace", { n: s.section + 1, q: s.sections[s.section - 1] + 1, c: s.meta.pace.checkpoints[s.section], left: fmt(Math.max(0, s.timeLimitSec * 1000 - (s.clockMs || 0))), mg: Math.round(s.meta.pace.marginSec / 60) })),   // v2.2.0-en
    h("p", { class: "muted small" }, t("breakTips")),
    nx && h("p", { class: "break-next" }, t("breakNext", { label: nx.kind === "cases" ? t("secCases") : t("secIndepPart", { p: nx.part, n: nx.parts }) })),
    h("button", { class: "btn btn-green", type: "button", onclick: ctx.resumeAfterBreak }, t("resumeExam", { n: s.section + 1 })))];
}
