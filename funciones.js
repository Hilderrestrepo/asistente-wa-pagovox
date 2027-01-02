// Funciones del plan: el cliente las prende o apaga, el administrador las reparte por planes. También los avisos del pedido y el resumen diario.
const F = { mias: null, todas: null };
const prendida = (k) => !!F.mias?.some((f) => f.clave === k && f.incluida && f.prendida);
const incluida = (k) => !!F.mias?.some((f) => f.clave === k && f.incluida);

// El menú solo muestra Citas y «Menú y QR» a quien las tiene prendidas.
function menuCitas() { for (const [sec, k] of [['citas', 'citas'], ['carta', 'menu']]) { const a = $(`[data-sec=${sec}]`); if (a) a.hidden = !prendida(k); } }

async function cargarFunciones() {
  const { data, error } = await cliente.rpc('mis_funciones');
  if (error) { console.error(error); return false; }
  F.mias = data; menuCitas(); return true;
}

// ---------- Pantalla del cliente ----------
async function pintarFunciones() {
  const z = $('#zonaFunciones'); if (!z) return;
  if (!await cargarFunciones()) { z.innerHTML = '<p class="error">No se pudo cargar. Revisa tu internet.</p>'; return; }
  const freno = await tarjetaFreno() + await tarjetaPermiso(), reglas = prendida('botones') ? await cajaReglas() : '';
  z.innerHTML = freno + F.mias.map((f) => `<div class="funcion${f.incluida ? '' : ' cerrada'}"><div><h2>${escapar(f.nombre)}</h2><p class="sub">${escapar(f.detalle)}</p>${f.incluida ? '' : `<p class="candado">🔒 ${f.en_basico ? 'Disponible en el plan Básico' : f.en_pro ? 'Disponible en el plan Pro' : 'No está en tu plan'}. <a href="#plan">Ver mi plan</a></p>`}</div>
    ${f.incluida ? `<label class="interruptor"><input type="checkbox" role="switch" data-funcion="${f.clave}" aria-label="${escapar(f.nombre)}"${f.prendida ? ' checked' : ''}><span>${f.prendida ? 'Prendida' : 'Apagada'}</span></label>` : ''}</div>${f.clave === 'botones' ? reglas : ''}`).join('');
}
// Reglas para las opciones: solo se ven con «Botones y listas» prendido.
async function cajaReglas() {
  const { data, error } = await cliente.from('agentes').select('reglas_opciones').eq('id', agente.id).single();
  if (error) { console.error(error); return ''; }
  return `<form class="reglas-opciones" id="formReglas"><label for="reglasOpciones">Reglas para las opciones <small>(opcional)</small></label>
    <p class="sub">Dile qué ofrecer primero, una regla por renglón. Por ejemplo: «Cotiza siempre la presentación de menos de 70 g» o «Si pide almuerzo, pregunta primero la proteína».</p>
    <textarea id="reglasOpciones" maxlength="1500" rows="4">${escapar(data.reglas_opciones || '')}</textarea>
    <button type="submit">Guardar reglas</button></form>`;
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formReglas') return;
  e.preventDefault();
  const b = e.target.querySelector('button'); b.disabled = true;
  const { data, error } = await cliente.from('agentes').update({ reglas_opciones: $('#reglasOpciones').value.trim() }).eq('id', agente.id).select('id');
  b.disabled = false;
  if (error || !data?.length) { console.error(error); avisar('No se pudo guardar. Inténtalo otra vez.', true); }
  else avisar('Reglas guardadas.');
});

