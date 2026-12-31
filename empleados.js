// Empleados del negocio: el dueño los crea, les da un código para entrar y los quita.
const EM = { lista: null, codigo: null, ocupado: false };
async function pedirEmpleado(datos) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/panel', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify(datos) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('empleado ' + r.status), { amable: j.error });
  return j;
}
async function cargarEmpleados() {
  const { data, error } = await cliente.rpc('mis_empleados');
  if (error) { console.error(error); $('#zonaEmpleados').innerHTML = '<p class="error">No se pudo cargar. Revisa tu internet.</p>'; return; }
  EM.lista = data; pintarEmpleados();
}
const DIRECCION_EMPLEADOS = 'asistente-wa-pagovox.onrender.com';
function pintarEmpleados() {
  const z = $('#zonaEmpleados'); if (!z) return;
  if (!EM.lista) { z.innerHTML = '<p class="candado">🔒 Disponible en el plan Pro.</p><p class="sub">Si ya tienes el plan Pro, préndelo en <a href="#funciones">Funciones</a>. <a href="#plan">Ver mi plan</a></p>'; return; }
  const c = EM.codigo;
  const estado = (e) => c?.id === e.id ? '' : e.codigo_hasta ? 'Tiene un código sin usar' : e.entro_en ? 'Entró con su código ' + cuando(e.entro_en) : 'Todavía no ha entrado';
  z.innerHTML = `${c ? `<div class="nota codigo-nuevo" role="status"><b>Código de ${escapar(c.nombre)}</b><p class="codigo-grande">${escapar(c.codigo)}</p><p>En su computador abre <b>${DIRECCION_EMPLEADOS}</b>, toca <b>Soy empleado, tengo un código</b> y lo escribe. Sirve una sola vez y vence en 24 horas.</p><div class="botones"><button type="button" data-emp="copiar">Copiar las instrucciones</button><button type="button" class="claro" data-emp="listo">Listo</button></div></div>` : ''}
    ${EM.lista.map((e) => `<div class="empleado"><div><h2>${escapar(e.nombre)}</h2><p class="sub">${estado(e)}</p><label class="marca-disp"><input type="checkbox" data-emppagos="${e.id}"${e.pagos ? ' checked' : ''}> Puede confirmar pagos</label><label class="marca-disp"><input type="checkbox" data-empplantillas="${e.id}"${e.plantillas ? ' checked' : ''}> Puede enviar plantillas (Meta te las cobra)</label></div><div class="botones"><button type="button" class="claro" data-emp="codigo" data-id="${e.id}">Dar otro código</button><button type="button" class="texto" data-emp="quitar" data-id="${e.id}">Quitar</button></div></div>`).join('')}
    <form id="formEmpleadoNuevo" action="javascript:void(0)"><h2>Agregar un empleado</h2><label for="nombreEmpleado">Nombre</label><input id="nombreEmpleado" maxlength="30" autocomplete="off" placeholder="Kevin" required><p id="errorEmpleado" class="mensaje error" role="alert"></p><button type="submit">Crear y ver su código</button></form>
    <details class="guia"><summary>¿Qué ve un empleado?</summary><ul><li>Ve los <b>chats</b>, los <b>pagos</b>, los <b>pedidos</b> y los <b>clientes</b>. Puede contestar y pausar el bot en un chat.</li><li>No ve tu plan, los productos, las instrucciones ni la conexión. Tampoco puede apagar el bot.</li><li>En cada mensaje que escriba desde el panel queda su nombre.</li><li>Si contesta desde el celular o WhatsApp Web, no se sabe quién fue: sale como tuyo.</li><li>Lo que escriban desde el panel cuenta en los mensajes de tu plan.</li><li>Antes de darle el código, cierra tu sesión en ese computador.</li></ul></details>`;
}
async function conEmpleado(b, tarea) {
  if (EM.ocupado) return; EM.ocupado = true; if (b) b.disabled = true;
  try { await tarea(); } catch (e) { console.error(e); const p = $('#errorEmpleado'); avisar(e.amable || 'No se pudo guardar. Inténtalo otra vez.', true); if (p && b?.type === 'submit') p.textContent = e.amable || ''; if (b) b.disabled = false; }
  EM.ocupado = false;
}
document.addEventListener('submit', (ev) => {
  if (ev.target.id !== 'formEmpleadoNuevo') return; ev.preventDefault();
  const nombre = $('#nombreEmpleado').value.trim();
  conEmpleado(ev.target.querySelector('[type=submit]'), async () => { EM.codigo = await pedirEmpleado({ empleado: 'crear', nombre }); await cargarEmpleados(); $('.codigo-nuevo')?.scrollIntoView({ block: 'center' }); });
});
document.addEventListener('change', (ev) => {
  const id = ev.target.dataset?.empplantillas; if (!id) return; const i = ev.target, si = i.checked;
  conEmpleado(i, async () => { const r = await cliente.rpc('permitir_plantillas', { p_id: id, p_si: si }); if (r.error || !r.data) { i.checked = !si; throw new Error('permiso'); } avisar(si ? 'Ya puede enviar plantillas.' : 'Ya no puede enviar plantillas.'); await cargarEmpleados(); });
});
document.addEventListener('change', (ev) => {
  const id = ev.target.dataset?.emppagos; if (!id) return; const i = ev.target, si = i.checked;
  conEmpleado(i, async () => { try { await pedirEmpleado({ empleado: 'pagos', id, si }); } catch (e) { i.checked = !si; throw e; } avisar(si ? 'Ya puede confirmar pagos.' : 'Ahora solo ve los pagos.'); await cargarEmpleados(); });
});
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-emp]'); if (!b) return;
  const q = b.dataset.emp, id = b.dataset.id, e = EM.lista?.find((x) => x.id === id);
  if (q === 'listo') { EM.codigo = null; cargarEmpleados(); }
  if (q === 'copiar') navigator.clipboard.writeText(`Hola, ${EM.codigo.nombre}. Para atender el WhatsApp del negocio:\n1. Abre https://${DIRECCION_EMPLEADOS}/registro.html#empleado\n2. Escribe este código: ${EM.codigo.codigo}\nSirve una sola vez y vence en 24 horas.`).then(() => avisar('Copiado. Envíaselo solo a esa persona.'), () => avisar('No se pudo copiar. Escríbelo a mano.', true));
  if (q === 'codigo') conEmpleado(b, async () => { EM.codigo = await pedirEmpleado({ empleado: 'codigo', id }); await cargarEmpleados(); scrollTo(0, 0); });
  if (q === 'quitar') {
    if (b.dataset.seguro) return void conEmpleado(b, async () => { await pedirEmpleado({ empleado: 'quitar', id }); if (EM.codigo?.id === id) EM.codigo = null; avisar(`${e.nombre} ya no puede entrar.`); await cargarEmpleados(); });
    b.dataset.seguro = '1'; b.textContent = `Sí, quitar a ${e.nombre}`; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.seguro; b.textContent = 'Quitar'; } }, 5000);
  }
});
