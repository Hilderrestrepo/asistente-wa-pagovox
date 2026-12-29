// Avisos por voz de PagoVox: una casilla por cada PC y celular. La misma que el interruptor dentro de PagoVox.
const AV = { pintado: '', ocupado: false, msg: '', clase: '' };
const PRUEBA_MS = 3 * 60000;
const vistoHace = (f) => (Date.now() - new Date(f) < 15 * 60000 ? 'Conectado' : 'Visto ' + cuando(f));

async function cargarAvisos() {
  const z = $('#zonaAvisos');
  if (!z || !cliente || !T.agente || AV.ocupado || z.offsetParent === null) return;
  if (z.contains(document.activeElement) && ['text', 'select-one'].includes(document.activeElement.type)) return;
  const r = await cliente.rpc('tengo_avisos', { p_agente: T.agente.id });
  if (r.error || !r.data) { z.innerHTML = ''; AV.pintado = ''; return; }
  const { data, error } = await cliente.from('avisos_equipos').select('licencia,equipo,canal,nombre,encendido,visto_en').gte('visto_en', new Date(Date.now() - 45 * 864e5).toISOString()).order('canal', { ascending: false }).order('nombre');
  if (error) return console.error(error);
  const a = await cliente.from('agentes').select('avisos_cada,avisos_prueba_en').eq('id', T.agente.id).single();
  if (a.error) return console.error(a.error);
  const probando = Date.now() - new Date(a.data.avisos_prueba_en || 0) < PRUEBA_MS;
  const cada = `<label class="repetir-aviso">Repetir el aviso cada <select id="avisosCada">${[1, 2, 5].map((n) => `<option value="${n}"${n === a.data.avisos_cada ? ' selected' : ''}>${n} ${n === 1 ? 'minuto' : 'minutos'}</option>`).join('')}</select></label><p class="sub">Se repite hasta que marques el cliente como atendido, máximo una hora.</p>`;
  const prueba = `<p><button type="button" id="probarAvisos" data-parar="${probando ? 1 : ''}">${probando ? 'Detener la prueba' : 'Probar el aviso'}</button></p><p class="sub">${probando ? 'Prueba en curso: debe oírse «El cliente de prueba solicita asesor». Se apaga sola a los 3 minutos.' : 'Suena en los equipos marcados, en menos de un minuto. No suena si PagoVox está en horario de descanso.'}</p>`;
  const filas = data.map((d) => `<div class="equipo-aviso"><label class="marca-disp"><input type="checkbox" data-aviso="${d.licencia}:${d.equipo}"${d.encendido ? ' checked' : ''}> <b>${escapar(d.nombre)}</b></label><span class="sub">${d.canal === 'pc' ? 'PC' : 'Celular'}. ${vistoHace(d.visto_en)}</span><button type="button" class="texto" data-nombrar="${d.licencia}:${d.equipo}" data-actual="${escapar(d.nombre)}">Cambiar nombre</button></div>`).join('');
  const html = `<h2>Avisos por voz en PagoVox</h2><p class="sub">PagoVox dice en voz alta «El cliente … solicita asesor» en los equipos que marques.</p>${filas || '<p class="nota">Todavía no aparece ningún equipo. Actualiza PagoVox y ábrelo; aparece aquí en un momento.</p>'}${cada}${prueba}<div id="mensajeAvisos" class="mensaje ${AV.clase}" role="status">${AV.msg}</div>`;
  if (html !== AV.pintado) { z.innerHTML = AV.pintado = html; }
}

function decirAvisos(texto, bien) {
  AV.msg = texto; AV.clase = bien ? 'ok' : 'error'; AV.pintado = '';
  setTimeout(() => { AV.msg = AV.clase = ''; }, 6000);
}

async function cambiarAviso(cambios, texto) {
  AV.ocupado = true;
  const { data, error } = await cliente.from('agentes').update(cambios).eq('id', T.agente.id).select('id');
  AV.ocupado = false;
  const bien = !error && data?.length;
  decirAvisos(bien ? texto : 'No se pudo guardar. Inténtalo otra vez.', bien);
  document.activeElement?.blur();
  await cargarAvisos();
}

async function cambiarEquipo(clave, cambios) {
  const [licencia, equipo] = clave.split(':');
  AV.ocupado = true;
  const { data, error } = await cliente.from('avisos_equipos').update(cambios).eq('licencia', Number(licencia)).eq('equipo', equipo).select('equipo');
  AV.ocupado = false;
  const bien = !error && data?.length;
  decirAvisos(bien ? 'Guardado.' : 'No se pudo guardar. Inténtalo otra vez.', bien);
  await cargarAvisos();
}

document.addEventListener('change', (e) => {
  const c = e.target.dataset?.aviso; if (c) cambiarEquipo(c, { encendido: e.target.checked });
  if (e.target.id === 'avisosCada') cambiarAviso({ avisos_cada: Number(e.target.value) }, 'Guardado.');
});
document.addEventListener('click', (e) => {
  const p = e.target.closest('#probarAvisos');
  if (p) return p.dataset.parar ? cambiarAviso({ avisos_prueba_en: null }, 'Prueba detenida.') : cambiarAviso({ avisos_prueba_en: new Date().toISOString() }, 'Prueba enviada.');
  const b = e.target.closest('[data-nombrar]'); if (!b) return;
  const nombre = prompt('Nombre de este equipo (por ejemplo, Caja 1)', b.dataset.actual)?.trim().slice(0, 40);
  if (nombre) cambiarEquipo(b.dataset.nombrar, { nombre });
});
window.addEventListener('hashchange', () => setTimeout(cargarAvisos, 50));
setInterval(() => { if (!document.hidden) cargarAvisos(); }, 5000);
