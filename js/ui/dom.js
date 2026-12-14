// Construcción de DOM segura: el texto SIEMPRE se inserta como textContent (sin innerHTML).
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || typeof c === "boolean") continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
export const mount = (root, ...nodes) => {
  // v1.8.51: conditional render expressions can yield booleans at the top level.
  // DOM.replaceChildren stringifies them ("falsefalse" / "false"), so never mount raw booleans.
  const safe = nodes.flat(Infinity).filter(n => n != null && typeof n !== "boolean");
  root.replaceChildren(...safe);
};
export const $ = id => document.getElementById(id);
export function bar(pct, color) {
  return h("div", { class: "bar", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 },
    h("div", { class: "bar-fill", style: { width: Math.max(0, Math.min(100, pct)) + "%", background: color } }));
}
export const colorFor = (p, thr) => (p >= thr ? "var(--green)" : p >= thr - 10 ? "var(--orange)" : "var(--red)");
// v2.9.0-en: exhibit table attached to a question (e.g. the RACI chart of PES6-03). Text only, via h() (no innerHTML).
export function exhibitTable(q) {
  const x = q?.exhibit; if (!x) return null;
  // v2.10.0-en: exhibit image (e.g. the control chart of PES7-14)
  if (x.img?.src) return h("figure", { class: "exhibit exhibit-figure" }, h("img", { class: "exhibit-img", src: x.img.src, alt: x.img.alt?.en || "" }),
    x.note?.en && h("figcaption", { class: "exhibit-note" }, x.note.en));
  if (!Array.isArray(x.head) || !Array.isArray(x.rows)) return null;
  return h("figure", { class: "exhibit" },
    h("div", { class: "exhibit-scroll" },
      h("table", { class: "exhibit-table" },
        h("thead", {}, h("tr", {}, x.head.map(c => h("th", { scope: "col" }, c)))),
        h("tbody", {}, x.rows.map(r => h("tr", {}, r.map((c, i) => i === 0 ? h("th", { scope: "row" }, c) : h("td", {}, c))))))),
    x.note?.en && h("figcaption", { class: "exhibit-note" }, x.note.en));
}
