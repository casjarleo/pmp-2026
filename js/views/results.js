import { h, bar, colorFor, exhibitTable } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { DOMAINS, APPROACHES, domainById, taskById } from "../config/eco-config.js";
import { text, answerText, isAnswered } from "../core/question-model.js";
import { fmt } from "../core/timer-engine.js";

export function breakdown(title, rows, thr) {
  return h("div", { class: "results-box" }, h("h3", {}, title),
    rows.filter(r => r.n > 0).map(r => h("div", { class: "hist-dom-row" },
      h("div", { class: "hist-dom-title" }, r.label),
      bar(r.pct, colorFor(r.pct, thr)),
      h("div", { class: "hist-dom-pct", style: { color: colorFor(r.pct, thr) } }, `${r.pct}% (${r.c}/${r.n})`))));
}

export function renderResults(ctx) {
  const { lastResult: r, lastSession: s } = ctx, thr = r.threshold;
  // v2.4.1-en (proposal): readable review. Options listed with letters and marks; explanation as an indented list; case questions grouped under their case.
  const card = (it, i) => {
    const q = ctx.bankIndex.get(it.qid), dom = domainById(q.domain), task = taskById(q.task), ans = isAnswered(q, it.selected, it.touched);
    const optList = ["single", "multiple", "case"].includes(q.type)
      ? h("ol", { class: "rv-opts" }, text(q, "options").value.map((o, k) => {
          const isKey = q.answer.includes(k), mine = (it.selected || []).includes(k);
          return h("li", { class: "rv-opt" + (isKey ? " rv-key" : "") + (mine && !isKey ? " rv-mine-wrong" : "") },
            h("span", { class: "rv-letter" }, "ABCDEF"[k]), h("span", { class: "rv-text" }, o),
            (isKey || mine) && h("span", { class: "rv-tag" }, isKey && mine ? "✔ Your answer" : isKey ? "✔ Correct" : "✗ Your answer"));
        }))
      : h("div", { class: "rv-alt" }, h("div", {}, ans ? `${t("yourAnswer")}: ${responseText(q, it.selected)}` : t("unanswered")), !it.correct && h("div", { class: "ok" }, `${t("correct")}: ${answerText(q)}`));
    return h("div", { class: "review-q " + (it.correct ? "q-correct" : "q-wrong") },
      h("div", { class: "rv-head" }, h("span", { class: "rv-num" }, `${i + 1}`),
        h("span", { class: "rv-status " + (it.correct ? "ok" : "bad") }, it.correct ? "✅ Correct" : ans ? "❌ Incorrect" : "⚪ Unanswered"),
        h("span", { class: "rv-meta" }, `${dom.icon} ${loc(dom.name)} · ${task.id} ${loc(task.name)} · ${loc(APPROACHES.find(a => a.id === q.approach).name)}${it.pretest ? " · " + t("pretestTag") : ""}${it.flagged ? " · 🚩" : ""}`)),
      h("div", { class: "rv-stem" }, text(q, "stem").value),
      exhibitTable(q),
      optList,
      h("div", { class: "rv-expl" }, h("div", { class: "rv-expl-title" }, "💡 Explanation"), rationaleNodes(text(q, "rationale").value.correct)));
  };
  const blocks = []; let i = 0;
  while (i < s.items.length) {
    const q = ctx.bankIndex.get(s.items[i].qid);
    if (!q.caseId) { blocks.push(card(s.items[i], i)); i++; continue; }
    let j = i; while (j < s.items.length && ctx.bankIndex.get(s.items[j].qid).caseId === q.caseId) j++;
    const ok = s.items.slice(i, j).filter(x => x.correct).length;
    blocks.push(h("div", { class: "rv-case" },
      h("div", { class: "rv-case-head" }, `📘 Case study: ${loc(q.caseTitle)}`, h("span", { class: "rv-meta" }, ` · questions ${i + 1}–${j} · ${ok}/${j - i} correct`)),
      h("details", { class: "rv-case-text" }, h("summary", {}, "Show case text"), h("div", { class: "case-stem" }, loc(q.caseStem)),
        q.caseImage && h("img", { class: "case-image", src: q.caseImage.src, alt: loc(q.caseImage.alt) })),
      s.items.slice(i, j).map((it, k) => card(it, i + k))));
    i = j;
  }
  const review = h("div", { id: "reviewArea", hidden: true }, blocks);
  const meta = [`${r.correct} ${t("of")} ${r.total}`, `${t("threshold")}: ${thr}%`, `${t("avgTime")}: ${r.avgSec} ${t("secQ")}`];
  if (s.timeLimitSec != null) meta.push(`${t("timeUsed")}: ${fmt(s.clockMs)} / ${fmt(s.timeLimitSec * 1000)}`);
  return [
    h("div", { class: "results-box center" },
      h("p", { class: "muted" }, t("mode_" + s.mode) + (s.meta?.mockSection ? " · " + t("mockSectionTag", { n: s.meta.mockSection }) : "")),
      h("h2", {}, r.passed ? t("passed") : t("failed")),
      h("div", { class: "score-big", style: { color: colorFor(r.pct, thr) } }, r.pct + "%"),
      h("p", { class: "muted" }, meta.join(" · ")),
      r.pretest > 0 && h("p", { class: "muted small" }, t("pretestNote", { n: r.pretest })),
      h("p", { class: "muted small" }, t("lowConfNote", { n: r.lowConfCorrect, c: r.changed })),
      s.meta?.freshPct != null && h("p", { class: "muted small fresh-line" }, t("freshLine", { p: s.meta.freshPct, n: s.meta.freshCount, t: s.items.length })),
      s.meta?.freshPct != null && s.meta.freshPct < 50 && h("p", { class: "warn-note" }, "⚠ " + t("freshLowTag")),
      s.meta?.bankLimited && h("p", { class: "warn-note" }, "⚠ " + t(s.meta?.coverageLimited ? "coverageLimitedTag" : "bankLimitedTag"))),
      s.meta?.unreviewedIncluded && h("p", { class: "warn-note" }, "⚠ " + t("unreviewedAttemptTag")),
    breakdown(t("resultsBy"), DOMAINS.map(d => ({ label: `${d.icon} ${loc(d.name)}`, ...r.byDomain[d.id] })), thr),
    breakdown(t("byApproach"), APPROACHES.map(a => ({ label: loc(a.name), ...r.byApproach[a.id] })), thr),
    h("div", { class: "center" },
      h("button", { class: "btn btn-green", type: "button", onclick: () => ctx.navigate("home") }, t("backHome")),
      h("button", { class: "btn btn-blue", type: "button", onclick: () => { const el = document.getElementById("reviewArea"); el.hidden = !el.hidden; } }, t("review"))),
    review
  ];
}

