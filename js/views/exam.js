import { h, exhibitTable } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { domainById, taskById, APPROACHES } from "../config/eco-config.js";
import { text, isAnswered } from "../core/question-model.js";
import { renderControl } from "./question-types.js";
import { sectionBounds, isLastSection, scenarioAt, hasCaseSection, sectionInfo } from "../core/session-engine.js";

const LETTERS = "ABCDEF";
export const EXAM_MODES = new Set(["mock", "full"]);   // condiciones de examen: sin etiquetas ni feedback

export function renderExam(ctx) {
  const s = ctx.session, it = s.items[s.cur], q = ctx.bankIndex.get(it.qid);
  const stem = text(q, "stem"), opts = text(q, "options"), why = text(q, "rationale");
  const showFb = s.feedback && it.checked, dom = domainById(q.domain), task = taskById(q.task);
  const multiple = q.type === "multiple", examLike = EXAM_MODES.has(s.mode);
  const [a, b] = sectionBounds(s), multiSection = s.sections.length > 1;
  const secItems = s.items.slice(a, b);
  const answered = secItems.filter(x => x.selected?.length).length, flagged = secItems.filter(x => x.flagged).length;
  const atSectionEnd = s.cur === b - 1;
  const sc = scenarioAt(s, s.cur), caseSec = hasCaseSection(s);
  const secLabel = () => { const i = sectionInfo(s); return i.kind === "cases" ? t("secCases") : t("secIndepPart", { p: i.part, n: i.parts }); };

  const badges = h("div", { class: "badges" },
    !examLike && h("span", { class: "badge", style: { borderColor: dom.color } }, `${dom.icon} ${loc(dom.name)}`),
    !examLike && h("span", { class: "badge" }, `${task.id} ${loc(task.name)}`),
    !examLike && h("span", { class: "badge" }, loc(APPROACHES.find(x => x.id === q.approach).name)),
    multiple && h("span", { class: "badge" }, `✔✔ ${q.answer.length}`),
    h("span", { class: "badge type-badge", "data-type": q.type }, t("qtype_" + q.type)),
    ["draft", "validated"].includes(q.quality.status) && h("span", { class: "badge badge-warn" }, t("draftBadge")));

  const options = renderControl(q,it,v => ctx.setResponse(v, q.type !== "calculation"),showFb,showFb);

  const conf = ctx.settings.confidencePrompt && h("div", { class: "conf", role: "group", "aria-label": t("confidence") },
    h("span", { class: "muted small" }, t("confidence") + ":"),
    [[1, "confLow"], [2, "confMid"], [3, "confHigh"]].map(([v, k]) =>
      h("button", { type: "button", class: "chip" + (it.confidence === v ? " on" : ""), "aria-pressed": String(it.confidence === v),
        onclick: () => ctx.setConfidence(v) }, t(k))));

  const fb = showFb && h("div", { class: "explanation", role: "status" },
    h("strong", {}, it.correct ? "✅ " + t("correct") : "❌ " + t("incorrect")), " — ", why.value.correct);

  const grid = h("div", { class: "q-grid", "aria-label": "Navigation" }, secItems.map((x, k) => {
    const i = a + k;
    let c = "q-dot" + (i === s.cur ? " current" : "");
    if (x.checked && s.feedback) c += x.correct ? " correct-dot" : " wrong-dot"; else if (x.selected?.length) c += " answered";
    if (x.flagged) c += " flagged";
    if (caseSec && scenarioAt(s, i)?.from === i) c += " scn-start";
    return h("button", { class: c, type: "button", "aria-current": i === s.cur ? "step" : null, onclick: () => ctx.goTo(i) }, i + 1);
  }));

  let primary;
  if (s.feedback && !it.checked)
    primary = h("button", { class: "btn btn-blue", type: "button", disabled: !isAnswered(q,it.selected,it.touched), onclick: ctx.checkCurrent }, t("check"));
  else if (!atSectionEnd)
    primary = h("button", { class: "btn btn-green", type: "button", onclick: () => ctx.goTo(s.cur + 1) }, t("next"));
  else if (multiSection && !isLastSection(s))
    primary = h("button", { class: "btn btn-orange", type: "button", onclick: ctx.endSection }, t("endSection"));
  else primary = h("button", { class: "btn btn-red", type: "button", onclick: () => ctx.finishSession() }, t("finish"));

  const closeBtn = multiSection && !isLastSection(s)
    ? h("button", { class: "btn btn-orange", type: "button", onclick: ctx.endSection }, t("endSection"))
    : h("button", { class: "btn btn-red", type: "button", onclick: () => ctx.finishSession() }, t("finish"));

  return [
    ctx.sessionLocked && h("div", { class: "warn-note session-conflict", role: "alert" }, t("sessionConflict"), " ",
      h("button", { class: "btn btn-orange", type: "button", onclick: ctx.takeOverSession }, t("takeOverSession"))),
    s.timeLimitSec != null && h("div", { id: "timerDiv", class: "timer", role: "timer", "aria-live": "off" }),
    s.meta?.pace && h("div", { id: "paceDiv", class: "pace", "aria-live": "off" }),   // v2.2.0-en: pace vs the 240 · 180 · 90 plan
    s.timeLimitSec != null && h("div", { id: "lastCall", class: "warn-note last-call", role: "alert", hidden: true }),
    h("div", { class: "progress" }, h("div", { class: "progress-bar", style: { width: Math.round(((s.cur - a + 1) / (b - a)) * 100) + "%" } })),
    h("div", { class: "exam-counter", "aria-live": "polite" },
      `${t("mode_" + s.mode)}${s.meta?.mockSection ? " · " + t("mockSectionTag", { n: s.meta.mockSection }) : ""}${multiSection ? ` · ${t("section")} ${s.section + 1}/${s.sections.length}${caseSec ? ` (${secLabel()})` : ""}` : ""} · ${s.cur + 1} / ${s.items.length} · ${answered}/${b - a} ✓${flagged ? ` · ${flagged} 🚩` : ""}`),
    h("div", { class: "q-box" }, badges,
      sc && h("div", { class: "scenario-head", "data-scenario": sc.key }, t("scenarioHead", { i: sc.number, n: sc.total, q: sc.question, m: sc.size })),
      q.caseTitle && h("div", { class: "case-title" }, loc(q.caseTitle)),
      q.caseStem && loc(q.caseStem) !== loc(q.caseTitle) && h("div", { class: "case-stem" }, loc(q.caseStem)),
      q.caseImage && h("figure", { class: "case-figure" }, h("img", { class: "case-image", src: q.caseImage.src, alt: loc(q.caseImage.alt), loading: "eager", decoding: "async" })),   // v2.1.0-en (case 9 is an image)
      h("div", { class: "q-text", id: "qStem", tabindex: "-1" }, stem.value),
      exhibitTable(q),
      options, conf, fb),
    h("div", { class: "q-nav" },
      h("button", { class: "btn btn-gray", type: "button", disabled: s.cur === a, onclick: () => ctx.goTo(s.cur - 1) }, t("prev")),
      primary),
    grid,
    h("div", { class: "center" },
      h("button", { class: "btn btn-gray", type: "button", onclick: ctx.exitSession }, t("exit")),
      h("button", { class: "btn btn-gray" + (it.flagged ? " on" : ""), type: "button", "aria-pressed": String(it.flagged), onclick: ctx.toggleFlag }, t("flag")),
      closeBtn)
  ];
}
