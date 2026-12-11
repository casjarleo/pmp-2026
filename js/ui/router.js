// Router por hash: permite botón Atrás del navegador y enlaces directos a vistas.
export function createRouter(routes, onChange) {
  const go = () => {
    const name = (location.hash.replace(/^#\/?/, "") || "home").split("?")[0];
    const view = routes[name] ? name : "home";
    onChange(view);
  };
  addEventListener("hashchange", go);
  return { start: go, navigate: v => { if (location.hash !== "#/" + v) location.hash = "#/" + v; else go(); } };
}
