// Lo que comparten todas las páginas: conexión, sesión, menú y utilidades.
const SUPABASE_URL = 'https://loolmnaqyvyxkfjlvvja.supabase.co';
const SUPABASE_KEY = 'sb_publishable_UJkSzsk35-JqHWZgQzUaRQ_jXtI17lD';
// Vuelta de Facebook después de conectar el WhatsApp desde el celular. Se quita de la dirección de una vez.
const REGRESO_META = (() => {
  const q = new URLSearchParams(location.search);
  if (!/configuracion\.html$/.test(location.pathname) || !q.has('state') || !(q.has('code') || q.has('error'))) return null;
  history.replaceState(null, '', 'configuracion.html#conexion');
  return q;
})();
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
const telBonito = (t) => { const m = /^57(3\d\d)(\d{3})(\d{4})$/.exec(t || ''); return m ? `${m[1]} ${m[2]} ${m[3]}` : /^[A-Z]{2}\./.test(t || '') ? 'Usuario de WhatsApp (número oculto)' : (t || ''); };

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

// Topes de tamaño: la base no deja pasarse. Aquí se explica en palabras.
const conTope = (n, tope) => `${Number(n).toLocaleString('es-CO')} de ${Number(tope).toLocaleString('es-CO')}`;
function porTope(e, a) {
  const t = String(e?.message || '');
  return t.includes('tope_prompt') ? `Las instrucciones son muy largas. Caben ${a.tope_prompt.toLocaleString('es-CO')} letras: recorta lo que se repita y pasa precios a Productos.`
    : t.includes('tope_estilo') ? 'El estilo es muy largo. Caben 2.000 letras.'
    : t.includes('tope_saber') ? `Ya no cabe. Entre todos los temas puedes tener ${a.tope_saber.toLocaleString('es-CO')} letras. Acorta alguno o borra lo que no uses.`
    : t.includes('tope_productos') ? `Ya no caben más. Tu plan permite ${a.tope_productos.toLocaleString('es-CO')} productos, contando cada sabor. Borra los que no vendas o escríbenos.`
    : t.includes('tope_nombre') ? 'Un producto tiene el nombre muy largo. Máximo 200 letras.' : '';
}

// Empleados: entran con su código y solo ven esto. EMP dice quién es; en la cuenta del dueño queda vacío.
let EMP = null;
try { const n = localStorage.getItem('empleado'); if (n) EMP = { nombre: n, pagos: false }; } catch (_) { /* sin guardado local */ }
const marcarEmpleado = (n) => { try { n ? localStorage.setItem('empleado', n) : localStorage.removeItem('empleado'); } catch (_) { /* sin guardado local */ } };
const MENU_EMPLEADO = [
  ['Ventas', [['chats', 'Chats', 'panel.html#chats'], ['pagos', 'Pagos', 'panel.html#pagos'], ['pedidos', 'Pedidos', 'panel.html#pedidos']]],
  ['Clientes', [['clientes', 'Mis clientes', 'panel.html#clientes'], ['plantillas', 'Plantillas', 'panel.html#plantillas']]],
  ['Este aparato', [['timbre', 'Timbre', 'panel.html#timbre']]],
];
// El dueño siempre envía plantillas; un empleado solo si el dueño se lo permitió.
const puedePl = () => !EMP || !!EMP.plantillas;
async function salirEmpleado(motivo) {
  EMP = null; marcarEmpleado(null);
  try { await cliente.auth.signOut({ scope: 'local' }); } catch (e) { console.error(e); }
  location.replace('registro.html#' + motivo);
}
const MENU = [
  ['', [['inicio', 'Inicio', 'panel.html#inicio']]],
  ['Ventas', [['chats', 'Chats', 'panel.html#chats'], ['pagos', 'Pagos', 'panel.html#pagos'], ['pedidos', 'Pedidos', 'panel.html#pedidos'], ['citas', 'Citas', 'panel.html#citas'], ['carta', 'Menú y QR', 'panel.html#carta'], ['mesas', 'Mesas', 'panel.html#mesas'], ['domicilio', 'Domicilio', 'panel.html#domicilio']]],
  ['Clientes', [['clientes', 'Mis clientes', 'panel.html#clientes'], ['plantillas', 'Plantillas', 'panel.html#plantillas']]],
  ['Mi agente', [['probar', 'Probar el bot', 'panel.html#probar'], ['funciones', 'Funciones', 'configuracion.html#funciones'], ['conector', 'Conectar tu IA', 'configuracion.html#conector'], ['frases', 'Mis frases en audio', 'configuracion.html#frases'], ['productos', 'Productos', 'configuracion.html#productos'], ['memorias', 'Lo que sabe el bot', 'configuracion.html#memorias'], ['aprendio', 'Lo que aprendió', 'configuracion.html#aprendio'], ['instrucciones', 'Cómo responde', 'configuracion.html#instrucciones'], ['horario', 'Horario', 'configuracion.html#horario'], ['empleados', 'Empleados', 'configuracion.html#empleados'], ['seguimiento', 'Seguimiento', 'configuracion.html#seguimiento'], ['timbre', 'Timbre', 'configuracion.html#timbre'], ['archivos', 'Videos y archivos', 'configuracion.html#archivos'], ['ignorados', 'A quiénes no contesta', 'configuracion.html#ignorados'], ['conexion', 'Mi WhatsApp', 'configuracion.html#conexion'], ['plan', 'Mi plan', 'configuracion.html#plan']]],
];
function pintarMenu(actual) {
  $('#menu').className = 'nav';
  $('#menu').innerHTML = `<div class="marca"><small>Asistente WA</small><b>PagoVox</b><div class="franja" aria-hidden="true"><i></i><i></i><i></i></div><button type="button" class="abrir-menu" data-menu aria-expanded="false" aria-controls="secciones">Menú</button></div>
    <div id="estadoBot" hidden></div>
    <button type="button" class="instalar-menu" data-instalar hidden></button>
    <button type="button" class="instalar-menu" data-alprender="ver" hidden>Inicio automático</button>
    <button type="button" class="instalar-menu" data-instalar="edge" hidden>Pasar a Edge (recomendado)</button>
    <div class="sec" id="secciones">${(EMP ? MENU_EMPLEADO.map(([g, xs]) => [g, xs.filter((x) => x[0] !== 'plantillas' || EMP.plantillas)]) : MENU).map(([g, xs]) => `<div class="grupo">${g ? `<h2>${g}</h2>` : ''}${xs.map(([k, t, h]) => `<a href="${h}" data-sec="${k}"${k === 'citas' || k === 'carta' || k === 'mesas' || k === 'frases' ? ' hidden' : ''}>${t}<span></span></a>`).join('')}</div>`).join('')}<button type="button" class="salir-movil" data-salir>Cerrar sesión</button></div>
    <div class="pie"><p id="negocio"></p><button type="button" data-salir>Cerrar sesión</button></div>`;
  marcarMenu(actual); pintarInstalar();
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
  if (typeof apagarTimbre === 'function') await Promise.race([apagarTimbre(), new Promise((ok) => setTimeout(ok, 3000))]); // este aparato ya no debe recibir avisos de la cuenta
  if (typeof E !== 'undefined') E.borrador = {}; try { sessionStorage.removeItem('borradores'); } catch (_) { /* no aplica */ }
  marcarEmpleado(null); await cliente.auth.signOut({ scope: 'local' }); location.href = EMP ? 'registro.html#empleado' : 'registro.html'; // solo en este aparato: los demás siguen abiertos
});