// Permiso para ofertas: va en los dos planes (en Pro la pregunta sale con botones).
const PREGUNTA_PERMISO = '¿Quieres que te avisemos nuestras ofertas por este WhatsApp? Puedes cancelarlo cuando quieras.';
async function tarjetaPermiso() {
  const { data, error } = await cliente.from('agentes').select('pedir_permiso,texto_permiso').eq('id', agente.id).single();
  if (error) { console.error(error); return ''; }
  const si = data.pedir_permiso;
  return `<div class="funcion"><div><h2>Pedir permiso para ofertas</h2><p class="sub">Cuando un cliente se despide dando las gracias, el bot le pregunta una sola vez si quiere recibir tus ofertas. Los que digan que sí salen sugeridos al enviar una plantilla.</p><p class="sub" style="margin-top:8px">💡 <b>Recomendado si vas a enviar plantillas.</b> Meta exige tener permiso antes de escribirle a un cliente. Si envías sin permiso y te bloquean o te reportan, puede bajar la calidad de tu número, pausar tus plantillas o limitar tus envíos. Si las faltas se repiten, puede desactivar tu cuenta. Si un cliente ya te dio permiso en persona, también vale.</p></div>
    <label class="interruptor"><input type="checkbox" role="switch" id="pedirPermiso" aria-label="Pedir permiso para ofertas"${si ? ' checked' : ''}><span>${si ? 'Prendida' : 'Apagada'}</span></label></div>
    ${si ? `<form id="formPermiso" class="reglas-opciones"><label for="textoPermiso">La pregunta</label><textarea id="textoPermiso" maxlength="300" rows="3">${escapar(data.texto_permiso || PREGUNTA_PERMISO)}</textarea><button type="submit">Guardar pregunta</button></form>` : ''}`;
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'pedirPermiso') return;
  const i = e.target, si = i.checked; i.disabled = true;
  const { data, error } = await cliente.from('agentes').update({ pedir_permiso: si }).eq('id', agente.id).select('id');
  if (error || !data?.length) { console.error(error); avisar('No se pudo guardar. Inténtalo otra vez.', true); }
  else avisar(si ? 'El bot pedirá permiso.' : 'El bot ya no pedirá permiso.');
  await pintarFunciones();
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formPermiso') return;
  e.preventDefault();
  const b = e.target.querySelector('button'); b.disabled = true;
  const t = $('#textoPermiso').value.trim();
  const { data, error } = await cliente.from('agentes').update({ texto_permiso: t === PREGUNTA_PERMISO ? '' : t }).eq('id', agente.id).select('id');
  b.disabled = false;
  if (error || !data?.length) { console.error(error); avisar('No se pudo guardar. Inténtalo otra vez.', true); }
  else avisar('Pregunta guardada.');
});

// Frenos contra bots: va en los dos planes, así que no depende del reparto.
async function tarjetaFreno() {
  const { data, error } = await cliente.from('agentes').select('freno_bots').eq('id', agente.id).single();
  if (error) { console.error(error); return ''; }
  const si = data.freno_bots;
  return `<div class="funcion"><div><h2>Frenos contra bots</h2><p class="sub">Si al otro lado contesta un sistema automático (otro bot, un menú o el mismo mensaje repetido), el tuyo deja de responder para no quedar en un bucle. Ese chat queda marcado «Parece un bot» y lo devuelves al bot con un toque.</p></div>
    <label class="interruptor"><input type="checkbox" role="switch" id="frenoBots" aria-label="Frenos contra bots"${si ? ' checked' : ''}><span>${si ? 'Prendida' : 'Apagada'}</span></label></div>`;
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'frenoBots') return;
  const i = e.target, si = i.checked; i.disabled = true;
  const { data, error } = await cliente.from('agentes').update({ freno_bots: si }).eq('id', agente.id).select('id');
  if (error || !data?.length) { console.error(error); avisar('No se pudo guardar. Inténtalo otra vez.', true); }
  else avisar(si ? 'Frenos prendidos.' : 'Frenos apagados.');
  await pintarFunciones();
});
document.addEventListener('change', async (e) => {
  const k = e.target.dataset?.funcion; if (!k) return;
  const i = e.target, si = i.checked; i.disabled = true;
  const { data, error } = await cliente.rpc('poner_funcion', { p_clave: k, p_si: si });
  if (error || data !== true) { console.error(error); avisar('No se pudo guardar. Inténtalo otra vez.', true); }
  else avisar(si ? 'Función prendida.' : 'Función apagada.');
  await pintarFunciones();
});

