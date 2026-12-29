// Fondo navideño del panel: luces arriba y nieve suave. Se quita solo el 7 de enero de 2027. No toca nada más.
(() => {
  if (Date.now() >= Date.parse('2027-01-07T00:00:00-05:00')) return;
  const CLAVE = 'sin_navidad';
  const leer = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };
  const guardar = (si) => { try { localStorage.setItem(CLAVE, si ? '1' : ''); } catch { /* solo esta vez */ } };
  let apagada = leer();

  const estilo = document.createElement('style');
  estilo.textContent = `#navidad{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:8}
#navidad[hidden]{display:none}
#navidad .luces{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-around;border-top:2px solid #2f4a3a}
#navidad .luces i{width:8px;height:12px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;background:var(--c);box-shadow:0 0 8px 2px var(--c);animation:titila 1.8s ease-in-out infinite alternate;animation-delay:var(--d)}
#navidad b{position:absolute;top:-24px;left:var(--x);font-weight:400;font-size:var(--t);line-height:1;color:#8fa8ee;opacity:.55;animation:nieva var(--s) linear infinite;animation-delay:var(--d)}
@keyframes titila{from{opacity:1}to{opacity:.3}}
@keyframes nieva{to{transform:translate3d(var(--v),calc(100vh + 48px),0) rotate(300deg)}}
@media (prefers-reduced-motion:reduce){#navidad b{display:none}#navidad .luces i{animation:none}}
.boton-navidad{display:block;width:100%;margin-top:8px;padding:0;background:none;color:#d5dbf4;font-size:14px;font-weight:600;text-align:left}
.sec .boton-navidad{display:none}
@media (max-width:800px){.sec .boton-navidad{display:block;text-align:center}}`;
  document.head.append(estilo);

  const capa = document.createElement('div');
  capa.id = 'navidad'; capa.setAttribute('aria-hidden', 'true'); capa.hidden = apagada;
  const colores = ['#e0294f', '#ffc629', '#17a05e', '#3f63e6'];
  const luces = Array.from({ length: Math.max(8, Math.min(30, Math.round(innerWidth / 42))) }, (_, i) => `<i style="--c:${colores[i % 4]};--d:-${(i % 5) * 0.4}s"></i>`).join('');
  const copos = Array.from({ length: innerWidth < 700 ? 18 : 34 }, (_, i) => {
    const s = 9 + Math.random() * 10;
    return `<b style="--x:${Math.random() * 100}%;--t:${9 + Math.random() * 11}px;--s:${s}s;--d:-${Math.random() * s}s;--v:${Math.random() * 80 - 40}px">${i % 3 ? '•' : '❄'}</b>`;
  }).join('');
  capa.innerHTML = `<div class="luces">${luces}</div>${copos}`;
  document.body.append(capa);

  // El botón para apagarlo va en el menú, que se dibuja después de abrir la sesión.
  const rotulo = () => apagada ? 'Poner fondo navideño' : 'Quitar fondo navideño';
  const ponerBotones = () => {
    for (const sitio of document.querySelectorAll('#menu .pie, #menu .sec')) {
      if (sitio.querySelector('.boton-navidad')) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'boton-navidad'; b.textContent = rotulo();
      sitio.append(b);
    }
  };
  const menu = document.getElementById('menu');
  if (menu) { new MutationObserver(ponerBotones).observe(menu, { childList: true }); ponerBotones(); }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.boton-navidad')) return;
    apagada = !apagada; guardar(apagada); capa.hidden = apagada;
    document.querySelectorAll('.boton-navidad').forEach((b) => { b.textContent = rotulo(); });
  });
})();
