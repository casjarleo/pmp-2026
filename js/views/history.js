import { h, colorFor } from "../ui/dom.js";
import { t, hasKey } from "../config/i18n.js";
import { analyticsSections } from "./analytics.js";
import { questionProgress } from "./progress.js";

export function renderHistory(ctx) {
  const hist = ctx.repo.getHistory(), thr = ctx.settings.passThreshold;
  const cards = hist.slice().reverse().map((e, i) => h("div", { class: "hist-card" },
    h("div", { class: "hist-head" },
      h("span", { class: "hist-mode" }, (hasKey("mode_" + e.mode) ? t("mode_" + e.mode) : e.mode) + (e.mockSection ? " · " + t("mockSectionTag", { n: e.mockSection }) : ""),
        e.bankLimited && h("span", { class: "badge badge-warn" }, t(e.coverageLimited ? "coverageLimitedTag" : "bankLimitedTag"))),
      h("span", { class: "hist-num" }, "#" + (hist.length - i))),
    h("div", { class: "hist-date" }, "\uD83D\uDCC5 " + new Date(e.date).toLocaleString()),
    h("div", { class: "hist-body" },
      h("div", { class: "hist-score", style: { color: colorFor(e.pct, e.threshold ?? thr) } }, e.pct + "%"),
      h("div", { class: "hist-meta" }, `${e.correct}/${e.total} · ${t("threshold")} ${e.threshold}% · ⏱ ${e.avgSec} ${t("secQ")}`))));
  const hasStats = Object.keys(ctx.repo.getStats() || {}).length > 0;
  // v1.8.67: Clear (attempt history) and Reset Stats (per-question stats) sit between Question Progress and the footer.
  const actions = h("div", { class: "hist-actions" },
    h("button", { class: "btn btn-red btn-xl", type: "button", title: t("clearTip"), disabled: !hist.length,
      onclick: () => { if (confirm(t("clearHistConfirm"))) { ctx.repo.clearHistory(); ctx.rerender(); } } }, t("clearBtn")),
    h("button", { class: "btn btn-gray btn-xl", type: "button", title: t("resetTip"), disabled: !hasStats,
      onclick: () => { if (confirm(t("resetStatsConfirm"))) { ctx.repo.resetStats(); ctx.rerender(); } } }, t("resetStatsBtn")));
  return [
    h("h2", {}, t("navHist")),
    ...(hist.length ? [
      h("h3", { class: "sec-title" }, t("analyticsTitle")),
      ...analyticsSections(ctx),
      h("h3", { class: "sec-title" }, t("attemptsTitle")),
      ...cards] : [h("p", { class: "muted center" }, t("noHist"))]),
    ...questionProgress(ctx),
    actions
  ];
}
