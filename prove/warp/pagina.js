// pagina.js — la pagina di prova del warp: la pagina vera, che ha già il warp (web/warp-pagina.js),
// con il solo roll e i marker in vista.
while (!window.ascolto || !window.marker || !document.querySelector('#roll')?.parentElement.querySelector('button[aria-pressed=true]')) await new Promise((f) => setTimeout(f, 50));
document.querySelector('section[aria-label=Score]').style.display = 'none';
// Un altro esempio è un'altra musica: si riparte senza marker.
for (const b of document.getElementById('roll').parentElement.firstElementChild.querySelectorAll('button')) if (b.textContent !== 'Warp markers') b.addEventListener('click', () => warp.dimentica());
marker.mostra(true);
