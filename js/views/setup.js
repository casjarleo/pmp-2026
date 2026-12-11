import { multiQuestionCaseIds } from "../core/scenario.js";
import { h } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { DOMAINS, TASKS, APPROACHES } from "../config/eco-config.js";
import { MODE_DEFS, planTimed, coverageCheck } from "../core/exam-plan.js";
import { completeScenarios } from "../core/scenario.js";
import { EXAM } from "../config/eco-config.js";

export function renderSetup(ctx) {
  const mode = ctx.setupMode, def = MODE_DEFS[mode];
  const head = [h("h2", {}, t("mode_" + mode)), h("p", { class: "muted" }, t("modeD_" + mode))];
  const backBtn = h("button", { class: "btn btn-gray", type: "button", onclick: () => ctx.navigate("home") }, t("back"));
  const draftsNote = ctx.settings.showDraftQuestions && h("p", { class: "warn-note" }, t("draftsIncludedWarn"));

  if (mode === "mock") {   // v2.4.3-en: same form as the other modes — Section dropdown, live spec line, Back / Start
    const pool = ctx.pool({}), nScn = Math.min(EXAM.caseScenarios, completeScenarios(pool, ctx.bank).length);
    const label = { s1: t("mockOpt1"), s2: t("mockOpt23", { n: 2 }), s3: t("mockOpt23", { n: 3 }) };
    const sel = h("select", { id: "fSection" }, ["s1", "s2", "s3"].map(v => h("option", { value: v }, label[v])));
    const spec = h("p", { class: "spec", "aria-live": "polite" }), caseLine = h("p", { class: "muted small case-section-spec" });
    const warn = h("p", { class: "warn-note", hidden: true });
    const startBtn = h("button", { class: "btn btn-green", type: "button", onclick: () => ctx.start("mock", { variant: sel.value }) }, t("start"));
    const refresh = () => {
      const p = planTimed("mock", pool.length, sel.value);
      spec.textContent = t("mockSpec", { n: p.count, m: Math.round(p.timeLimitSec / 60) });
      caseLine.textContent = sel.value === "s1" ? (nScn ? t("caseSectionSpec", { k: nScn, q: nScn * 5 }) : t("caseSectionNone")) : t("mockNoCases");
      warn.hidden = !p.bankLimited; warn.textContent = p.bankLimited ? t("bankLimitedWarn", { a: pool.length, r: MODE_DEFS.mock.variants[sel.value].count }) : "";
      startBtn.disabled = !p.count;
    };
    sel.addEventListener("change", refresh); refresh();
    return [...head, h("div", { class: "results-box" },
      h("label", { class: "field" }, t("mockSectionLabel"), sel),
      spec, caseLine,
      h("p", { class: "muted small pace-rule" }, t("mockPace")),
      h("p", { class: "muted small" }, t("examRules")),
      warn, draftsNote),
      h("div", { class: "center" }, backBtn, startBtn)];
  }

  if (def.timed) {
    const pool = ctx.pool({}), avail = pool.length, p = planTimed(mode, avail), r = def.count, cov = coverageCheck(pool, p.count);
    const covText = cov.domains.filter(d => d.available < d.expected).map(d => `${loc(DOMAINS.find(x => x.id === d.id).name)} ${d.available}/${d.expected}`).join(" · ");
    const nScn = mode === "full" ? Math.min(EXAM.caseScenarios, completeScenarios(pool, ctx.bank).length) : 0;
    return [...head, h("div", { class: "results-box" },
      h("p", { class: "spec" }, mode === "full" && p.count === EXAM.totalQuestions ? t("fullSpec") : t("timedSpec", { n: p.count, m: Math.round(p.timeLimitSec / 60), s: p.sections.length, p: p.pretest })),
      mode === "full" && h("p", { class: "muted small pace-rule" }, t("paceRule")),
      mode === "full" && h("p", { class: "muted small case-section-spec" }, nScn ? t("caseSectionSpec", { k: nScn, q: nScn * 5 }) : t("caseSectionNone")),
      h("p", { class: "muted small" }, t("examRules")),
      p.bankLimited && h("p", { class: "warn-note" }, t("bankLimitedWarn", { a: avail, r })),
      cov.limited && h("p", { class: "warn-note coverage-warn" }, t("coverageLimitedWarn", { d: covText })),
      draftsNote),
      h("div", { class: "center" }, backBtn,
        h("button", { class: "btn btn-green", type: "button", disabled: !p.count, onclick: () => ctx.start(mode, {}) }, t("start")))];
  }

  if (mode === "review") {
    const due = ctx.dueCount();
    const sel = h("select", { id: "fCount" }, def.counts.map(n => h("option", { value: n }, n)));
    return [...head, h("div", { class: "results-box" },
      h("p", { class: "spec" }, due ? `${due} ${t("dueNow")}` : t("nothingDue")),
      h("label", { class: "field" }, t("count"), sel)),
      h("div", { class: "center" }, backBtn,
        h("button", { class: "btn btn-green", type: "button", disabled: !due, onclick: () => ctx.start("review", { count: +sel.value }) }, t("start")))];
  }

  // learn / practice / flash: filtros encadenados con conteo en vivo
  const opt = (v, l) => h("option", { value: v }, l);
  const fDom = h("select", { id: "fDom" }, opt("all", t("all")), DOMAINS.map(d => opt(d.id, loc(d.name))));
  const fTask = h("select", { id: "fTask" });
  const fApp = h("select", { id: "fApp" }, opt("all", t("all")), APPROACHES.map(a => opt(a.id, loc(a.name))));
  const fCount = h("select", { id: "fCount" }, def.counts.map(n => opt(n, n)));
  const availEl = h("p", { class: "spec", "aria-live": "polite" });
  const filters = () => ({ domain: fDom.value, task: fTask.value, approach: fApp.value });
  const multi = multiQuestionCaseIds(ctx.bank), refresh = () => { availEl.textContent = `${ctx.pool(filters()).filter(q => mode !== "flash" || !(q.caseId && multi.has(q.caseId))).length} ${t("available")}`; };   // v2.4.1-en: flashcards exclude case-study questions
  const fillTasks = () => {
    fTask.replaceChildren(opt("all", t("allTasks")),
      ...TASKS.filter(x => fDom.value === "all" || x.domain === fDom.value).map(x => opt(x.id, `${x.id} ${loc(x.name)}`)));
    refresh();
  };
  fDom.addEventListener("change", fillTasks); fTask.addEventListener("change", refresh); fApp.addEventListener("change", refresh);
  fillTasks();
  return [...head,
    h("form", { class: "results-box", onsubmit: e => { e.preventDefault(); ctx.start(mode, { domain: fDom.value, task: fTask.value, approach: fApp.value, count: +fCount.value }); } },
      h("div", { class: "controls" },
        h("label", {}, t("domain"), fDom), h("label", {}, t("task"), fTask),
        h("label", {}, t("approach"), fApp), h("label", {}, t("count"), fCount)),
      availEl, draftsNote,
      h("div", { class: "center" }, backBtn, h("button", { class: "btn btn-green", type: "submit" }, t("start"))))];
}