export function responseText(q,response){
 const opts=text(q,"options").value;
 if(q.type==="calculation")return `${response[0]}${q.unit?" "+q.unit:""}`;
 if(q.type==="matching"){const L=loc(q.match.left),R=loc(q.match.right);return L.map((x,i)=>`${x} → ${R[response[i]]??"—"}`).join(" | ");}
 if(q.type==="ordering")return response.map(i=>opts[i]).join(" → ");
 if(q.type==="hotspot"){const p=q.visual.hotspots.find(x=>x.id===response[0]);return p?loc(p.label):response[0];}
 return response.map(i=>opts[i]).join(" | ");
}

// v2.4.1-en: the source explanations use "• Label: text" lines and "    • " sub-points. Rendered as an indented list; the label before ":" is bold. No text is changed.
export function rationaleNodes(raw) {
  const out = []; let list = null, sub = null, last = null;
  const item = line => { const m = line.match(/^([^:]{1,60}):\s*(.*)$/); return m ? [h("strong", {}, m[1] + ":"), m[2] ? " " + m[2] : ""] : [line]; };
  for (const ln of String(raw || "").split("\n")) {
    if (!ln.trim()) continue;
    const deep = /^\s{2,}•/.test(ln), bullet = /^\s*•/.test(ln), txt = ln.replace(/^\s*•\s*/, "").trim();
    if (deep && last) { if (!sub) { sub = h("ul", { class: "rv-sub" }); last.append(sub); } sub.append(h("li", {}, item(txt))); continue; }
    if (bullet) { if (!list) { list = h("ul", { class: "rv-list" }); out.push(list); } last = h("li", {}, item(txt)); sub = null; list.append(last); continue; }
    list = sub = last = null; out.push(h("p", { class: "rv-p" }, item(txt)));
  }
  return out;
}
