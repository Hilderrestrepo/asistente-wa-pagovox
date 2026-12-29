// Avisos por voz de PagoVox: una casilla por cada PC y celular. La misma que el interruptor dentro de PagoVox.
const AV = { pintado: '', ocupado: false };
const vistoHace = (f) => (Date.now() - new Date(f) < 15 * 60000 ? 'Conectado' : 'Visto ' + cuando(f));

async function cargarAvisos() {
  const z = $('#zonaAvisos');
  if (!z || !cliente || !T.agente || AV.ocupado || z.offsetParent === null) return;
  if (z.contains(document.activeElement) && document.activeElement.type === 'text') return;
  const r = await cliente.rpc('tengo_avisos', { p_agente: T.agente.id });
  if (r.error || !r.data) { z.innerHTML = ''; AV.pintado = ''; return; }
  const { data, error } = await cliente.from('avisos_equipos').select('licencia,equipo,canal,nombre,encendido,visto_en').gte('visto_en', new Date(Date.now() - 45 * 864e5).toISOString()).order('canal', { ascending: false }).order('nombre');
  if (error) return console.error(error);
  const filas = data.map((d) => `<div class="equipo-aviso"><label class="marca-disp"><input type="checkbox" data-aviso="${d.licencia}:${d.equipo}"${d.encendido ? ' checked' : ''}> <b>${escapar(d.nombre)}</b></label><span class="sub">${d.canal === 'pc' ? 'PC' : 'Celular'}. ${vistoHace(d.visto_en)}</span><button type="button" class="texto" data-nombrar="${d.licencia}:${d.equipo}" data-actual="${escapar(d.nombre)}">Cambiar nombre</button></div>`).join('');
  const html = `<h2>Avisos por voz en PagoVox</h2><p class="sub">PagoVox dice en voz alta «El cliente … solicita asesor» en los equipos que marques.</p>${filas || '<p class="nota">Todavía no aparece ningún equipo. Actualiza PagoVox y ábrelo; aparece aquí en un momento.</p>'}<div id="mensajeAvisos" class="mensaje" role="status"></div>`;
  if (html !== AV.pintado) { z.innerHTML = AV.pintado = html; }
}

async function cambiarEquipo(clave, cambios) {
  const [licencia, equipo] = clave.split(':');
  AV.ocupado = true;
  const { data, error } = await cliente.from('avisos_equipos').update(cambios).eq('licencia', Number(licencia)).eq('equipo', equipo).select('equipo');
  AV.ocupado = false; AV.pintado = '';
  await cargarAvisos();
  const m = $('#mensajeAvisos'), bien = !error && data?.length;
  if (m) { m.textContent = bien ? 'Guardado.' : 'No se pudo guardar. Inténtalo otra vez.'; m.className = 'mensaje ' + (bien ? 'ok' : 'error'); }
}

document.addEventListener('change', (e) => { const c = e.target.dataset?.aviso; if (c) cambiarEquipo(c, { encendido: e.target.checked }); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nombrar]'); if (!b) return;
  const nombre = prompt('Nombre de este equipo (por ejemplo, Caja 1)', b.dataset.actual)?.trim().slice(0, 40);
  if (nombre) cambiarEquipo(b.dataset.nombrar, { nombre });
});
window.addEventListener('hashchange', () => setTimeout(cargarAvisos, 50));
setInterval(() => { if (!document.hidden) cargarAvisos(); }, 5000);
