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
const CHATGPT = 'https://chatgpt.com/plugins';
// En Android la aplicación de ChatGPT atrapa el enlace: así se pide abrirlo en Chrome.
const ANDROID = /Android/i.test(navigator.userAgent);
const CHATGPT_EN_CHROME = `intent://chatgpt.com/plugins#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(CHATGPT)};end`;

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
    <h2>Claude</h2>
    <p><a class="boton-ia" target="_blank" rel="noopener" href="https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('Mi asistente')}&connectorUrl=${encodeURIComponent(c.url)}">Abrir en Claude</a></p>
    <ol><li>Se abre con el nombre y la dirección ya puestos. Toca <b>Agregar</b>.</li><li>Toca <b>Conectar</b>, entra con tu cuenta del asistente y toca <b>Permitir</b>.</li></ol>
    <h2>ChatGPT</h2>
    <p><a class="boton-ia" ${ANDROID ? '' : 'target="_blank" '}rel="noopener" href="${ANDROID ? CHATGPT_EN_CHROME : CHATGPT}" data-copiar-conector>Abrir ChatGPT</a></p>
    <p class="sub">Este botón copia la dirección y abre la página. Si se abre la aplicación de ChatGPT, usa el de abajo y pega el enlace en el navegador (Chrome o Safari).</p>
    <p><button type="button" data-copiar-chatgpt>Copiar enlace de ChatGPT</button></p>
    <ol><li>En la página, toca <b>+</b> y luego <b>Add custom MCP server</b> (agregar servidor MCP).</li><li>Ponle <b>Mi asistente</b>, pega la <b>dirección del conector</b> y escoge <b>OAuth</b>. Si copiaste el enlace, vuelve aquí y toca <b>Copiar dirección</b> antes de pegarla.</li><li>Entra con tu cuenta del asistente y toca <b>Permitir</b>.</li></ol>
    <p class="sub">En ChatGPT se agrega desde la página, no desde la aplicación; lo más fácil es en un computador. Según tu plan de ChatGPT, puede que no aparezca la opción o que solo deje consultar.</p>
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
  if (e.target.closest('[data-copiar-chatgpt]')) {
    try { await navigator.clipboard.writeText(CHATGPT); avisar('Enlace copiado. Pégalo en el navegador.'); }
    catch (_) { avisar('No se pudo copiar. Escribe en el navegador: chatgpt.com/plugins', true); }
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
