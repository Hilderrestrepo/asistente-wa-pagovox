// Conexión del WhatsApp del negocio y a quién le responde el bot.
const META_APP = '1486603156985445', META_CONFIG = '1527298999283207';
let conexion = null, conexionLista = false, sdkListo = false, esperaMeta = null, regreso = REGRESO_META;
// En el celular la ventana aparte de Facebook no siempre devuelve el permiso: se abre en la misma pantalla y vuelve sola.
const VOLVER_A = location.origin + '/configuracion.html', PENDIENTE = 'conectar_wa';
const enPantalla = esAndroid || esIphone || abiertaComoApp(), listoMeta = () => (sdkListo || enPantalla) && (U || usoMal);
const EXTRAS_META = { setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' };

window.fbAsyncInit = () => { FB.init({ appId: META_APP, autoLogAppEvents: true, xfbml: false, version: 'v25.0' }); sdkListo = true; pintarConexion(); };
function cargarSdk() {
  if (document.getElementById('sdk-meta')) return;
  const s = document.createElement('script');
  s.id = 'sdk-meta'; s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://connect.facebook.net/es_LA/sdk.js';
  s.onerror = () => { s.remove(); mostrar('mensajeConexion', 'No se pudo cargar la ventana de Facebook. Desactiva el bloqueador de anuncios y recarga la página.', 'error'); };
  document.body.append(s);
}

// Un número por renglón o separados por coma. Los de Colombia pueden ir sin el 57.
const leerNumeros = (t) => {
  const xs = String(t).split(/[\n,;]+/).map((x) => x.replace(/\D/g, '')).filter(Boolean).map((n) => /^3\d{9}$/.test(n) ? '57' + n : n);
  return { buenos: [...new Set(xs)].filter((n) => /^\d{8,15}$/.test(n)), malos: xs.filter((n) => !/^\d{8,15}$/.test(n)) };
};
const campoNumeros = (id, conectado) => `<label for="${id}">Número de un familiar o amigo para hacer la prueba</label><textarea id="${id}" style="min-height:74px" placeholder="300 123 4567 (no el tuyo)">${escapar((agente.numeros_prueba || []).map(telBonito).join('\n'))}</textarea><p class="sub">${conectado ? '<b>No pongas tu propio número del bot.</b> Mientras esté en prueba, el bot solo les contesta a los números de este cuadro.' : '<b>No pongas el número que vas a conectar.</b> Escribe el de otra persona: al comienzo el bot solo le contestará a ella. Prueben juntos y, cuando te guste cómo responde, lo activas para todos tus clientes.'} Si son varios, escribe uno por renglón.</p>`;

async function cargarConexion() {
  if (regreso) return terminarRegreso();
  const { data, error } = await cliente.from('conexiones_whatsapp').select('numero,nombre,estado,motivo,conectado_en,desconectado_en').eq('agente_id', agente.id).limit(1);
  if (error) { console.error(error); document.getElementById('conexion').innerHTML = '<p class="error">No se pudo revisar la conexión. Recarga la página.</p>'; return; }
  conexion = data[0] || null; conexionLista = true;
  pintarConexion(true);
}

// Antes de conectar debe tener listo lo que el bot necesita para contestar bien.
const porPreparar = () => { const p = U?.cuenta?.preparacion; return !conexion && p && !p.listo ? p : null; };
function listaPreparar(p) {
  const xs = [
    ['Carga lo que vendes', !p.productos ? 'Agrega al menos un producto tuyo.' : p.ejemplos ? `Borra ${p.ejemplos === 1 ? 'el producto' : `los ${p.ejemplos}`} de ejemplo para que el bot no ${p.ejemplos === 1 ? 'lo' : 'los'} ofrezca.` : p.productos < 5 ? `Tienes solo ${p.productos}. El bot no podrá responder por lo demás.` : `Tienes ${enMiles(p.productos)}.`, '#productos', p.productos > 0 && !p.ejemplos],
    ['Completa pagos, envíos y ubicación', p.datos.length ? `Falta: ${p.datos.map(escapar).join(', ')}.` : 'Ya están completos.', '#memorias', !p.datos.length],
    ['Guarda tu horario', p.horario ? 'Ya está guardado.' : 'Revisa el de ejemplo y toca Guardar.', '#horario', p.horario],
    ['Prueba el bot', p.probo ? 'Ya lo probaste.' : 'Escríbele como si fueras un cliente.', 'panel.html#probar', p.probo],
  ], sigue = xs.findIndex((x) => !x[3]);
  return `<h2>Primero prepara tu asistente</h2><p class="sub" style="margin-top:6px">Tu prueba de 8 días todavía no ha empezado. Carga lo que vendes para que el bot les conteste bien a tus clientes. Cuando termines, aquí sale el botón para conectar tu WhatsApp.</p>
    <div class="pasos-inicio"><ol>${xs.map(([t, d, h, ok], i) => `<li class="${ok ? 'listo' : i === sigue ? 'sigue' : ''}"><a href="${h}"><span><b>${t}</b><small>${d}</small></span><em>${ok ? 'Listo' : 'Hacerlo'}</em></a></li>`).join('')}</ol></div>`;
}
let claveCuenta = '';
function revisarPreparacion() {
  const c = JSON.stringify([!!U || usoMal, U?.cuenta?.preparacion]); if (!conexionLista || c === claveCuenta) return;
  claveCuenta = c; pintarConexion(!!porPreparar() || !document.getElementById('conectarWA'));
}
// Video de cómo conectar: abierto para quien no ha conectado; cerrado, pero a la mano, para los demás.
function mostrarVideo() {
  const v = document.getElementById('videoConectar'); if (!v || !v.hidden) return;
  v.hidden = false; v.open = conexion?.estado !== 'activa' && !porPreparar();
  v.addEventListener('toggle', () => { if (!v.open) v.querySelector('video').pause(); });
  window.addEventListener('hashchange', () => v.querySelector('video').pause());
}
function pintarConexion(todo) {
  mostrarVideo();
  const c = document.getElementById('conexion'), b = document.getElementById('conectarWA');
  if (b && !todo) { b.disabled = !listoMeta(); b.textContent = listoMeta() ? 'Conectar mi WhatsApp' : 'Cargando…'; return; }
  if (conexion?.estado === 'activa') {
    const m = agente.modo_bot || 'todos';
    const op = (v, t, d) => `<label class="opcion"><input type="radio" name="modo" value="${v}"${m === v ? ' checked' : ''}><span><b>${t}</b><span class="sub">${d}</span></span></label>`;
    c.innerHTML = `<p class="estado-wa"><span class="fuerte verde">Conectado</span> <b>${escapar(telBonito(conexion.numero))}</b>${conexion.nombre ? ', ' + escapar(conexion.nombre) : ''}</p><p class="sub">Desde ${cuando(conexion.conectado_en)}</p>
      <form id="formModo"><fieldset><legend>¿A quién le responde el bot?</legend>
      ${op('prueba', 'Solo a los números de prueba', 'Los demás chats siguen solo en tu celular y no aparecen aquí.')}${op('todos', 'A todos los clientes', 'A cualquiera que te escriba, menos a los de tu lista <a href="#ignorados">A quiénes no contesta</a>.')}${op('apagado', 'A nadie', 'Los chats llegan al panel, pero respondes tú.')}</fieldset>
      <div id="zonaPrueba"${m === 'prueba' ? '' : ' hidden'}>${campoNumeros('numerosPrueba', true)}</div>
      <button type="submit">Guardar</button> <button type="button" class="texto rojo" id="desconectarWA">Desconectar</button></form><div id="mensajeConexion" class="mensaje" role="status"></div>`;
    return;
  }
  const falta = porPreparar(); if (falta) { c.innerHTML = listaPreparar(falta); return; }
  const caida = conexion?.estado === 'desconectada';
  c.innerHTML = `${caida ? `<p class="fuerte rojo">El ${escapar(telBonito(conexion.numero))} se desconectó ${cuando(conexion.desconectado_en)} y el bot no lo está atendiendo.</p>` : agente.phone_number_id ? '<p class="sub">Hoy usas el número de prueba de Meta. Al conectar el tuyo, el bot deja de responder en el de prueba.</p>' : ''}
    <p style="margin-top:10px"><b>Antes de empezar</b></p>
    <ul><li>El número debe estar en la app <b>WhatsApp Business</b>, actualizada, y con el celular a la mano.</li><li>Si ese número ya está conectado a otro bot o programa de mensajes, <b>allá deja de funcionar</b>. Primero desconéctalo en el celular: Ajustes, Cuenta, Plataforma de negocios.</li><li>WhatsApp Web se cierra y hay que volver a vincularlo. Las listas de difusión dejan de funcionar.</li><li>Creamos en tu cuenta una plantilla llamada <b>tarjeta_lista</b>. Sirve para comprobar tu tarjeta si después quieres más de 1.000 mensajes al mes. No se envía sola ni cuesta nada tenerla.</li></ul>
    ${campoNumeros('numerosPrueba')}
    <button type="button" id="conectarWA"${listoMeta() ? '' : ' disabled'}>${listoMeta() ? 'Conectar mi WhatsApp' : 'Cargando…'}</button><div id="mensajeConexion" class="mensaje" role="status"></div>`;
  if (!enPantalla) cargarSdk();
}

// La ventana de Meta avisa por aquí qué número se conectó.
window.addEventListener('message', (e) => {
  let host = ''; try { host = new URL(e.origin).hostname; } catch (_) { return; }
  if (host !== 'facebook.com' && !host.endsWith('.facebook.com')) return;
  let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (_) { return; }
  if (d?.type !== 'WA_EMBEDDED_SIGNUP' || !esperaMeta) return;
  if (String(d.event).startsWith('FINISH')) esperaMeta.datos = d.data || {};
  else esperaMeta.fallo = d.data?.error_message || '';
});

async function pedirServidor(cuerpo) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/conectar', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('servidor'), { amable: j.error });
  return j;
}
// Plantilla con la que después se comprueba la tarjeta. Se pide apenas conecta, porque Meta puede tardar en aprobarla.
async function prepararTarjeta() {
  try {
    const { data } = await cliente.auth.getSession();
    await fetch(SUPABASE_URL + '/functions/v1/plantillas', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify({ accion: 'tarjeta', preparar: true }) });
  } catch (e) { console.error(e); } // no afecta la conexión
}
async function refrescarAgente() {
  const { data } = await cliente.from('agentes').select('*').eq('id', agente.id).limit(1);
  if (data?.[0]) { agente = data[0]; pintarBot(agente); }
  await cargarConexion();
}

