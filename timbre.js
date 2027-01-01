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
// Cada aparato escoge su sonido. Nota: [segundo, tono, cuánto dura, forma, fuerza]
const campanazo = (en) => [[1, 0.9], [2.76, 0.4], [5.4, 0.2]].map(([k, f]) => [en, 660 * k, 1.3 / Math.sqrt(k), 'sine', f]);
const SONIDOS = {
  dindon: ['Din don', [[0, 988], [0.32, 784], [0.9, 988], [1.22, 784]].flatMap(([t, hz]) => [[t, hz, 0.75, 'sine', 0.85], [t, hz * 2, 0.75, 'triangle', 0.35]])],
  campana: ['Campana', [...campanazo(0), ...campanazo(0.65), ...campanazo(1.3)]],
  telefono: ['Teléfono', [0, 1].flatMap((r) => Array.from({ length: 14 }, (_, i) => [r + i * 0.055, i % 2 ? 1100 : 1400, 0.06, 'square', 0.45]))],
  alarma: ['Alarma', Array.from({ length: 10 }, (_, i) => [i * 0.2, i % 2 ? 1320 : 880, 0.18, 'square', 0.5])],
  melodia: ['Melodía', [523, 659, 784, 1047, 784, 1047, 1319].map((hz, i) => [i * 0.19, hz, i === 6 ? 0.6 : 0.24, 'triangle', 0.9])],
};
const MIO_MAX_SEG = 20;
const elegido = () => { const k = leido('timbre_tono'); return k === 'mio' || SONIDOS[k] ? k : 'dindon'; };
function salida() {
  if (!T.salida) {
    const c = T.ctx.createDynamicsCompressor(), g = T.ctx.createGain(); // sube el volumen sin que se distorsione
    c.threshold.value = -12; c.ratio.value = 12; g.gain.value = 1.7; g.connect(c).connect(T.ctx.destination); T.salida = g;
  }
  return T.salida;
}
function callarSonido() { (T.voces || []).forEach((v) => { try { v.stop(); } catch (_) { /* ya paró */ } }); T.voces = []; }
// Toca una vez el sonido escogido y dice cuántos segundos dura.
function dingDong(cual) {
  if (T.ctx?.state !== 'running') return 2;
  callarSonido();
  const k = typeof cual === 'string' ? cual : elegido(), ahora = T.ctx.currentTime;
  try { navigator.vibrate?.([250, 120, 250]); } catch (_) { /* no vibra */ }
  if (k === 'mio' && T.mio) {
    const o = T.ctx.createBufferSource(), g = T.ctx.createGain(), dura = Math.min(T.mio.duration, MIO_MAX_SEG);
    o.buffer = T.mio; g.gain.value = T.mioFuerza; o.connect(g).connect(salida()); o.start(ahora); o.stop(ahora + dura); T.voces = [o];
    return dura;
  }
  let fin = 0;
  T.voces = (SONIDOS[k] || SONIDOS.dindon)[1].map(([en, hz, dura, forma, fuerza]) => {
    const t = ahora + en, o = T.ctx.createOscillator(), g = T.ctx.createGain();
    o.type = forma; o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fuerza, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(salida()); o.start(t); o.stop(t + dura + 0.02); fin = Math.max(fin, en + dura);
    return o;
  });
  return fin;
}
// Mientras nadie atienda, se repite con una pausa muy corta.
function sonar(si) {
  if (si && !T.reloj) { const vuelta = () => { T.reloj = setTimeout(vuelta, (dingDong() + 0.5) * 1000); }; vuelta(); }
  if (!si && T.reloj) { clearTimeout(T.reloj); T.reloj = null; callarSonido(); }
}

