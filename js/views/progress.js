import { h } from "../ui/dom.js";
import { t } from "../config/i18n.js";
import { progressMap, PROGRESS_STATUSES } from "../analytics/progress-engine.js";

const NAME = { mastered: "qpMastered", progress: "qpProgress", weak: "qpWeak", unseen: "qpUnseen" };
const fill = (tpl, o) => Object.entries(o).reduce((s, [k, v]) => s.replaceAll("{" + k + "}", String(v)), tpl);

// v1.8.67: "Question Progress" section of History. One numbered cell per question of the pool the learner can receive (same order every time),
// coloured by status; the status is also in each cell's accessible name and in the legend counts, so colour is never the only cue.
export function questionProgress(ctx) {
  const ids = [...ctx.pool({})].map(q => q.id);
  const { cells, counts } = progressMap(ctx.repo.getStats(), ids);
  const grid = h("ul", { class: "qp-grid", role: "list", "aria-label": t("qpGridLabel") },
    cells.map(c => {
      const label = fill(t("qpCellTip"), { n: c.n, id: c.id, status: t(NAME[c.status]) }) + (c.attempts ? fill(t("qpCellStats"), { c: c.correct, a: c.attempts }) : "");
      return h("li", { class: "qp-cell qp-" + c.status, title: label, "aria-label": label }, String(c.n));
    }));
  const legend = h("div", { class: "qp-legend", role: "group", "aria-label": t("qpTitle") },
    PROGRESS_STATUSES.map(s => h("span", { class: "qp-key" }, h("span", { class: "qp-swatch qp-" + s, "aria-hidden": "true" }), `${counts[s]} ${t(NAME[s])}`)));
  return [h("h3", { class: "sec-title" }, t("qpTitle")), grid, legend, h("p", { class: "muted small qp-rule" }, t("qpRule"))];
}