// Devuelve el usuario y su agente; la primera vez crea el agente vacío. Sin sesión, manda a entrar.
async function abrirSesion() {
  if (!cliente) throw new Error('No se pudo cargar el sistema. Revisa tu internet y recarga la página.');
  const { data } = await cliente.auth.getSession();
  if (!data.session) { location.replace('registro.html'); return null; }
  const usuario = data.session.user;
  // Si venía de conectar su IA y tuvo que entrar primero, vuelve a la pantalla de permiso (vale 10 minutos).
  let volver = null; try { volver = JSON.parse(localStorage.getItem('conectorPendiente')); localStorage.removeItem('conectorPendiente'); } catch (_) { /* nada pendiente */ }
  if (volver?.q?.startsWith('?') && Date.now() - volver.t < 600000) { location.replace('permiso.html' + volver.q); return null; }
  const r = await cliente.from('agentes').select('*').eq('dueno_id', usuario.id).order('creado_en').limit(1);
  if (r.error) throw r.error;
  let agente = r.data[0];
  if (!agente) {
    const p = await cliente.rpc('mi_puesto'); if (p.error) throw p.error;
    if (p.data?.cerrado) { await salirEmpleado('cerrado'); return null; }
    if (p.data) {
      EMP = p.data.empleado; marcarEmpleado(EMP.nombre);
      if (!/panel\.html$/.test(location.pathname)) { location.replace('panel.html#chats'); return null; }
      pintarMenu(''); $('#negocio').textContent = `${EMP.nombre}, ${p.data.negocio}`;
      pintarBot(p.data);
      if (typeof empezarTimbre === 'function') empezarTimbre(p.data);
      if (typeof empezarPresencia === 'function') empezarPresencia();
      return { usuario, agente: p.data };
    }
    if (/^empleado-.*@asistente-wa-pagovox\.invalid$/.test(usuario.email || '')) { await salirEmpleado('quitado'); return null; }
  }
  if (EMP) { EMP = null; marcarEmpleado(null); pintarMenu(''); }
  if (!agente) {
    const n = await cliente.from('agentes').insert({ nombre: 'Mi agente', negocio: 'Mi negocio', dueno_id: usuario.id }).select().single();
    if (n.error) throw n.error;
    agente = n.data;
  }
  if ($('#negocio')) $('#negocio').textContent = agente.negocio;
  pintarBot(agente);
  if (typeof empezarTimbre === 'function') empezarTimbre(agente);
  if (typeof empezarPresencia === 'function') empezarPresencia();
  if (typeof empezarUso === 'function') empezarUso();
  if (typeof cargarFunciones === 'function') cargarFunciones();
  if (typeof empezarFrases === 'function') empezarFrases();
  return { usuario, agente };
}

