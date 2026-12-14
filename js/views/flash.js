import { h, exhibitTable } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { domainById, taskById } from "../config/eco-config.js";
import { text, answerText } from "../core/question-model.js";

export function renderFlash(ctx) {
  const f = ctx.flash;
  if (f.cur >= f.ids.length) return [h("div", { class: "results-box center" },
    h("h2", {}, t("mode_flash")), h("p", {}, t("flashDone", { k: f.knew, n: f.ids.length })),
    h("button", { class: "btn btn-green", type: "button", onclick: () => ctx.navigate("home") }, t("backHome")))];
  const q = ctx.bankIndex.get(f.ids[f.cur]), dom = domainById(q.domain), task = taskById(q.task);
  return [
    h("div", { class: "progress" }, h("div", { class: "progress-bar", style: { width: Math.round((f.cur / f.ids.length) * 100) + "%" } })),
    h("div", { class: "exam-counter" }, `${f.cur + 1} / ${f.ids.length}`),
    h("div", { class: "q-box flash-card" + (f.flipped ? " flipped" : "") },
      h("div", { class: "badges" }, h("span", { class: "badge", style: { borderColor: dom.color } }, `${dom.icon} ${loc(dom.name)}`),
        h("span", { class: "badge" }, `${task.id} ${loc(task.name)}`)),
      h("div", { class: "q-text", id: "qStem", tabindex: "-1" }, text(q, "stem").value),
      exhibitTable(q),
      f.flipped && h("div", { class: "explanation", role: "status" },
        h("strong", {}, "✔ " + answerText(q)), h("p", { class: "muted" }, text(q, "rationale").value.correct))),
    h("div", { class: "center" },
      !f.flipped ? h("button", { class: "btn btn-blue", type: "button", onclick: ctx.flipFlash }, t("flip"))
        : [h("button", { class: "btn btn-red", type: "button", onclick: () => ctx.gradeFlash(false) }, t("didntKnow")),
           h("button", { class: "btn btn-green", type: "button", onclick: () => ctx.gradeFlash(true) }, t("knew"))]),
    h("div", { class: "center" }, h("button", { class: "btn btn-gray", type: "button", onclick: () => ctx.navigate("home") }, t("exit")))
  ];
}