// ---------- Mi propio sonido (se guarda solo en este aparato) ----------
const caja = (modo, hacer) => new Promise((listo, mal) => {
  const a = indexedDB.open('asistente-sonido', 1);
  a.onupgradeneeded = () => a.result.createObjectStore('a');
  a.onerror = () => mal(a.error);
  a.onsuccess = () => {
    const tx = a.result.transaction('a', modo), p = hacer(tx.objectStore('a'));
    tx.oncomplete = () => { a.result.close(); listo(p.result); };
    tx.onerror = tx.onabort = () => { a.result.close(); mal(tx.error); };
  };
});
async function cargarMio(datos) {
  if (!T.ctx) despertarAudio();
  const audio = await T.ctx.decodeAudioData(await datos.arrayBuffer());
  let pico = 0;
  for (const v of audio.getChannelData(0)) if (Math.abs(v) > pico) pico = Math.abs(v);
  T.mio = audio; T.mioFuerza = Math.min(4, 0.9 / (pico || 1)); // los audios grabados bajito se suben
}
const traerMio = () => caja('readonly', (a) => a.get('mio')).catch(() => null);
if (window.indexedDB && leido('timbre_mio')) document.addEventListener('pointerdown', () => traerMio().then((m) => m && cargarMio(m.datos)).catch((e) => console.error(e)), { once: true, capture: true });

function pintarSonidos(texto = '', clase = '') {
  const z = $('#zonaSonido'); if (!z) return;
  const yo = elegido(), mio = leido('timbre_mio');
  const fila = (k, nombre) => `<div class="fila-sonido"><label class="marca-disp"><input type="radio" name="tono" value="${k}"${k === yo ? ' checked' : ''}> ${escapar(nombre)}</label><button type="button" class="claro" data-oir="${k}">Probar</button></div>`;
  z.innerHTML = `<h3>Sonido en este aparato</h3>${Object.entries(SONIDOS).map(([k, [n]]) => fila(k, n)).join('')}${mio ? fila('mio', 'Mi sonido: ' + mio) : ''}
    <label class="subir-sonido">${mio ? 'Cambiar mi sonido' : 'Subir mi propio sonido o música'} <input type="file" id="archivoSonido" accept="audio/*"></label>
    <p class="sub">Suena con el panel abierto (puede estar minimizado), al volumen que tenga el aparato. De tu música se oyen los primeros ${MIO_MAX_SEG} segundos. Con el panel cerrado suena el de las notificaciones.</p>
    <div class="mensaje ${clase}" role="status">${texto}</div>`;
}
document.addEventListener('change', async (e) => {
  if (e.target.name === 'tono') { guardar('timbre_tono', e.target.value); return pintarSonidos('Guardado.', 'ok'); }
  if (e.target.id !== 'archivoSonido') return;
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 8e6) return pintarSonidos('Ese archivo pesa mucho. Máximo 8 MB.', 'error');
  try {
    despertarAudio(); await cargarMio(f); await caja('readwrite', (a) => a.put({ datos: f }, 'mio'));
    guardar('timbre_mio', f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'audio'); guardar('timbre_tono', 'mio');
    pintarSonidos('Listo. Ese es tu timbre en este aparato.', 'ok');
  } catch (x) { console.error(x); pintarSonidos('No pude abrir ese audio. Prueba con un MP3.', 'error'); }
});
document.addEventListener('click', async (e) => {
  const k = e.target.closest('[data-oir]')?.dataset.oir; if (!k) return;
  despertarAudio(); await T.ctx?.resume();
  if (k === 'mio' && !T.mio) { const m = await traerMio(); if (m) await cargarMio(m.datos).catch((x) => console.error(x)); }
  dingDong(k);
});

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
    <div id="zonaSonido"></div>
    <details class="guia"><summary>¿Cuándo suena?</summary><ul><li>Un cliente pide hablar con una persona o tiene un reclamo.</li><li>El bot no sabe un dato que el cliente necesita.</li><li>Llega un pedido de tu tienda en línea, si lo tienes prendido.</li><li>Llega un comprobante repetido o el bot no pudo responder.</li></ul><p>Con el panel abierto suena hasta que toques <b>Ya lo atiendo</b>. Con el panel cerrado llega una notificación, y si nadie atiende se repite a los 2 y a los 5 minutos. Si contestas desde WhatsApp, deja de sonar.</p></details>
    <details class="guia"><summary>No me suena</summary><ul><li>Revisa que el celular no esté en silencio ni en «No molestar».</li><li>El sonido de la notificación se cambia en los ajustes del celular: Aplicaciones, Asistente WA (o Chrome), Notificaciones.</li><li>En Xiaomi, Redmi, Oppo y otros, quita el ahorro de batería para Chrome y Asistente WA.</li></ul></details>`;
  if (T.estado !== 'iphone' && T.estado !== 'revisando') pintarSonidos();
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