function conectarWhatsApp() {
  const n = leerNumeros(document.getElementById('numerosPrueba').value);
  if (n.malos.length) return mostrar('mensajeConexion', `Revisa este número: ${n.malos[0]}.`, 'error');
  if (!n.buenos.length) return mostrar('mensajeConexion', 'Escribe al menos un número para probar el bot.', 'error');
  if (enPantalla) return irAMeta(n.buenos);
  esperaMeta = { datos: null, fallo: null };
  mostrar('mensajeConexion', 'Sigue los pasos en la ventana de Facebook.', 'ok');
  // El permiso vence en 30 segundos: se manda al servidor de una vez.
  FB.login((r) => { terminarConexion(r?.authResponse?.code, n.buenos); }, {
    config_id: META_CONFIG, response_type: 'code', override_default_response_type: true,
    extras: EXTRAS_META,
  });
}
function irAMeta(numeros) {
  const estado = crypto.randomUUID();
  try { localStorage.setItem(PENDIENTE, JSON.stringify({ estado, numeros, agente: agente.id, hasta: Date.now() + 36e5 })); }
  catch (_) { return mostrar('mensajeConexion', 'Tu navegador no deja guardar datos. Abre esta página en Chrome, sin modo incógnito.', 'error'); }
  document.getElementById('conectarWA').disabled = true;
  mostrar('mensajeConexion', 'Abriendo Facebook… Al terminar vuelves solo a esta página.', 'ok');
  location.href = 'https://www.facebook.com/v25.0/dialog/oauth?' + new URLSearchParams({ client_id: META_APP, config_id: META_CONFIG, response_type: 'code', override_default_response_type: 'true', redirect_uri: VOLVER_A, state: estado, extras: JSON.stringify(EXTRAS_META) });
}
// El permiso vence en 30 segundos: es lo primero que se hace al volver.
async function terminarRegreso() {
  const q = regreso; regreso = null;
  let p = null; try { p = JSON.parse(localStorage.getItem(PENDIENTE)); localStorage.removeItem(PENDIENTE); } catch (_) { /* sin datos guardados */ }
  const fin = async (t, clase) => { await refrescarAgente(); mostrar('mensajeConexion', t, clase); };
  if (!q.get('code')) return fin('No se conectó. Saliste de Facebook antes de terminar.', 'error');
  if (!p || p.estado !== q.get('state') || p.agente !== agente.id || p.hasta < Date.now()) return fin('No pudimos comprobar esta conexión. Tócala otra vez y termina los pasos sin cambiar de cuenta.', 'error');
  document.getElementById('conexion').innerHTML = '<p><b>Conectando tu WhatsApp…</b></p><p class="sub">No cierres esta página. Son unos segundos.</p>';
  try {
    const j = await pedirServidor({ accion: 'conectar', code: q.get('code'), regreso: true, numeros_prueba: p.numeros });
    prepararTarjeta();
    await fin(`Listo, ${j.numero || 'tu número'} quedó conectado. Escríbele desde un número de prueba.`, 'ok');
  } catch (e) { console.error(e); await fin(e.amable || 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.', 'error'); }
}
async function terminarConexion(code, numeros) {
  if (!code) { const f = esperaMeta?.fallo; esperaMeta = null; return mostrar('mensajeConexion', 'No se conectó' + (f ? ': ' + f : '. Cerraste la ventana antes de terminar.'), 'error'); }
  document.getElementById('conectarWA').disabled = true;
  mostrar('mensajeConexion', 'Conectando… no cierres esta página.', 'ok');
  for (let i = 0; i < 20 && !esperaMeta.datos; i++) await new Promise((ok) => setTimeout(ok, 200));
  try {
    const j = await pedirServidor({ accion: 'conectar', code, waba_id: esperaMeta.datos?.waba_id, phone_number_id: esperaMeta.datos?.phone_number_id, numeros_prueba: numeros });
    prepararTarjeta(); await refrescarAgente();
    mostrar('mensajeConexion', `Listo, ${j.numero || 'tu número'} quedó conectado. Escríbele desde un número de prueba.`, 'ok');
  } catch (e) {
    console.error(e); pintarConexion(true);
    mostrar('mensajeConexion', e.amable || 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.', 'error');
  }
  esperaMeta = null;
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'conectarWA') porPreparar() ? pintarConexion(true) : conectarWhatsApp(); // sin esperas: el navegador bloquea la ventana si no sale del toque
  if (b.id === 'desconectarWA') {
    if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = 'Sí, desconectar'; return mostrar('mensajeConexion', 'El bot deja de atender este número. Tus chats en el celular no se borran.', 'error'); }
    b.disabled = true;
    try { await pedirServidor({ accion: 'desconectar' }); await refrescarAgente(); mostrar('mensajeConexion', 'Desconectado. Termina en tu celular: WhatsApp Business, Ajustes, Cuenta, Plataforma de negocios, Desconectar.', 'ok'); }
    catch (e) { console.error(e); b.disabled = false; mostrar('mensajeConexion', e.amable || 'No se pudo desconectar. Inténtalo otra vez.', 'error'); }
  }
});
document.addEventListener('change', (ev) => { if (ev.target.name === 'modo') document.getElementById('zonaPrueba').hidden = ev.target.value !== 'prueba'; });
document.addEventListener('submit', async (ev) => {
  if (ev.target.id !== 'formModo') return;
  ev.preventDefault();
  const modo = ev.target.modo.value, d = { modo_bot: modo, apagado_hasta: null }, b = ev.target.querySelector('[type=submit]');
  if (modo === 'prueba') {
    const n = leerNumeros(document.getElementById('numerosPrueba').value);
    if (n.malos.length) return mostrar('mensajeConexion', `Revisa este número: ${n.malos[0]}.`, 'error');
    if (!n.buenos.length) return mostrar('mensajeConexion', 'Escribe al menos un número de prueba, o escoge «A nadie».', 'error');
    d.numeros_prueba = n.buenos;
  }
  if (modo === 'todos' && agente.modo_bot !== 'todos') return pedirActivar(() => pintarConexion(true)); // no se guarda hasta que confirme en la ventana
  b.disabled = true;
  const { data, error } = await cliente.from('agentes').update(d).eq('id', agente.id).select('*');
  if (error || !data.length) { console.error(error); b.disabled = false; return mostrar('mensajeConexion', 'No se pudo guardar. Inténtalo otra vez.', 'error'); }
  agente = data[0]; pintarConexion(true); pintarBot(agente); mostrar('mensajeConexion', 'Guardado.', 'ok'); cargarUso();
});
