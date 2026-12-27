// Lo que comparten todas las páginas: conexión, sesión, menú y utilidades.
const SUPABASE_URL = 'https://loolmnaqyvyxkfjlvvja.supabase.co';
const SUPABASE_KEY = 'sb_publishable_UJkSzsk35-JqHWZgQzUaRQ_jXtI17lD';
const cliente = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const $ = (s, d = document) => d.querySelector(s);
const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pesos = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
const ZONA = 'America/Bogota';
const dia = (f) => new Date(f).toLocaleDateString('en-CA', { timeZone: ZONA });
const horaDe = (f) => new Date(f).toLocaleTimeString('es-CO', { timeZone: ZONA, hour: 'numeric', minute: '2-digit' });
function cuando(f, corto) {
  const d = dia(f);
  if (d === dia(Date.now())) return corto ? horaDe(f) : 'hoy, ' + horaDe(f);
  if (d === dia(Date.now() - 864e5)) return corto ? 'ayer' : 'ayer, ' + horaDe(f);
  const x = new Date(f).toLocaleDateString('es-CO', { timeZone: ZONA, day: 'numeric', month: 'short' });
  return corto ? x : x + ', ' + horaDe(f);
}
const telBonito = (t) => { const m = /^57(3\d\d)(\d{3})(\d{4})$/.exec(t || ''); return m ? `${m[1]} ${m[2]} ${m[3]}` : (t || ''); };

const plano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Botones de filtro con su cantidad. opciones: [valor, texto, cantidad]
const fichas = (nombre, actual, opciones, titulo) => `<div class="fichas" role="group" aria-label="${titulo}">${opciones.map(([v, t, n]) => `<button type="button" data-filtro="${nombre}" data-valor="${v}" aria-pressed="${v === actual}">${t}${n == null ? '' : ` <span>${n.toLocaleString('es-CO')}</span>`}</button>`).join('')}</div>`;

let relojAviso;
function avisar(texto, mal) {
  let a = $('.aviso');
  if (!a) { a = document.createElement('div'); a.setAttribute('role', 'status'); document.body.append(a); }
  a.className = 'aviso' + (mal ? ' mal' : ''); a.textContent = texto; a.hidden = false;
  clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, mal ? 7000 : 3500);
}

const MENU = [
  ['', [['inicio', 'Inicio', 'panel.html#inicio']]],
  ['Ventas', [['chats', 'Chats', 'panel.html#chats'], ['pagos', 'Pagos', 'panel.html#pagos'], ['pedidos', 'Pedidos', 'panel.html#pedidos']]],
  ['Clientes', [['clientes', 'Mis clientes', 'panel.html#clientes'], ['plantillas', 'Plantillas', 'panel.html#plantillas']]],
  ['Mi agente', [['probar', 'Probar el bot', 'panel.html#probar'], ['productos', 'Productos', 'configuracion.html#productos'], ['memorias', 'Lo que sabe el bot', 'configuracion.html#memorias'], ['instrucciones', 'Cómo responde', 'configuracion.html#instrucciones'], ['horario', 'Horario', 'configuracion.html#horario'], ['seguimiento', 'Seguimiento', 'configuracion.html#seguimiento'], ['conexion', 'Mi WhatsApp', 'configuracion.html#conexion']]],
];
function pintarMenu(actual) {
  $('#menu').className = 'nav';
  $('#menu').innerHTML = `<div class="marca"><small>Asistente WA</small><b>PagoVox</b><div class="franja" aria-hidden="true"><i></i><i></i><i></i></div><button type="button" class="abrir-menu" data-menu aria-expanded="false" aria-controls="secciones">Menú</button></div>
    <div class="sec" id="secciones">${MENU.map(([g, xs]) => `<div class="grupo">${g ? `<h2>${g}</h2>` : ''}${xs.map(([k, t, h]) => `<a href="${h}" data-sec="${k}">${t}<span></span></a>`).join('')}</div>`).join('')}<button type="button" class="salir-movil" data-salir>Cerrar sesión</button></div>
    <div class="pie"><p id="negocio"></p><button type="button" data-salir>Cerrar sesión</button></div>`;
  marcarMenu(actual);
}
function marcarMenu(actual) {
  document.querySelectorAll('[data-sec]').forEach((a) => a.dataset.sec === actual ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
// En el celular el menú se abre y se cierra con un botón.
function abrirMenu(si) { $('#menu').classList.toggle('abierto', si); $('[data-menu]')?.setAttribute('aria-expanded', si); }
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-menu]')) abrirMenu(!$('#menu').classList.contains('abierto'));
  else if ($('#menu.abierto') && (e.target.closest('[data-sec]') || !e.target.closest('#menu'))) abrirMenu(false);
});
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-salir]')) return;
  await cliente.auth.signOut(); location.href = 'registro.html';
});

// Devuelve el usuario y su agente; la primera vez crea el agente vacío. Sin sesión, manda a entrar.
async function abrirSesion() {
  if (!cliente) throw new Error('No se pudo cargar el sistema. Revisa tu internet y recarga la página.');
  const { data } = await cliente.auth.getSession();
  if (!data.session) { location.replace('registro.html'); return null; }
  const usuario = data.session.user;
  const r = await cliente.from('agentes').select('*').eq('dueno_id', usuario.id).order('creado_en').limit(1);
  if (r.error) throw r.error;
  let agente = r.data[0];
  if (!agente) {
    const n = await cliente.from('agentes').insert({ nombre: 'Mi agente', negocio: 'Mi negocio', dueno_id: usuario.id }).select().single();
    if (n.error) throw n.error;
    agente = n.data;
  }
  if ($('#negocio')) $('#negocio').textContent = agente.negocio;
  return { usuario, agente };
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
