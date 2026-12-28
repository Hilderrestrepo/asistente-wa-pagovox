// Lista «A quiénes no contesta» en Mi agente.
let ignorados = null, buscaIg = '';
const puedeContactos = 'contacts' in navigator && 'ContactsManager' in window; // Chrome en Android
async function cargarIgnorados() {
  const { data, error } = await cliente.from('ignorados').select('telefono,nombre').eq('agente_id', agente.id).limit(1000);
  if (error) { console.error(error); document.getElementById('zonaIgnorados').innerHTML = '<p class="error">No se pudo cargar la lista. Recarga la página.</p>'; return; }
  ignorados = data.sort((a, b) => (a.nombre || 'zzz').localeCompare(b.nombre || 'zzz', 'es', { sensitivity: 'base' }));
  pintarIgnorados();
}
function pintarIgnorados() {
  document.getElementById('zonaIgnorados').innerHTML = `<form id="formIgnorado">
      ${puedeContactos ? '<button type="button" id="deContactos" style="margin-top:0">Escoger de mis contactos</button><p class="sub" style="margin-top:14px">O escribe uno:</p>' : ''}
      <div class="filtros"><div><label for="igNombre">Nombre</label><input id="igNombre" maxlength="80" autocomplete="off" placeholder="Mamá"></div><div><label for="igTel">Celular</label><input id="igTel" type="tel" autocomplete="off" placeholder="300 123 4567"></div></div>
      <button type="submit"${puedeContactos ? ' class="claro"' : ''}>Agregar</button></form><div id="mensajeIgnorados" class="mensaje" role="status"></div>
    <h2 style="margin-top:22px">${ignorados.length ? `${ignorados.length.toLocaleString('es-CO')} en la lista` : 'La lista está vacía'}</h2>
    <p class="sub" style="margin-top:6px">Sus mensajes no se guardan aquí, no suenan en el timbre y no gastan tu plan. Siguen en tu WhatsApp como siempre.</p>
    ${ignorados.length > 8 ? `<label for="buscaIgnorado">Buscar</label><input id="buscaIgnorado" type="search" placeholder="Nombre o celular" value="${escapar(buscaIg)}">` : ''}<div id="filasIgnorados" class="catalogo"></div>`;
  filasIg();
}
function filasIg() {
  const q = plano(buscaIg).trim(), n = q.replace(/\D/g, '');
  const l = ignorados.filter((x) => !q || plano(x.nombre).includes(q) || (n && x.telefono.includes(n)));
  document.getElementById('filasIgnorados').innerHTML = l.map((x) => `<div class="prod fila-memoria"><span><b>${escapar(x.nombre || telBonito(x.telefono))}</b>${x.nombre ? `<span class="sub corta2">${escapar(telBonito(x.telefono))}</span>` : ''}</span><button type="button" class="texto" data-quitarig="${x.telefono}" aria-label="Quitar a ${escapar(x.nombre || telBonito(x.telefono))}">Quitar</button></div>`).join('') || (ignorados.length ? '<p class="sub">Nadie coincide.</p>' : '');
}
async function agregarIgnorados(xs, malos = 0) {
  const ya = new Set(ignorados.map((x) => x.telefono)), nuevos = [...new Map(xs.filter((x) => !ya.has(x.telefono)).map((x) => [x.telefono, x])).values()];
  if (nuevos.length) {
    const { error } = await guardarIgnorados(nuevos);
    if (error) { console.error(error); return mostrar('mensajeIgnorados', 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.', 'error'); }
    await cargarIgnorados();
  }
  mostrar('mensajeIgnorados', (nuevos.length ? (nuevos.length === 1 ? 'Agregado. El bot no le contesta.' : `${nuevos.length} agregados. El bot no les contesta.`) : 'Ya estaba en la lista.') + (malos ? ` ${malos === 1 ? '1 contacto no tenía' : malos + ' contactos no tenían'} un celular válido.` : ''), 'ok');
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'formIgnorado') return;
  e.preventDefault();
  const telefono = telLimpio($('#igTel').value), nombre = $('#igNombre').value.trim();
  if (!/^\d{8,15}$/.test(telefono)) return mostrar('mensajeIgnorados', 'Revisa el celular. Ejemplo: 300 123 4567.', 'error');
  agregarIgnorados([{ telefono, nombre }]);
});
document.addEventListener('input', (e) => { if (e.target.id === 'buscaIgnorado') { buscaIg = e.target.value; filasIg(); } });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('#deContactos,[data-quitarig]'); if (!b) return;
  if (b.id === 'deContactos') {
    let cs = []; try { cs = await navigator.contacts.select(['name', 'tel'], { multiple: true }); } catch (x) { console.error(x); return mostrar('mensajeIgnorados', 'No se pudieron abrir tus contactos. Escribe el número.', 'error'); }
    if (!cs.length) return;
    const xs = []; let malos = 0;
    for (const c of cs) { const t = [...new Set((c.tel || []).map(telLimpio).filter((x) => /^\d{8,15}$/.test(x)))]; if (!t.length) malos++; t.forEach((telefono) => xs.push({ telefono, nombre: c.name?.[0] || '' })); }
    return agregarIgnorados(xs, malos);
  }
  const x = ignorados.find((i) => i.telefono === b.dataset.quitarig); b.disabled = true;
  const { data, error } = await quitarIgnorado(x.telefono);
  if (error || !data?.length) { console.error(error); b.disabled = false; return mostrar('mensajeIgnorados', 'No se pudo quitar. Inténtalo otra vez.', 'error'); }
  await cargarIgnorados(); mostrar('mensajeIgnorados', `El bot vuelve a contestarle a ${x.nombre || telBonito(x.telefono)}.`, 'ok');
});
