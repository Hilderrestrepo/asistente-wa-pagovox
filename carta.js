// «Menú y QR»: el enlace público del catálogo y su código para imprimir.
let CARTA = null, cartaMal = false;
const enlaceCarta = () => new URL('menu.html#c=' + CARTA, location.href).href;
async function cargarCarta() {
  const { data, error } = await cliente.rpc('mi_carta');
  cartaMal = !!error || !data; if (error) console.error(error);
  CARTA = data || null;
}
function imagenQr(texto) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = 4, p = 16, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = (n + m * 2) * p;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (q.isDark(f, k)) g.fillRect((k + m) * p, (f + m) * p, p, p);
  return c.toDataURL('image/png');
}
function verCarta() {
  const marco = (s) => `<div class="hoja pila"><h1>Menú y QR</h1>${s}</div>`;
  if (!prendida('menu')) return marco('<div class="tarjeta"><p>Prende «Menú con enlace y QR» en <a href="configuracion.html#funciones">Funciones</a>.</p></div>');
  if (!CARTA) return marco(`<div class="tarjeta"><p class="${cartaMal ? 'error' : 'sub'}">${cartaMal ? 'No se pudo cargar. Revisa tu internet.' : 'Cargando…'}</p></div>`);
  const url = enlaceCarta(), qr = imagenQr(url);
  return marco(`<div class="tarjeta carta-qr"><p>Quien abra este enlace ve tus productos disponibles y sus precios, sin entrar a tu cuenta.</p>
    <img src="${qr}" alt="QR de tu menú"><p class="enlace">${escapar(url)}</p>
    <div class="botones"><button type="button" data-copiarcarta>Copiar enlace</button><a class="boton claro" href="${qr}" download="QR de mi menu.png">Guardar el QR</a><a class="boton claro" href="${escapar(url)}" target="_blank" rel="noopener">Ver mi menú</a></div></div>`);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copiarcarta]'); if (!b) return;
  try { await navigator.clipboard.writeText(enlaceCarta()); avisar('Enlace copiado.'); } catch (_) { avisar('No se pudo copiar.', true); }
});