// Prender y apagar el bot. Se ve en el menú de todas las pantallas y en Inicio.
let BOT = null, alCambiarBot = () => {};
const botApagado = (a) => a?.modo_bot === 'apagado';
const vuelveBot = (a) => !a.apagado_hasta ? 'Queda así hasta que tú lo prendas.' : new Date(a.apagado_hasta) <= new Date() ? 'Vuelve en un momento.' : `Vuelve solo ${dia(a.apagado_hasta) === dia(Date.now() + 864e5) ? 'mañana, ' + horaDe(a.apagado_hasta) : cuando(a.apagado_hasta)}`;
const sinCuenta = () => typeof cuentaInactiva === 'function' && cuentaInactiva(); // terminó la prueba o no ha pagado
const aQuien = (modo) => modo === 'prueba' ? 'solo a los números de prueba' : 'a todos los que te escriban';
function pintarBot(a) {
  BOT = a;
  if (!EMP) pintarAvisoPrueba(a);
  const z = $('#estadoBot'); if (!z) return;
  const clave = [a.modo_bot, a.apagado_hasta, a.phone_number_id, botApagado(a) && vuelveBot(a), sinCuenta()].join(); if (z.dataset.clave === clave) return; z.dataset.clave = clave;
  z.hidden = !a.phone_number_id; // sin WhatsApp conectado no hay nada que apagar
  z.className = botApagado(a) || sinCuenta() ? 'apagado' : '';
  if (EMP) { z.innerHTML = botApagado(a) ? '<b>El bot está apagado</b><small>Contesten ustedes los chats.</small>' : `<b>${a.modo_bot === 'prueba' ? 'Bot en modo prueba' : 'Bot encendido'}</b>`; return; }
  z.innerHTML = sinCuenta() ? '<b>El bot está en pausa</b><small>No les contesta a tus clientes.</small><a href="configuracion.html#plan">Ver mi plan</a>' : botApagado(a) ? `<b>El bot está apagado</b><small>${vuelveBot(a)}</small><button type="button" data-bot="prender">Prender bot</button>`
    : `<b>${a.modo_bot === 'prueba' ? 'Modo prueba' : 'Bot encendido'}</b><button type="button" data-bot="apagar">Apagar</button>`;
}
const tarjetaBot = (a) => !a.phone_number_id || sinCuenta() ? '' : botApagado(a)
  ? `<section class="tarjeta bot-inicio apagado"><div><h2>El bot está apagado</h2><p>No le contesta a nadie ni hace seguimiento. Los mensajes siguen llegando a Chats para que respondas tú. ${vuelveBot(a)}</p></div><button type="button" data-bot="prender">Prender bot</button></section>`
  : `<section class="tarjeta bot-inicio"><div><h2>${a.modo_bot === 'prueba' ? 'Bot en modo prueba' : 'Bot encendido'}</h2><p class="sub">Le responde ${aQuien(a.modo_bot)}.</p></div><button type="button" class="no" data-bot="apagar">Apagar bot</button></section>`;
