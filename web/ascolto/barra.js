// barra.js — Play, Stop, Loop e scelta del suono per un oggetto. Solo i comandi:
// la grafica definitiva è quella di doc/interfaccia.
export function creaBarra(ascolto, oggetto) {
  const b = document.createElement("div"); b.style.cssText = "display:flex;gap:8px;align-items:center;margin:6px 0";
  const bottone = (testo, f) => { const e = document.createElement("button"); e.type = "button"; e.textContent = testo; e.addEventListener("click", f); b.append(e); return e; };
  bottone("Play", () => ascolto.suona(oggetto));
  bottone("Stop", () => ascolto.ferma(oggetto));
  const loop = bottone("Loop", () => { const si = loop.getAttribute("aria-pressed") !== "true"; loop.setAttribute("aria-pressed", si); loop.style.fontWeight = si ? "bold" : ""; ascolto.loop(oggetto, si); });
  loop.setAttribute("aria-pressed", false);
  const suono = document.createElement("select"); suono.setAttribute("aria-label", "Sound");
  for (const [v, t] of [["sine", "Sine (SuperCollider)"], ["piano", "Piano"]]) suono.append(new Option(t, v));
  suono.addEventListener("change", () => ascolto.scegliSuono(oggetto, suono.value)); b.append(suono);
  return b;
}
