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
