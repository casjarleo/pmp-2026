import { h } from "../ui/dom.js";
import { t } from "../config/i18n.js";
import { DEFAULT_SETTINGS, LIMITS } from "../config/app-config.js";
import { isUnreviewed } from "../core/selection-engine.js";

export function renderSettings(ctx) {
  const s = ctx.settings;
  // v1.10.4: the "include unreviewed content" option only appears if the bank holds unreviewed items 
  const anyUnreviewed = [...ctx.bankIndex.values()].some(isUnreviewed);
  const num = (id, val, [min, max], label) => h("label", { class: "field" }, h("span", {}, label),
    h("input", { id, type: "number", min, max, step: 1, value: val, required: true, inputmode: "numeric" }));
  const out = h("output", { id: "thrOut", for: "thr" }, s.passThreshold + "%");
  const form = h("form", { class: "settings", onsubmit: e => { e.preventDefault(); const f = e.target;
      ctx.updateSettings({ ...s, passThreshold: +f.thr.value,
        readiness: { consecutiveMocks: +f.rMocks.value, minEachMock: +f.rEach.value, minAverage: +f.rAvg.value, minDomain: +f.rDom.value },
        showDraftQuestions: f.drafts ? f.drafts.checked : s.showDraftQuestions, confidencePrompt: f.conf.checked });
      ctx.toast(t("saved")); } },
    h("div", { class: "results-box" }, h("h3", {}, t("thrTitle")),
      h("p", { class: "muted small" }, t("thrHelp")),
      h("div", { class: "thr-row" },
        h("input", { id: "thr", type: "range", min: LIMITS.passThreshold[0], max: LIMITS.passThreshold[1], step: 1,
          value: s.passThreshold, "aria-describedby": "thrOut", oninput: e => { out.textContent = e.target.value + "%"; } }), out)),
    h("div", { class: "results-box" }, h("h3", {}, t("readyTitle")),
      h("div", { class: "grid2" },
        num("rMocks", s.readiness.consecutiveMocks, LIMITS.consecutiveMocks, t("readyMocks")),
        num("rEach", s.readiness.minEachMock, LIMITS.percent, t("readyEach")),
        num("rAvg", s.readiness.minAverage, LIMITS.percent, t("readyAvg")),
        num("rDom", s.readiness.minDomain, LIMITS.percent, t("readyDom")))),
    h("div", { class: "results-box" },
      anyUnreviewed && h("label", { class: "check" }, h("input", { id: "drafts", type: "checkbox", checked: s.showDraftQuestions }), t("showDrafts")),
      h("label", { class: "check" }, h("input", { id: "conf", type: "checkbox", checked: s.confidencePrompt }), t("askConf"))),
    h("div", { class: "center" },
      h("button", { class: "btn btn-green", type: "submit" }, t("save")),
      h("button", { class: "btn btn-gray", type: "button", onclick: () => { ctx.updateSettings({ ...DEFAULT_SETTINGS, theme: s.theme }); ctx.toast(t("saved")); } }, t("restore"))));

  const file = h("input", { type: "file", accept: "application/json", hidden: true, onchange: async e => {
    try { const ok = ctx.repo.importAll(JSON.parse(await e.target.files[0].text())); ctx.toast(t(ok ? "importOk" : "importErr")); if (ok) ctx.reload(); }
    catch { ctx.toast(t("importErr")); } } });
  const data = h("div", { class: "results-box" }, h("h3", {}, t("dataTitle")),
    h("div", { class: "center" },
      h("button", { class: "btn btn-blue", type: "button", onclick: () => {
        const blob = new Blob([JSON.stringify(ctx.repo.exportAll(), null, 1)], { type: "application/json" });
        const a = h("a", { href: URL.createObjectURL(blob), download: `pmp26en-backup-${new Date().toISOString().slice(0, 10)}.json` });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } }, t("exportBtn")),
      h("button", { class: "btn btn-gray", type: "button", onclick: () => file.click() }, t("importBtn")), file));
  return [h("h2", {}, t("settingsTitle")), form, data];
}