function dialogoBot(html) {
  let d = $('#dlgBot');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgBot'; document.body.append(d); }
  d.innerHTML = html; if (!d.open) d.showModal();
}
// Aviso fijo mientras el bot está en modo prueba, y la ventana para activarlo para todos.
function pintarAvisoPrueba(a) {
  let z = $('#avisoPrueba');
  const ver = !!a.phone_number_id && a.modo_bot === 'prueba' && !sinCuenta();
  if (!ver) { z?.remove(); return; }
  if (z) return;
  z = document.createElement('div'); z.id = 'avisoPrueba';
  z.innerHTML = '<p><b>Tu bot todavía NO les contesta a tus clientes.</b> Está en modo prueba.</p><button type="button" data-activar="preguntar">Activar para todos</button>';
  $('.app')?.before(z);
}
let noSeActivo = () => {};
function pedirActivar(alCancelar) {
  noSeActivo = alCancelar || (() => {});
  const notas = [typeof ejemplosCargados === 'function' && ejemplosCargados().length ? '<p class="mensaje error">Ojo: todavía tienes productos de ejemplo y el bot los va a ofrecer.</p>' : '',
    typeof U !== 'undefined' && U?.cuenta?.estado === 'prueba' && !U.cuenta.desde ? '<p class="sub">Hoy empieza tu prueba gratis: 8 días o 100 mensajes.</p>' : ''].join('');
  dialogoBot(`<h2>Falta un paso: ¿activar el bot para todos tus clientes?</h2><p style="margin:8px 0 12px">Le va a contestar a todo el que te escriba, también a familia y proveedores, menos a los que pusiste en «A quiénes no contesta».</p>${notas}<p class="mensaje error" role="alert" id="errorActivar"></p><div class="botones"><button type="button" data-activar="si">Sí, activar</button><button type="button" class="claro" data-activar="no">Todavía no</button></div>`);
  $('#dlgBot').oncancel = () => cancelarActivar(); // tecla Esc o botón atrás
}
function cancelarActivar() {
  $('#dlgBot').oncancel = null;
  avisar(BOT?.modo_bot === 'prueba' ? 'No se activó. Sigue solo en modo prueba.' : 'No se activó. Todo sigue como estaba.', true);
  noSeActivo();
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-activar]'); if (!b) return;
  const q = b.dataset.activar;
  if (q === 'preguntar') return pedirActivar();
  if (q === 'no') { $('#dlgBot').close(); return cancelarActivar(); }
  b.disabled = true;
  const { data, error } = await cliente.from('agentes').update({ modo_bot: 'todos', apagado_hasta: null }).eq('id', BOT.id).select('*');
  if (error || !data?.length) { console.error(error); b.disabled = false; $('#errorActivar').textContent = 'No se activó. Revisa tu internet e inténtalo otra vez.'; return; }
  $('#dlgBot').oncancel = null; pintarBot(data[0]); alCambiarBot(data[0]);
  dialogoBot('<h2>✅ Listo, tu bot ya les contesta a todos</h2><p style="margin:8px 0 12px">Desde ahora responde los mensajes nuevos de tus clientes.</p><div class="botones"><button type="button" data-bot="cerrar">Entendido</button></div>');
  if (typeof cargarUso === 'function') cargarUso();
});

