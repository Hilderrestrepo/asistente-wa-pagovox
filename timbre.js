// Timbre: suena cuando un cliente necesita una persona. Con el panel abierto suena aquí; cerrado, llega una notificación.
const T = { cola: [], callados: new Set(), actual: null, ctx: null, reloj: null, estado: 'revisando' };
const guardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) { /* sin guardado local */ } };
const leido = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const puedePush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// ---------- Sonido ----------
function despertarAudio() {
  try { if (!T.ctx) { T.ctx = new (window.AudioContext || window.webkitAudioContext)(); T.ctx.onstatechange = () => { if (T.ctx.state === 'running' && T.reloj) dingDong(); pintarTimbre(); }; } if (T.ctx.state === 'suspended') T.ctx.resume(); } catch (_) { /* sin sonido */ }
}
['pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, despertarAudio, { capture: true }));
function dingDong() {
  if (T.ctx?.state !== 'running') return;
  [[0, 988], [0.32, 784], [0.9, 988], [1.22, 784]].forEach(([en, hz]) => {
    const t = T.ctx.currentTime + en, o = T.ctx.createOscillator(), a = T.ctx.createOscillator(), g = T.ctx.createGain(), g2 = T.ctx.createGain();
    o.frequency.value = hz; a.frequency.value = hz * 2; a.type = 'triangle'; g2.gain.value = 0.35;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.8, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    o.connect(g); a.connect(g2).connect(g); g.connect(T.ctx.destination); o.start(t); a.start(t); o.stop(t + 0.8); a.stop(t + 0.8);
  });
  try { navigator.vibrate?.([250, 120, 250]); } catch (_) { /* no vibra */ }
}
function sonar(si) {
  if (si && !T.reloj) { dingDong(); T.reloj = setInterval(dingDong, 3500); }
  if (!si && T.reloj) { clearInterval(T.reloj); T.reloj = null; }
}

// ---------- Aviso en pantalla ----------
const motivoDe = (m) => String(m).startsWith('error:') ? 'El bot no pudo responderle' : String(m).replace(/^Necesita a una persona: /, '');
async function revisarTimbre() {
  if (!cliente || !T.agente) return;
  const { data, error } = await cliente.from('alertas').select('id,conversacion_id,motivo,creado_en,silencio,conversaciones(clientes(nombre,telefono))').eq('timbre', true).eq('atendida', false).gte('creado_en', new Date(Date.now() - 72 * 36e5).toISOString()).order('creado_en').limit(200);
  if (error) return console.error(error);
  const vistos = new Map(); data.filter((a) => a.silencio || Date.now() - new Date(a.creado_en) < 12 * 36e5).forEach((a) => vistos.set(a.conversacion_id, a)); // el más nuevo de cada chat; lo que llegó sin sonar espera hasta 3 días
  T.cola = [...vistos.values()].filter((a) => !T.callados.has(a.id)).sort((a, b) => a.silencio - b.silencio);
  pintarTimbre();
}
function pintarTimbre() {
  let z = $('#timbre');
  const a = T.cola[0]; T.actual = a || null;
  if (!a) { if (z) z.hidden = true; document.body.classList.remove('con-timbre'); return sonar(false); }
  if (!z) { z = document.createElement('section'); z.id = 'timbre'; z.setAttribute('role', 'alert'); document.body.append(z); }
  const c = a.conversaciones?.clientes || {}, mas = T.cola.length - 1, mudo = leido('timbre_sonido') === 'no' || a.silencio, dormido = !mudo && T.ctx?.state !== 'running';
  const html = `<div><b>${escapar(c.nombre || telBonito(c.telefono) || 'Un cliente')} ${/^Pedido (#|nuevo )/.test(a.motivo) ? 'hizo un pedido' : 'te necesita'}</b><span>${escapar(motivoDe(a.motivo))}</span><small>${cuando(a.creado_en)}${mas ? `, y ${mas === 1 ? 'otro cliente espera' : `otros ${mas} clientes esperan`}` : ''}</small>${dormido ? '<small><b class="toca">Toca la pantalla para que suene</b></small>' : ''}</div><div class="bots"><button type="button" data-timbre="atender">Ya lo atiendo</button><button type="button" class="texto" data-timbre="callar">Silenciar</button></div>`;
  if (z.dataset.html !== html) { z.dataset.html = html; z.innerHTML = html; }
  z.hidden = false; document.body.classList.add('con-timbre');
  sonar(!mudo);
}
document.addEventListener('click', async (e) => {
  const q = e.target.closest('[data-timbre]')?.dataset.timbre; if (!q) return;
  const a = T.actual;
  if (q === 'callar') { T.cola.forEach((x) => T.callados.add(x.id)); T.cola = []; pintarTimbre(); }
  if (q === 'atender' && a) {
    const b = e.target.closest('button'); b.disabled = true; sonar(false);
    const r = await cliente.from('conversaciones').update({ estado: 'humano', pausa_hasta: null }).eq('id', a.conversacion_id).select('id');
    const s = r.error ? r : await cliente.from('alertas').update({ atendida: true }).eq('conversacion_id', a.conversacion_id).eq('atendida', false).select('id');
    if (s.error || !r.data?.length) { console.error(s.error); b.disabled = false; avisar('No se pudo guardar. Revisa tu internet e inténtalo otra vez.', true); return; }
    T.cola = T.cola.filter((x) => x.conversacion_id !== a.conversacion_id); pintarTimbre();
    navigator.serviceWorker?.getRegistration().then((g) => g?.getNotifications({ tag: 'timbre-' + a.conversacion_id })).then((l) => l?.forEach((n) => n.close())).catch(() => {});
    location.href = 'panel.html#chat-' + a.conversacion_id;
    avisar('El chat es tuyo. El bot quedó en pausa.');
  }
  if (q === 'activar') activarTimbre();
  if (q === 'apagar') apagarTimbre(true);
  if (q === 'probar') probarTimbre(e.target.closest('button'));
});

// ---------- Notificaciones ----------
async function pedirTimbre(datos) {
  const { data } = await cliente.auth.getSession();
  if (!data.session) throw Object.assign(new Error('sesión'), { amable: 'Tu sesión se cerró. Vuelve a entrar.' });
  const r = await fetch(SUPABASE_URL + '/functions/v1/timbre', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(datos) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('timbre ' + r.status), { amable: j.error });
  return j;
}
const deTexto = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function suscribir() {
  const reg = await navigator.serviceWorker.ready, { clave } = await pedirTimbre({ accion: 'clave' });
  let s = await reg.pushManager.getSubscription();
  // Si la firma cambió, la suscripción vieja ya no sirve.
  if (s && leido('timbre_clave') !== clave) { await s.unsubscribe(); s = null; }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deTexto(clave) });
  const k = s.toJSON().keys;
  await pedirTimbre({ accion: 'activar', endpoint: s.endpoint, p256dh: k.p256dh, auth: k.auth, solo_horario: leido('timbre_horario') === '1' });
  guardar('timbre_clave', clave); guardar('timbre_dia', dia(Date.now())); guardar('timbre_activo', '1');
}
let ocupadoTimbre = false;
async function activarTimbre() {
  if (ocupadoTimbre) return; ocupadoTimbre = true;
  despertarAudio();
  let error = '';
  try {
    const p = await Notification.requestPermission();
    if (p === 'granted') { await suscribir(); guardar('timbre_sonido', null); avisar('Timbre activado en este aparato.'); }
    else if (p !== 'denied') error = 'Falta el permiso. Toca Activar otra vez y escoge «Permitir».';
  } catch (e) { console.error(e); error = e.amable || 'No se pudo activar. Revisa tu internet e inténtalo otra vez.'; }
  ocupadoTimbre = false;
  await verEstadoTimbre(); if (error) mostrarTimbre(error, 'error');
}
async function apagarTimbre(decir) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration(), s = await reg?.pushManager?.getSubscription();
    if (s) { await pedirTimbre({ accion: 'apagar', endpoint: s.endpoint }).catch((e) => console.error(e)); await s.unsubscribe(); }
  } catch (e) { console.error(e); }
  guardar('timbre_activo', null); guardar('timbre_clave', null);
  if (decir) { guardar('timbre_sonido', 'no'); sonar(false); avisar('Timbre apagado en este aparato.'); await verEstadoTimbre(); }
}
async function probarTimbre(b) {
  b.disabled = true; despertarAudio(); setTimeout(dingDong, 150);
  try {
    const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (!s) throw Object.assign(new Error('sin suscripción'), { amable: 'Apaga el timbre y vuelve a activarlo.' });
    await pedirTimbre({ accion: 'probar', endpoint: s.endpoint });
    mostrarTimbre('Prueba enviada. Debe sonar aquí y llegarte una notificación en unos segundos.', 'ok');
  } catch (e) { console.error(e); mostrarTimbre(e.amable || 'No se pudo probar. Revisa tu internet.', 'error'); }
  b.disabled = false;
}
function mostrarTimbre(t, clase) { const m = $('#mensajeTimbre'); if (m) { m.textContent = t; m.className = 'mensaje ' + clase; } }

