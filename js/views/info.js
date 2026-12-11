import { h } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { APP_VERSION_NUMERIC } from "../config/app-config.js";
import { DOMAINS, TASKS, ENABLED_TYPES } from "../config/eco-config.js";
import { bankAuditSection } from "./bank.js";

// v1.8.68: Info screen = header card + "Features" card + "Keyboard Shortcuts" card + bank audit card.
// Every figure comes from the code (bank size, target, domain weights, ECO tasks, question types) or from the Home mode strings (modeD_*),
// so this screen cannot go stale. Each feature has a verified counterpart in the app (see the "Info:" tests).
export const FEATURE_IDS = Object.freeze(["questions", "types", "domains", "filters", "learn", "practice", "mock", "full", "review_mode", "flash",
  "review", "results", "plan", "progress", "history", "readiness", "random", "flag", "confidence", "time", "autosave", "backup", "pwa", "shortcuts", "theme"]);

export function featureList(ctx) {
  const n = ctx.pool({}).length, target = ctx.audit.coverage.target, mix = ctx.audit.coverage.approach;
  const domains = DOMAINS.map(d => `${loc(d.name)} ${d.weight}%`).join(" · ");
  // v2.2.1-en: only the types present in the bank (the ones used by Andrew Ramdayal), not every type the engine supports.
  const used = ENABLED_TYPES.filter(x => ctx.bank.some(q => q.type === x)), types = used.map(x => t("qtype_" + x)).join(" · ");
  const mode = m => ({ id: m === "review" ? "review_mode" : m, title: t("mode_" + m), desc: t("modeD_" + m) });
  const f = (id, vars) => ({ id, title: t("ft_" + id, vars), desc: t("fd_" + id, vars) });
  return [
    f("questions", { n, target, pred: mix.predictivePct, ah: mix.agileHybridPct }),   // v1.10.5: approach mix from the code instead of "complete bank"
    f("types", { n: used.length, list: types }),
    f("domains", { n: DOMAINS.length, list: domains, tasks: TASKS.length }),
    f("filters"),
    mode("learn"), mode("practice"), mode("mock"), mode("full"), mode("review"), mode("flash"),
    f("review"), f("results"), f("plan"), f("progress"), f("history"), f("readiness"), f("random"), f("flag"), f("confidence"),
    f("time"), f("autosave"), f("backup"), f("pwa"), f("shortcuts"), f("theme")
  ];
}

// [keys, action]. The keys shown are exactly the ones app.js handles (a browser test presses each of them).
export function shortcutRows() {
  return [["← →", t("kNav")], ["A B C D", t("kSel")], ["1 2 3 4", t("kSelAlt")], ["Q W E", t("kConf")], ["Enter", t("kCheck")],
          ["F", t("kFlag")], [t("kSpace"), t("kFlip")], ["N Y", t("kGrade")]];
}

// v2.2.0-en: real exam format, pace rule and exam-day advice (from the guidance given by Leonardo).
export function examFormatSection() {
  // v2.3.3-en: the three cards use the Features layout (item name + description), no bullets.
  const card = (id, title, keys) => h("section", { class: "info-card", "data-section": id }, h("h3", { class: "info-card-title" }, t(title)),
    h("ul", { class: "feat-list" }, keys.map(k => h("li", { class: "feat-item", "data-item": k },
      h("div", { class: "feat-name" }, t(k + "_t")), h("div", { class: "feat-desc" }, t(k + "_d"))))));
  return [card("exam-format", "fmtTitle", ["fmt1", "fmt2", "fmt3", "fmt4", "fmt5", "fmt6"]),
          card("exam-pace", "fmtPaceTitle", ["fmtPace1", "fmtPace2", "fmtPace3"]),
          card("exam-advice", "fmtTipsTitle", ["fmtTip1", "fmtTip2", "fmtTip3", "fmtTip4", "fmtTip5"])];
}

export function renderInfo(ctx) {
  return [
    h("section", { class: "info-card info-hero" }, h("div", { class: "hero", "aria-hidden": "true" }, "🎓"),
      h("h2", {}, `PMP 2026 Practice Exam Dashboard v${APP_VERSION_NUMERIC}`),
      h("p", { class: "info-hero-text" }, t("infoHeroText"))),
    ...examFormatSection(),
    h("section", { class: "info-card" }, h("h3", { class: "info-card-title" }, t("infoFeatures")),
      h("ul", { class: "feat-list" }, featureList(ctx).map(x =>
        h("li", { class: "feat-item", "data-feature": x.id }, h("div", { class: "feat-name" }, x.title), h("div", { class: "feat-desc" }, x.desc))))),
    h("section", { class: "info-card" }, h("h3", { class: "info-card-title" }, t("shortcuts")),
      h("table", { class: "keys-table" },
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("keyCol")), h("th", { scope: "col" }, t("actionCol")))),
        h("tbody", {}, shortcutRows().map(([k, a]) => h("tr", {}, h("td", {}, h("code", {}, k)), h("td", {}, a)))))),
    h("section", { class: "info-card info-audit" }, ...bankAuditSection(ctx))
  ];
}
