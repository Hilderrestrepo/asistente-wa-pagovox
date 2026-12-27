// Comenzar (negocio nuevo con todo precargado) y Probar el bot.
const R = { msgs: null, quedan: null, enviando: false, borrador: '', error: '', ideas: null };

function verComenzar() {
  const n = /^mi negocio$/i.test(E.agente.negocio.trim()) ? '' : E.agente.negocio;
  return `<div class="hoja"><form id="formComenzar" class="comenzar pila"><header><h1>Cuéntanos de tu negocio</h1><p class="sub" style="margin-top:6px">Con esto dejamos listo tu asistente: cómo responde, envíos, pagos, horario y unos productos de ejemplo. Después cambias lo que quieras.</p></header>
    <div class="tarjeta caja"><label for="coNegocio">Nombre del negocio</label><input id="coNegocio" maxlength="80" autocomplete="organization" placeholder="Droguería San Diego" value="${escapar(n)}">
    <fieldset><legend>¿Qué tipo de negocio es?</legend><div class="tipos">${Object.entries(TIPOS_NEGOCIO).map(([k, t]) => `<label class="tipo"><input type="radio" name="coTipo" value="${k}"><span><b>${t.nombre}</b><small>${t.ayuda}</small></span></label>`).join('')}</div></fieldset>
    <div class="filtros"><div><label for="coCiudad">Ciudad o municipio</label><input id="coCiudad" maxlength="80" placeholder="San José del Guaviare"></div><div><label for="coAsistente">Nombre del asistente</label><input id="coAsistente" maxlength="40" value="Sofía"></div></div>
    <label class="marca-disp" style="margin-top:12px"><input type="checkbox" id="coEnvios" checked> Hago domicilios o envíos</label>
    <p id="errorPl" class="mensaje error" role="alert"></p><button type="submit" style="margin-top:14px">Preparar mi asistente</button></div></form></div>`;
}
async function comenzar(f) {
  const negocio = $('#coNegocio').value.trim(), tipo = f.coTipo.value, ciudad = $('#coCiudad').value.trim(), nombre = $('#coAsistente').value.trim();
  if (!negocio) return errorPl('Escribe el nombre del negocio.');
  if (!tipo) return errorPl('Escoge qué tipo de negocio es.');
  if (!nombre) return errorPl('Ponle un nombre al asistente.');
  const envios = $('#coEnvios').checked, id = E.agente.id;
  trabajarPl(f.querySelector('[type=submit]'), 'Preparando…', async () => {
    const hay = async (t) => fallo(await cliente.from(t).select('id').eq('agente_id', id).limit(1)).length > 0;
    // Si algo falló en un intento anterior, no se repite lo que ya quedó.
    if (!await hay('memorias')) fallo(await cliente.from('memorias').insert(memoriasDe(tipo, ciudad, envios).map((m) => ({ ...m, agente_id: id }))));
    if (!await hay('productos')) fallo(await cliente.from('productos').insert(ejemplosDe(tipo).map((p) => ({ ...p, agente_id: id }))));
    const t = TIPOS_NEGOCIO[tipo];
    fallo(await cliente.from('horarios').upsert({ agente_id: id, semana: t.semana, festivo: t.festivo, excepciones: {}, dias_cotizacion: 7 }));
    const a = fallo(await cliente.from('agentes').update({ negocio, nombre, prompt: instruccionesDe(tipo), reglas_estilo: ESTILO_BASE }).eq('id', id).select('*'));
    if (!a.length) throw new Error('sin cambios');
    E.agente = a[0]; $('#negocio').textContent = negocio;
    R.msgs = R.ideas = null; location.hash = 'probar'; avisar('Tu asistente está listo. Escríbele como si fueras un cliente.');
  });
}