// «No contestarle nunca»: familia, empleados, proveedores.
const telLimpio = (t) => { const n = String(t ?? '').replace(/\D/g, ''); return /^3\d{9}$/.test(n) ? '57' + n : n; };
let ignorarA = null, alIgnorar = async () => {};
function pedirIgnorar(telefono, nombre) {
  ignorarA = { telefono, nombre: nombre || null };
  dialogoBot(`<h2>¿No contestarle nunca a ${escapar(nombre || telBonito(telefono))}?</h2><p style="margin:8px 0 12px">El bot no le responde ni le escribe. Su chat deja de salir en este panel y sus mensajes nuevos quedan solo en tu WhatsApp.</p><p class="sub">Puedes devolverlo cuando quieras en <b>A quiénes no contesta</b>.</p><p class="mensaje error" role="alert"></p><div class="botones"><button type="button" data-siignorar>Sí, no contestarle</button><button type="button" class="claro" data-bot="cerrar">Cancelar</button></div>`);
}
const guardarIgnorados = (xs) => cliente.from('ignorados').upsert(xs.map((x) => ({ agente_id: BOT.id, telefono: x.telefono, nombre: x.nombre ? String(x.nombre).slice(0, 80) : null })), { onConflict: 'agente_id,telefono', ignoreDuplicates: true });
const quitarIgnorado = (telefono) => cliente.from('ignorados').delete().eq('agente_id', BOT.id).eq('telefono', telefono).select('telefono');
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ignorar],[data-siignorar]'); if (!b) return;
  if (b.dataset.ignorar) return pedirIgnorar(b.dataset.ignorar, b.dataset.nombre);
  b.disabled = true;
  const { error } = await guardarIgnorados([ignorarA]);
  if (error) { console.error(error); b.disabled = false; $('#dlgBot .error').textContent = 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.'; return; }
  $('#dlgBot').close(); avisar('Listo. El bot no le vuelve a contestar.'); await alIgnorar(ignorarA.telefono);
});
async function abrirApagar() {
  // «Hasta mañana» usa la hora en que abre el negocio ese día.
  const man = dia(Date.now() + 864e5); let abre = '07:00';
  try { const { data } = await cliente.from('horarios').select('*').eq('agente_id', BOT.id).limit(1); abre = data?.[0]?.semana?.[new Date(man + 'T12:00:00Z').getUTCDay()]?.[0] || abre; } catch (e) { console.error(e); }
  const una = new Date(Date.now() + 36e5).toISOString(), manana = new Date(`${man}T${abre}:00-05:00`).toISOString();
  const op = (v, t, s, si) => `<label class="opcion"><input type="radio" name="rato" value="${v}"${si ? ' checked' : ''}><span><b>${t}</b><span class="sub">${s}</span></span></label>`;
  dialogoBot(`<form id="formApagar"><h2>¿Apagar el bot?</h2><p style="margin:8px 0 12px">No le va a contestar a nadie. Los mensajes siguen llegando a Chats para que respondas tú.</p>
    ${op('', 'Hasta que yo lo prenda', 'Queda apagado hasta que toques Prender.', true)}${op(una, 'Por 1 hora', `Vuelve a las ${horaDe(una)}`)}${op(manana, 'Hasta mañana', `Vuelve a las ${horaDe(manana)}`)}
    <p class="mensaje error" role="alert"></p><div class="botones"><button type="submit" class="no">Sí, apagar</button><button type="button" class="claro" data-bot="cerrar">Cancelar</button></div></form>`);
}
function abrirPrender() {
  dialogoBot(`<form id="formPrender"><h2>¿Prender el bot?</h2><p style="margin:8px 0 12px">Le va a responder ${aQuien(BOT.modo_antes)}. Contesta solo los mensajes nuevos; los que llegaron mientras estaba apagado los respondes tú.</p>
    <p class="mensaje error" role="alert"></p><div class="botones"><button type="submit">Sí, prender</button><button type="button" class="claro" data-bot="cerrar">Cancelar</button></div></form>`);
}
document.addEventListener('click', (e) => {
  const q = e.target.closest('[data-bot]')?.dataset.bot; if (!q) return;
  if (q === 'apagar') abrirApagar(); else if (q === 'prender') abrirPrender(); else $('#dlgBot').close();
});
document.addEventListener('submit', async (e) => {
  const f = e.target; if (!['formApagar', 'formPrender'].includes(f.id)) return;
  e.preventDefault();
  const apagar = f.id === 'formApagar', b = f.querySelector('[type=submit]'); b.disabled = true;
  const { data, error } = await cliente.from('agentes').update(apagar ? { modo_bot: 'apagado', apagado_hasta: f.rato.value || null } : { modo_bot: BOT.modo_antes || 'prueba' }).eq('id', BOT.id).select('*');
  if (error || !data?.length) { console.error(error); b.disabled = false; f.querySelector('.error').textContent = `No se pudo ${apagar ? 'apagar' : 'prender'}. Revisa tu internet e inténtalo otra vez.`; return; }
  $('#dlgBot').close(); pintarBot(data[0]); alCambiarBot(data[0]);
  avisar(apagar ? 'Bot apagado. No le contesta a nadie.' : 'Bot encendido.');
});
// Instalar el panel como aplicación. Chrome muestra su aviso cuando quiere; este botón está siempre.
const UA = navigator.userAgent, esIphone = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), esAndroid = /Android/.test(UA);
const abiertaComoApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// La marca queda en este navegador: así el botón no vuelve a salir después de instalar. Si la quitan, Chrome avisa y vuelve.
const marcaInstalada = (si) => { try { if (si) localStorage.setItem('instalada', '1'); else { localStorage.removeItem('instalada'); localStorage.removeItem('al_prender'); } } catch (_) { /* sin guardado local */ } };
const quedoInstalada = () => { avisoInstalar = null; yaInstalada = true; marcaInstalada(true); pintarInstalar(); $('#dlgInstalar')?.close(); };
const convieneEdge = /Windows NT/.test(UA) && !/Edg\//.test(UA);
let avisoInstalar = null, yaInstalada = abiertaComoApp();
if (yaInstalada) marcaInstalada(true); else try { yaInstalada = localStorage.getItem('instalada') === '1'; } catch (_) { /* sin guardado local */ }
function pintarInstalar() {
  document.querySelectorAll('[data-instalar=""]').forEach((b) => { b.hidden = yaInstalada; b.textContent = esAndroid || esIphone ? 'Instalar en mi celular' : 'Instalar en este computador'; });
  // Al que ya la tiene con Chrome se le ofrece pasarse, hasta que diga que no.
  let no = false; try { no = localStorage.getItem('sin_edge') === '1'; } catch (_) { /* sin guardado local */ }
  document.querySelectorAll('[data-instalar=edge]').forEach((b) => { b.hidden = !yaInstalada || !convieneEdge || no; });
  pintarAlPrender();
}
// Abrir sola al prender el computador. Ninguna página puede activarlo ni abrir chrome://apps: aquí se copia la dirección y se explica.
function pintarAlPrender() {
  let listo = false; try { listo = localStorage.getItem('al_prender') === '1'; } catch (_) { /* sin guardado local */ }
  const sirve = !esAndroid && !esIphone && /Chrome\//.test(navigator.userAgent) && !/CrOS|OPR\//.test(navigator.userAgent);
  document.querySelectorAll('[data-alprender=ver]').forEach((b) => { b.hidden = !yaInstalada || !sirve || listo; });
}
function explicarAlPrender() {
  const edge = /Edg\//.test(navigator.userAgent), dir = edge ? 'edge://apps' : 'chrome://apps', nav = edge ? 'Edge' : 'Chrome';
  let d = $('#dlgAlPrender');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgAlPrender'; document.body.append(d); }
  const casilla = '<i class="chulo">✓</i>';
  d.innerHTML = `<h2>Inicio automático</h2><p>Haz que el Asistente se abra solo cada vez que prendas este computador. Así no tienes que acordarte de abrirlo: queda listo para avisarte cuando un cliente te necesite.</p><p><b>Se activa una sola vez, con estos 3 pasos:</b></p>
    <ol><li>Copia esta dirección:<div class="copiar-dir"><code>${dir}</code><button type="button" data-alprender="copiar" data-dir="${dir}">Copiar</button></div></li>
    <li>Abre <b>${nav}</b>, haz clic en la barra de arriba, donde se escriben las páginas, pega con <b>Ctrl + V</b> y dale <b>Enter</b>.</li>
    ${edge ? `<li>Busca <b>Asistente WA PagoVox</b>, toca los <b>tres puntos</b> y marca <b>Iniciar automáticamente</b>, así:</li></ol>
    <div class="dibujo-apps" role="img" aria-label="Dibujo: menú de los tres puntos con la opción Iniciar automáticamente en el inicio de sesión del dispositivo marcada"><div class="dib-menu dib-edge"><span>Crear acceso directo en el escritorio</span><span class="esta"><b>✓</b> Iniciar automáticamente en el inicio de sesión del dispositivo</span><hr><span>🗑 Desinstalar</span></div><b class="dib-flecha">👈 Marca esta</b></div>
    <p class="sub">Edge lo llama así, pero solo quiere decir que se abre al prender el computador. <b>Si ya tiene el ✓, no la toques:</b> otro clic la apaga.</p>`
    : `<li>Haz <b>clic derecho</b> sobre <b>Asistente WA</b> y marca <b>Ejecutar al inicio</b>, así:</li></ol>
    <div class="dibujo-apps" role="img" aria-label="Dibujo: menú de Asistente WA con la opción Ejecutar al inicio marcada"><div class="dib-app"><img src="logo-192.png" alt=""><span>Asistente WA</span></div>
      <div class="dib-menu"><span>Abrir en una ventana ${casilla}</span><span class="esta">Ejecutar al inicio ${casilla}</span><span>Crear acceso directo</span><hr><span>Desinstalar</span></div><b class="dib-flecha">👈 Marca esta</b></div>`}
    <div class="botones"><button type="button" class="claro" data-alprender="listo">Ya lo activé</button><button type="button" class="texto" data-alprender="cerrar">Cerrar</button></div>`;
  d.showModal();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-alprender]'); if (!b) return;
  const q = b.dataset.alprender;
  if (q === 'ver') explicarAlPrender();
  if (q === 'cerrar') $('#dlgAlPrender').close();
  if (q === 'copiar') navigator.clipboard.writeText(b.dataset.dir).then(() => { b.textContent = 'Copiado ✓'; }, () => { b.textContent = 'Escríbela a mano'; });
  if (q === 'listo') { try { localStorage.setItem('al_prender', '1'); } catch (_) { /* sin guardado local */ } $('#dlgAlPrender').close(); pintarAlPrender(); avisar('Listo. Se abre sola la próxima vez que prendas el computador.'); }
});
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); avisoInstalar = e; yaInstalada = false; marcaInstalada(false); pintarInstalar(); });
addEventListener('appinstalled', () => { quedoInstalada(); avisar('Instalada. Búscala entre tus aplicaciones.'); setTimeout(explicarQuitar, 1500); });
navigator.getInstalledRelatedApps?.().then((l) => { if (l.length && !avisoInstalar) quedoInstalada(); }).catch(() => {});
function explicarInstalar() {
  let d = $('#dlgInstalar');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgInstalar'; document.body.append(d); }
  const enlace = location.origin + '/registro.html';
  const enChrome = `intent://${location.host}/registro.html#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(enlace)};end`;
  const movil = esIphone || esAndroid, edge = /Edg\//.test(UA), chromium = !!navigator.userAgentData?.brands?.some((x) => x.brand === 'Chromium') || /Chrome\//.test(UA);
  const enPc = !chromium ? '<p>Este navegador no deja instalar aplicaciones. Copia el enlace y ábrelo en <b>Chrome</b> o en <b>Edge</b>.</p>'
    : `<ol><li>Toca los <b>tres puntos</b> de arriba a la derecha del navegador.</li><li>Entra a ${edge ? '<b>Aplicaciones</b>. Si no la ves, está en <b>Más herramientas</b>' : '<b>Transmitir, guardar y compartir</b>'}.</li><li>Toca <b>${edge ? 'Instalar este sitio como una aplicación' : 'Instalar página como app'}</b>.</li></ol><p class="sub">Si dice «Abrir en Asistente WA», ya la tienes: búscala en el menú de Inicio. Si no sale nada de esto, revisa que no sea una ventana de incógnito.</p>${edge && /Windows NT/.test(UA) ? '<p>Al terminar, Windows te pregunta esto. Toca <b>Sí</b>:</p>' + dibujoAnclar : ''}`;
  d.innerHTML = `<h2>${movil ? 'Instalar en mi celular' : 'Instalar en este computador'}</h2>${!movil ? enPc : esIphone
    ? '<p>En iPhone se hace desde Safari:</p><ol><li>Abre esta página en <b>Safari</b>. Si la abriste desde otra aplicación, copia el enlace y pégalo allá.</li><li>Toca el botón <b>Compartir</b>, el cuadro con la flecha hacia arriba.</li><li>Toca <b>Agregar a inicio</b>.</li></ol>'
    : `<p>Esta ventana no deja instalar directamente. Hazlo así:</p><ol><li>Toca <b>Abrir en Chrome</b>. Si ya estás en Chrome, sigue al paso 2.</li><li>Toca los <b>tres puntos</b> de arriba a la derecha.</li><li>Toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.</li></ol><p class="sub">Si dice «Abrir Asistente WA», ya la tienes instalada.</p>`}
    <div class="botones">${esAndroid ? `<a class="boton" href="${escapar(enChrome)}">Abrir en Chrome</a>` : ''}<button type="button" class="${esAndroid || (!movil && chromium) ? 'claro' : ''}" data-copiarenlace="${escapar(enlace)}">Copiar enlace</button><button type="button" class="claro" data-yainstalada>Ya la instalé</button><button type="button" class="texto" data-cerrarinstalar>Cerrar</button></div>`;
  if (!d.open) d.showModal();
}
// En Windows solo las aplicaciones instaladas con Edge salen en la ventana «Compartir» (comprobado el 30 dic 2026).
function recomendarEdge() {
  let d = $('#dlgInstalar');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgInstalar'; document.body.append(d); }
  d.innerHTML = `<h2>${yaInstalada ? 'Pasa tu Asistente a Microsoft Edge' : 'Te recomendamos instalarla con Microsoft Edge'}</h2><p>Así, cuando compartas una factura o una foto desde otro programa, el Asistente aparece en la lista y la envías directo al chat de tu cliente. Edge ya viene en tu computador.</p>
    <ol><li>Toca <b>Abrir en Edge</b>. Si el navegador te pide permiso, acepta.</li><li>${typeof EMP !== 'undefined' && EMP ? 'Entra con un código nuevo. Pídeselo al dueño' : 'Inicia sesión otra vez'}.</li><li>Toca <b>Instalar en este computador</b>.</li><li>Al terminar, marca <b>Iniciar automáticamente</b> y toca <b>Permitir</b>. Así se abre sola cada vez que prendas el computador. Si pregunta por <b>anclar a la barra de tareas</b>, toca <b>Sí</b>.</li>${yaInstalada ? '<li>Al final te mostramos cómo quitar la que ya tienes, para que el timbre no suene doble.</li>' : ''}</ol>
    <p class="sub">${yaInstalada ? 'Tus chats, productos y pedidos son los mismos: no se pierde nada.' : 'Si sigues aquí también se instala y todo lo demás funciona igual, pero no aparece al compartir.'}</p>
    <div class="botones"><a class="boton" href="microsoft-edge:${escapar(location.origin)}/registro.html${yaInstalada ? '?quitar=1' : ''}">Abrir en Edge</a>${yaInstalada ? '<button type="button" class="claro" data-sinedge>Seguir con esta</button>' : '<button type="button" class="claro" data-instalar="aqui">Seguir aquí</button>'}<button type="button" class="texto" data-cerrarinstalar>Cerrar</button></div>`;
  if (!d.open) d.showModal();
}
// Un navegador no puede ver ni quitar lo que instaló otro. El que viene de Chrome trae una marca y aquí se le explica.
try { if (new URLSearchParams(location.search).get('quitar') === '1') { localStorage.setItem('quitar_otra', '1'); history.replaceState(null, '', location.pathname + location.hash); } } catch (_) { /* sin guardado local */ }
// Lo que pregunta Edge al instalar, dibujado antes: el aviso de Windows desaparece rápido.
const dibujoAnclar = `<div class="dibujo-apps dib-anclar" role="img" aria-label="Dibujo: aviso de Windows que pregunta si deseas anclar Asistente WA PagoVox a la barra de tareas, con el botón Sí resaltado"><div class="dib-aviso"><div class="dib-que"><img src="logo-192.png" alt=""><span><b>¿Deseas anclar Asistente WA PagoVox a la barra de tareas?</b></span></div><div class="dib-si"><span class="esta">Sí</span><span>No, gracias</span></div></div><b class="dib-flecha">👆 Toca Sí</b></div>`;
const dibujoPermitir = `<div class="dibujo-apps dib-permitir" role="img" aria-label="Dibujo: ventana de Edge Permitir que esta aplicación, con la casilla Iniciar automáticamente marcada y el botón Permitir"><div class="dib-menu dib-edge"><span class="dib-titulo">Permitir que esta aplicación</span><span><i>✓</i> Anclarse a la barra de tareas</span><span><i>✓</i> Anclarse al Inicio</span><span><i class="vacia"></i> Crear acceso directo en el escritorio</span><span class="esta"><i>✓</i> Iniciar automáticamente en el inicio de sesión del dispositivo</span><span class="dib-botones"><b>Permitir</b> No permitir</span></div><b class="dib-flecha">👈 Marca esta</b></div>`;
function explicarEdge() {
  let d = $('#dlgInstalar');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgInstalar'; document.body.append(d); }
  d.innerHTML = `<h2>Instala tu Asistente</h2><p>Edge y Windows te van a preguntar unas cosas. Contéstalas así:</p>
    <ol><li>Toca <b>Instalar</b>.</li><li>Marca <b>Iniciar automáticamente</b> y toca <b>Permitir</b>. Así se abre solo al prender el computador:${dibujoPermitir}</li><li>Abajo a la derecha sale este aviso. Toca <b>Sí</b>:${dibujoAnclar}</li></ol>
    <p>Así te queda en la barra de abajo, siempre a la mano.</p>
    <div class="botones"><button type="button" data-instalar="aqui">Instalar ahora</button><button type="button" class="texto" data-cerrarinstalar>Cerrar</button></div>`;
  if (!d.open) d.showModal();
}
function explicarQuitar() {
  try { if (localStorage.getItem('quitar_otra') !== '1') return; } catch (_) { return; }
  if (convieneEdge || document.querySelector('dialog[open]')) return;
  let d = $('#dlgQuitar');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgQuitar'; document.body.append(d); }
  d.innerHTML = `<h2>Ya está en Edge. Ahora quita la de Chrome</h2><p>Así no tienes dos y el timbre no suena doble. No se pierde nada.</p>
    <ol><li>Copia esta dirección:<div class="copiar-dir"><code>chrome://apps</code><button type="button" data-alprender="copiar" data-dir="chrome://apps">Copiar</button></div></li><li>Abre <b>Chrome</b>, pégala en la barra de arriba con <b>Ctrl + V</b> y dale <b>Enter</b>.</li><li>Haz <b>clic derecho</b> sobre <b>Asistente WA</b> y toca <b>Desinstalar</b>.</li><li>Si aquí te sale «Activa el timbre» en Inicio, tócalo.</li></ol>
    <div class="botones"><button type="button" class="claro" data-quitada>Ya la quité</button><button type="button" class="texto" data-quitardespues>Después</button></div>`;
  d.showModal();
}
if (abiertaComoApp()) addEventListener('load', () => setTimeout(explicarQuitar, 2500));
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sinedge],[data-quitada],[data-quitardespues]'); if (!b) return;
  try { if ('sinedge' in b.dataset) localStorage.setItem('sin_edge', '1'); if ('quitada' in b.dataset) localStorage.removeItem('quitar_otra'); } catch (_) { /* sin guardado local */ }
  b.closest('dialog').close(); pintarInstalar();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-instalar],[data-copiarenlace],[data-cerrarinstalar],[data-yainstalada]'); if (!b) return;
  if ('cerrarinstalar' in b.dataset) return $('#dlgInstalar').close();
  if ('yainstalada' in b.dataset) return quedoInstalada();
  if (b.dataset.copiarenlace) { try { await navigator.clipboard.writeText(b.dataset.copiarenlace); b.textContent = 'Enlace copiado'; } catch (_) { b.textContent = b.dataset.copiarenlace; } return; }
  if (convieneEdge && b.dataset.instalar !== 'aqui') return recomendarEdge();
  if (!avisoInstalar) return explicarInstalar();
  if (/Windows NT/.test(UA) && !convieneEdge && b.dataset.instalar !== 'aqui') return explicarEdge();
  $('#dlgInstalar')?.close();
  const a = avisoInstalar; avisoInstalar = null; // solo se puede usar una vez
  await a.prompt(); await a.userChoice; pintarInstalar();
});
pintarInstalar();
// Cuando se publica algo nuevo, el panel se recarga solo, sin quitarle a nadie lo que está escribiendo u oyendo.
if ('serviceWorker' in navigator) {
  const tocados = new Set();
  document.addEventListener('input', (e) => tocados.add(e.target), true);
  const ocupado = () => [...tocados].some((c) => c.isConnected && (c.type === 'checkbox' || c.type === 'radio' ? c.checked !== c.defaultChecked : c.value !== ''))
    || (typeof SON !== 'undefined' && !SON.paused) || (typeof VOZ !== 'undefined' && !!VOZ.estado) || (typeof SAL !== 'undefined' && pendientes()) || !!document.querySelector('dialog[open]');
  let yaHabia = !!navigator.serviceWorker.controller, pendiente = false;
  const recargar = () => {
    if (!pendiente || ocupado()) return;
    pendiente = false;
    if (typeof E !== 'undefined' && E.sec === 'chats' && E.chat) history.replaceState(null, '', '#chat-' + E.chat); // vuelve al mismo chat
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (yaHabia) pendiente = true; yaHabia = true; recargar(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const buscar = () => { reg?.update().catch(() => {}); recargar(); };
    setInterval(buscar, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) buscar(); });
    addEventListener('hashchange', () => setTimeout(buscar)); // también al pasar de una pantalla a otra
  }).catch(() => {});
}
