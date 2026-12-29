// Conectar la IA del cliente (Claude, ChatGPT u otra) con su asistente.
async function servidorConector(ruta, cuerpo) {
  const { data } = await cliente.auth.getSession();
  if (!data.session) { location.replace('registro.html'); throw new Error('sin sesión'); }
  const r = await fetch(SUPABASE_URL + '/functions/v1/conector/' + ruta, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('conector'), { amable: j.error });
  return j;
}
const MODOS_CONECTOR = [['consulta', 'Solo consultar'], ['cambios', 'Consultar y cambiar']];
let CONECTOR = null;

async function pintarConector(cambio) {
  const z = $('#zonaConector'); if (!z) return;
  try { CONECTOR = await servidorConector('panel', cambio || { accion: 'lista' }); }
  catch (e) { console.error(e); z.innerHTML = `<p class="error">${escapar(e.amable || 'No se pudo cargar. Revisa tu internet.')}</p>`; return; }
  const c = CONECTOR;
  if (!c.permitido) { z.innerHTML = '<h2>Es del plan Pro</h2><p class="sub">Con el plan Pro puedes usar tu Claude o ChatGPT para preguntar por tus ventas y manejar tu asistente.</p><p><a href="#plan">Ver mi plan</a></p>'; return; }
  z.innerHTML = `<p>Habla con tu propia IA y pídele cosas como «¿cuánto vendí hoy?» o «sube 500 pesos a las gaseosas».</p>
    <label for="urlConector">Dirección del conector</label>
    <input id="urlConector" readonly value="${escapar(c.url)}">
    <button type="button" data-copiar-conector>Copiar dirección</button>
    <details class="guia"><summary>Cómo conectarlo en Claude</summary><ol><li>Entra a claude.ai y abre <b>Configuración</b>, luego <b>Conectores</b>.</li><li>Toca <b>Agregar conector personalizado</b>.</li><li>Ponle el nombre <b>Mi asistente</b> y pega la dirección.</li><li>Toca <b>Conectar</b>, entra con tu cuenta del asistente y toca <b>Permitir</b>.</li></ol></details>
    <details class="guia"><summary>Cómo conectarlo en ChatGPT</summary><ol><li>En chatgpt.com abre <b>Configuración</b>, luego <b>Aplicaciones</b> o <b>Conectores</b>.</li><li>Crea uno nuevo (puede pedirte activar el <b>modo desarrollador</b>).</li><li>Pega la dirección y escoge ingreso con <b>OAuth</b>.</li><li>Entra con tu cuenta del asistente y toca <b>Permitir</b>.</li></ol></details>
    <p class="sub">Lo que tu IA pueda hacer depende también del plan que tengas con ella. Los nombres de esos botones pueden cambiar.</p>
    <h2>Conectados</h2>
    ${c.accesos.length ? c.accesos.map((a) => `<div class="conectado"><b>${escapar(a.app)}</b><p class="sub">Desde ${escapar(a.creado)}${a.usado ? ' · último uso ' + escapar(a.usado) : ' · todavía no se ha usado'}</p>
      <label for="modo-${a.id}">Qué puede hacer</label><select id="modo-${a.id}" data-modo="${a.id}">${MODOS_CONECTOR.map(([v, t]) => `<option value="${v}"${a.modo === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <button type="button" class="texto rojo" data-desconectar="${a.id}">Desconectar</button></div>`).join('') : '<p class="sub">Todavía no has conectado ninguna IA.</p>'}
    <h2>Cambios hechos por tu IA</h2>
    ${c.cambios.length ? c.cambios.map((x) => `<div class="conectado"><p>${escapar(x.resumen)}</p><p class="sub">${escapar(x.app)} · ${escapar(x.cuando)}</p></div>`).join('') : '<p class="sub">Ninguno todavía.</p>'}`;
}
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-copiar-conector]')) {
    try { await navigator.clipboard.writeText(CONECTOR.url); avisar('Dirección copiada.'); }
    catch (_) { $('#urlConector').select(); avisar('Mantén presionada la dirección y cópiala.', true); }
    return;
  }
  const b = e.target.closest('[data-desconectar]');
  if (!b || !confirm('¿Desconectar esta IA? Dejará de ver y cambiar tu asistente.')) return;
  b.disabled = true; await pintarConector({ accion: 'desconectar', id: b.dataset.desconectar });
});
document.addEventListener('change', async (e) => {
  const id = e.target.dataset?.modo; if (!id) return;
  const modo = e.target.value;
  if (modo === 'cambios' && !confirm('Tu IA podrá cambiar productos, pedidos y ajustes, y enviar mensajes si tú le dices que sí. ¿Permitir?')) { e.target.value = 'consulta'; return; }
  e.target.disabled = true; await pintarConector({ accion: 'modo', id, modo }); avisar('Guardado.');
});