// ---------- Reparto por planes (solo el administrador) ----------
async function pintarReparto(cambio) {
  const z = $('#zonaReparto'); if (!z) return;
  const { data, error } = await cliente.rpc('admin_funciones', cambio || {});
  if (error) { console.error(error); z.innerHTML = '<p class="error">No se pudo cargar.</p>'; return; }
  F.todas = data;
  const casilla = (f, plan) => `<td><input type="checkbox" data-reparto="${f.clave}" data-enplan="${plan}" aria-label="${escapar(f.nombre)} en el plan ${{ inicio: 'Inicio', basico: 'Básico', pro: 'Pro' }[plan]}"${f[plan] ? ' checked' : ''}></td>`;
  // Lo marcado sube y lo que no tiene ninguna marca queda abajo (como un orden alfabético: primero Inicio, luego Básico, luego Pro).
  const marcas = (f) => f.inicio * 4 + f.basico * 2 + f.pro * 1;
  const orden = [...data].sort((a, b) => marcas(b) - marcas(a)); // con las mismas marcas queda el orden de siempre
  z.innerHTML = `<table class="reparto"><thead><tr><th scope="col">Función</th><th scope="col">Inicio<small>Oculto</small></th><th scope="col">Básico</th><th scope="col">Pro</th></tr></thead><tbody>${orden.map((f) => `<tr${cambio?.p_clave === f.clave ? ' class="movida"' : ''}><th scope="row">${escapar(f.nombre)}${f.lista ? '' : '<small>Sin construir: el cliente no la ve</small>'}</th>${casilla(f, 'inicio')}${casilla(f, 'basico')}${casilla(f, 'pro')}</tr>`).join('')}</tbody></table>${listaTodos('En todos los planes, sin interruptor')}`;
}
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.reparto; if (!k) return;
  e.target.disabled = true;
  pintarReparto({ p_clave: k, p_plan: e.target.dataset.enplan, p_si: e.target.checked }).then(() => avisar('Guardado.'));
});

// ---------- Avisos del pedido ----------
const NO_AVISADO = { '24h': 'No se le avisó: hace más de 24 horas que no escribe.', repetido: 'Ese aviso ya se le había enviado.', sin_whatsapp: 'No se le avisó: ese chat es de otro número.', ignorado: 'No se le avisó: está en los que no se contestan.' };
async function avisarAlCliente(paso, pedido) {
  try {
    const { data } = await cliente.auth.getSession();
    const r = await fetch(SUPABASE_URL + '/functions/v1/panel', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify({ aviso: paso, pedido_id: pedido }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return avisar(j.error || 'Quedó marcado, pero no se pudo avisar al cliente.', true);
    if (j.avisado) return avisar('Marcado. Le avisamos al cliente.');
    if (NO_AVISADO[j.motivo]) avisar('Marcado. ' + NO_AVISADO[j.motivo], j.motivo !== 'repetido');
  } catch (e) { console.error(e); avisar('Quedó marcado, pero no se pudo avisar al cliente.', true); }
}

// ---------- Resumen diario ----------
function tarjetaResumen(r) {
  if (!r?.hoy) return '';
  const h = r.hoy, n = r.noche;
  const sin = h.sin_comprar.map((x) => `<li><a href="#chats" data-irchat="${x.chat}">${escapar(telBonito(x.quien))}</a> <b>${pesos(x.total)}</b></li>`).join('');
  return `<section class="tarjeta resumen-dia"><h2>Resumen de hoy</h2>
    <div class="sumas"><p><b>${pesos(h.vendido)}</b> vendido en ${h.ventas} ${h.ventas === 1 ? 'pedido' : 'pedidos'}</p><p><b>${h.clientes}</b> ${h.clientes === 1 ? 'cliente escribió' : 'clientes escribieron'}</p></div>
    <h3>Cotizaron y no han comprado (${h.sin_comprar_n})</h3>${sin ? `<ul>${sin}</ul>` : '<p class="sub">Nadie por ahora.</p>'}
    <h3>Pidieron y no había</h3>${n?.faltantes?.length ? `<ul>${n.faltantes.map((t) => `<li>${escapar(t)}</li>`).join('')}</ul><p class="sub">Del ${escapar(n.dia.split('-').reverse().join('/'))}.</p>` : `<p class="sub">${n?.faltantes ? 'El último día no faltó nada.' : 'Se revisa cada noche a las 8.'}</p>`}
    <p class="sub">Los pedidos se cuentan como vendidos cuando quedan en Cobrado.</p></section>`;
}
