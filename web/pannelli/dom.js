// dom.js — crea un elemento: h('button', { class: 'x', onclick: f }, 'Send')
export function h(tag, dati = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(dati)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...figli.filter((f) => f != null));
  return e;
}