async function servidorProbar(cuerpo) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/whatsapp-webhook/probar', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (j.quedan != null) R.quedan = j.quedan;
  if (!r.ok) throw Object.assign(new Error('probar'), { amable: j.error });
  return j;
}
async function cargarProbar() {
  R.error = '';
  try {
    if (!R.ideas) {
      const p = fallo(await cliente.from('productos').select('nombre,presentacion').eq('agente_id', E.agente.id).eq('disponible', true).limit(1))[0];
      const n = p && p.nombre.replace(/\s*\([^)]*\)/g, '') + (p.presentacion ? ' ' + p.presentacion : '');
      R.ideas = ['Hola, ¿qué venden?', ...(n ? [`Quiero 2 ${n}`] : []), '¿Hacen domicilios?', '¿Cómo puedo pagar?', '¿Hasta qué hora atienden?'];
    }
    R.msgs = (await servidorProbar({ accion: 'ver' })).mensajes;
  } catch (e) { console.error(e); R.error = e.amable || 'No se pudo abrir la prueba. Revisa tu internet y recarga la página.'; }
  if (E.sec === 'probar') { ultimo = ''; pintar(); alFondo(); }
}
const alFondo = () => { const c = $('.cel-chat'); if (c) c.scrollTop = c.scrollHeight; };
function verProbar() {
  const ms = (R.msgs || []).map((m) => `<div class="glo ${m.autor}">${conFormato(escapar(m.texto))}</div>`).join('');
  const fin = R.quedan === 0;
  return `<div class="hoja probar"><section class="pila" style="gap:14px"><header><h1>Probar el bot</h1><p class="sub" style="margin-top:6px">Escríbele como si fueras un cliente. Responde con tus productos y tus reglas. Nada de esto sale en Chats, Pagos ni Pedidos.</p></header>
    ${R.quedan == null ? '' : `<p class="nota">${fin ? 'Ya usaste tus mensajes de prueba. <a href="configuracion.html#conexion">Conecta tu WhatsApp</a> para seguir.' : `Te ${R.quedan === 1 ? 'queda 1 mensaje' : `quedan <b>${R.quedan}</b> mensajes`} de prueba.`}</p>`}
    ${R.ideas && !fin ? `<div><h2 style="font-size:17px">Pregúntale por ejemplo</h2><div class="fichas">${R.ideas.map((t) => `<button type="button" data-idea="${escapar(t)}"${R.enviando ? ' disabled' : ''}>${escapar(t)}</button>`).join('')}</div></div>` : ''}</section>
    <div class="celular grande"><div class="cel-cab"><span class="ini" aria-hidden="true">${escapar(iniciales({ nombre: E.agente.negocio }))}</span><b>${escapar(E.agente.negocio)}</b></div>
    <div class="cel-chat" role="log" aria-label="Conversación de prueba">${R.error ? `<p class="error">${escapar(R.error)}</p>` : !R.msgs ? '<p class="sub">Cargando…</p>' : ms || '<p class="sub">Escribe abajo para empezar.</p>'}${R.enviando ? '<div class="glo bot"><i>Escribiendo…</i></div>' : ''}</div>
    <form id="formProbar"><input id="textoProbar" aria-label="Tu mensaje" maxlength="1000" autocomplete="off" placeholder="Escribe un mensaje" value="${escapar(R.borrador)}"${fin ? ' disabled' : ''}><button type="submit"${R.enviando || fin ? ' disabled' : ''}>Enviar</button></form></div>
    <section class="pila" style="gap:14px"><div><h2 style="font-size:17px">¿Respondió algo que no era?</h2><ul class="arreglos"><li>Un precio o un producto: cámbialo en <a href="configuracion.html#productos">Productos</a>.</li><li>Envíos, pagos o políticas: en <a href="configuracion.html#memorias">Lo que sabe el bot</a>.</li><li>El tono o la forma de atender: en <a href="configuracion.html#instrucciones">Cómo responde</a>.</li><li>La hora de atención: en <a href="configuracion.html#horario">Horario</a>.</li></ul></div>
    ${R.msgs?.length ? '<button type="button" class="claro" data-reiniciar style="align-self:flex-start">Empezar de nuevo</button>' : ''}</section></div>`;
}
async function enviarProbar(texto) {
  texto = texto.trim(); if (!texto || R.enviando || !R.msgs) return;
  R.enviando = true; R.borrador = ''; R.error = '';
  const antes = R.msgs; R.msgs = [...antes, { autor: 'cliente', texto }];
  const c = $('#textoProbar'); if (c) c.value = '';
  pintar(); alFondo();
  try { R.msgs = (await servidorProbar({ texto })).mensajes; try { localStorage['probo_' + E.agente.id] = 1; } catch (_) { /* sin guardado local */ } }
  catch (e) { console.error(e); R.msgs = antes; R.borrador = texto; avisar(e.amable || 'No hubo respuesta. Revisa tu internet e inténtalo otra vez.', true); }
  R.enviando = false;
  if (E.sec === 'probar') { pintar(); alFondo(); $('#textoProbar')?.focus({ preventScroll: true }); }
}
document.addEventListener('input', (ev) => { if (ev.target.id === 'textoProbar') R.borrador = ev.target.value; if (ev.target.closest('#formComenzar')) errorPl(''); });
document.addEventListener('submit', (ev) => {
  if (ev.target.id === 'formComenzar') { ev.preventDefault(); comenzar(ev.target); }
  if (ev.target.id === 'formProbar') { ev.preventDefault(); enviarProbar($('#textoProbar').value); }
});
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.idea) enviarProbar(b.dataset.idea);
  if ('reiniciar' in b.dataset) { b.disabled = true; try { R.msgs = (await servidorProbar({ accion: 'borrar' })).mensajes; } catch (e) { avisar(e.amable || 'No se pudo. Inténtalo otra vez.', true); } ultimo = ''; pintar(); }
});