async function verEstadoTimbre() {
  if (!puedePush()) T.estado = esIphone && !abiertaComoApp() ? 'iphone' : 'no';
  else if (Notification.permission === 'denied') T.estado = 'bloqueado';
  else {
    const s = await navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).catch(() => null);
    T.estado = s && Notification.permission === 'granted' && leido('timbre_activo') ? 'activo' : 'inactivo';
  }
  pintarAjusteTimbre(); pintarTimbreInicio();
}
function pintarAjusteTimbre() {
  const z = $('#zonaTimbre'); if (!z) return;
  const cuerpo = {
    revisando: '<p class="sub">Revisando…</p>',
    activo: `<p class="bien-timbre">Activado en este aparato</p>
      <label class="marca-disp"><input type="checkbox" id="timbreHorario"${leido('timbre_horario') === '1' ? ' checked' : ''}> ${EMP ? 'Notificarme solo en el horario del negocio' : 'Notificarme solo dentro de mi <a href="#horario">horario</a>'}</label>
      <div class="botones"><button type="button" data-timbre="probar">Probar el timbre</button><button type="button" class="no" data-timbre="apagar">Apagar aquí</button></div>`,
    inactivo: '<p>Actívalo en cada celular o computador donde quieras que suene.</p><button type="button" data-timbre="activar">Activar el timbre aquí</button>',
    bloqueado: `<p class="nota"><b>Las notificaciones están bloqueadas</b></p><ol><li>${esAndroid ? 'Toca el ícono a la izquierda de la dirección. Si instalaste la aplicación, mantén presionado su logo y toca <b>Información</b>.' : 'Haz clic en el ícono a la izquierda de la dirección.'}</li><li>Entra a <b>Permisos</b> o <b>Notificaciones</b> y escoge <b>Permitir</b>.</li><li>Vuelve a abrir esta página.</li></ol>`,
    iphone: '<p class="nota"><b>En iPhone primero instala el panel</b></p><p>Ábrelo en Safari, toca <b>Compartir</b> y luego <b>Agregar a inicio</b>. Entra desde ese ícono y vuelve aquí a activarlo.</p>',
    no: '<p class="nota"><b>Este navegador no permite notificaciones</b></p><p>Abre el panel en Chrome. Mientras lo tengas abierto aquí, el timbre sí suena.</p>',
  }[T.estado];
  z.innerHTML = `${cuerpo}<div id="mensajeTimbre" class="mensaje" role="status"></div>
    <details class="guia"><summary>¿Cuándo suena?</summary><ul><li>Un cliente pide hablar con una persona o tiene un reclamo.</li><li>El bot no sabe un dato que el cliente necesita.</li><li>Llega un pedido de tu tienda en línea, si lo tienes prendido.</li><li>Llega un comprobante repetido o el bot no pudo responder.</li></ul><p>Con el panel abierto suena hasta que toques <b>Ya lo atiendo</b>. Con el panel cerrado llega una notificación, y si nadie atiende se repite a los 2 y a los 5 minutos. Si contestas desde WhatsApp, deja de sonar.</p></details>
    <details class="guia"><summary>No me suena</summary><ul><li>Revisa que el celular no esté en silencio ni en «No molestar».</li><li>El sonido de la notificación se cambia en los ajustes del celular: Aplicaciones, Asistente WA (o Chrome), Notificaciones.</li><li>En Xiaomi, Redmi, Oppo y otros, quita el ahorro de batería para Chrome y Asistente WA.</li></ul></details>`;
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'timbreHorario') return;
  const antes = leido('timbre_horario'); guardar('timbre_horario', e.target.checked ? '1' : null);
  try { await suscribir(); mostrarTimbre('Guardado.', 'ok'); } catch (x) { console.error(x); guardar('timbre_horario', antes); e.target.checked = antes === '1'; mostrarTimbre('No se pudo guardar. Inténtalo otra vez.', 'error'); }
});
// En Inicio, mientras no esté activado.
const tarjetaTimbre = (a) => !a.phone_number_id || !['inactivo', 'bloqueado', 'iphone'].includes(T.estado) || leido('timbre_sonido') === 'no' ? ''
  : '<section class="tarjeta bot-inicio"><div><h2>Activa el timbre</h2><p class="sub">Este aparato te avisa cuando un cliente pide ayuda o el bot no sabe responder.</p></div><a class="boton" href="configuracion.html#timbre">Activar</a></section>';
function pintarTimbreInicio() { if (typeof E !== 'undefined' && E.sec === 'inicio' && E.agente && !ventana.open) pintar(); }

// La página llama aquí cuando ya hay sesión.
function empezarTimbre(agente) {
  T.agente = agente;
  verEstadoTimbre().then(() => {
    // Una vez al día se confirma que el servidor todavía conoce este aparato.
    if (T.estado === 'activo' && leido('timbre_dia') !== dia(Date.now())) suscribir().catch((e) => console.error(e));
  });
  revisarTimbre(); setInterval(revisarTimbre, 8000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarTimbre(); });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data === 'timbre') revisarTimbre(); });
}
