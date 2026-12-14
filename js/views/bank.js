import { h } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { TASKS } from "../config/eco-config.js";

// v1.8.66: the bank audit is a section of Info. v1.10.5: just the ECO coverage table (no longer its own screen). Returns the nodes for that section.
export function bankAuditSection(ctx) {
  const cov = ctx.audit.coverage;
  return [
    h("h3", { class: "info-card-title" }, t("infoBankAudit")),
    // v1.10.5 (Leonardo): only the ECO coverage card remains; bank size, status, errors, content audit and warnings were removed from Info.
    h("div", { class: "results-box" }, h("h4", {}, t("coverage")),
      // v2.0.0-en: the goal and the floor come from data/eco/bank-target.js through the coverage report (nothing typed here); cells below the floor are amber.
      h("p", { class: "muted small", id: "coverageFloorNote" }, t("coverageFloorNote", { target: cov.target.toLocaleString("en-US"), min: cov.floor.min, n: cov.floor.cellsBelow, total: cov.floor.cellsTotal })),
      h("table", {}, h("thead", {}, h("tr", {}, ["ECO", "Task", "Pred", "Agile", "Hybrid", "Total"].map(c => h("th", { scope: "col" }, c)))),
        h("tbody", {}, cov.tasks.map(x => { const task = TASKS.find(k => k.id === x.id);
          return h("tr", { class: x.count ? "" : "row-warn" }, h("td", {}, x.id), h("td", {}, loc(task.name)),
            ...["predictive", "agile", "hybrid"].map(ap => h("td", { class: x.approaches[ap] < cov.floor.min ? "cell-low" : "" }, x.approaches[ap])), h("td", {}, x.count)); }))))
  ];
}
