// Guías y horario de Mi agente.
const DIAS_SEM = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo'], ['f', 'Festivos']];
let horario = null;
async function cargarHorario() {
  const { data, error } = await cliente.from('horarios').select('*').eq('agente_id', agente.id).limit(1);
  if (error) { console.error(error); $('#zonaHorario').innerHTML = '<p class="error">No se pudo cargar el horario. Recarga la página.</p>'; return; }
  horario = data[0] || { semana: TIPOS_NEGOCIO.tienda.semana, festivo: null, excepciones: {}, dias_cotizacion: 7 };
  $('#zonaHorario').innerHTML = `${data[0] ? '' : '<p class="nota" style="margin-bottom:12px">Todavía no has guardado tu horario. Este es un ejemplo.</p>'}<form id="formHorario">${DIAS_SEM.map(([k, n]) => {
    const r = k === 'f' ? horario.festivo : horario.semana[k];
    return `<div class="dia-hor"><label class="marca-disp"><input type="checkbox" data-dia="${k}"${r ? ' checked' : ''}> ${n}</label><span class="horas"${r ? '' : ' hidden'}><input type="time" data-de="${k}" aria-label="${n}, abre" value="${r?.[0] || '08:00'}"> a <input type="time" data-a="${k}" aria-label="${n}, cierra" value="${r?.[1] || '18:00'}"></span><span class="sub"${r ? ' hidden' : ''}>Cerrado</span></div>`;
  }).join('')}<p class="sub" style="margin-top:12px">Los festivos de Colombia ya están incluidos. Si un día normalmente cierras, sigue cerrado aunque sea festivo.</p><button type="submit">Guardar horario</button><div id="mensajeHorario" class="mensaje" role="status"></div></form>`;
}
document.addEventListener('change', (ev) => {
  const k = ev.target.dataset?.dia; if (k == null) return;
  const f = ev.target.closest('.dia-hor'); f.querySelector('.horas').hidden = !ev.target.checked; f.querySelector('.sub').hidden = ev.target.checked;
});
document.addEventListener('submit', async (ev) => {
  if (ev.target.id !== 'formHorario') return;
  ev.preventDefault();
  const f = ev.target, semana = {}; let festivo = null;
  for (const [k, n] of DIAS_SEM) {
    const abre = f.querySelector(`[data-dia="${k}"]`).checked, de = f.querySelector(`[data-de="${k}"]`).value, a = f.querySelector(`[data-a="${k}"]`).value;
    if (abre && (!de || !a || a <= de)) return mostrar('mensajeHorario', `Revisa ${n.toLowerCase()}: la hora de cierre debe ser después de la de abrir. Si cierras pasada la medianoche, pon 11:59 p. m.`, 'error');
    if (k === 'f') festivo = abre ? [de, a] : null; else semana[k] = abre ? [de, a] : null;
  }
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  const { data, error } = await cliente.from('horarios').upsert({ agente_id: agente.id, semana, festivo, excepciones: horario.excepciones || {}, dias_cotizacion: horario.dias_cotizacion || 7 }).select('*');
  b.disabled = false;
  if (error || !data?.length) { console.error(error); return mostrar('mensajeHorario', 'No se pudo guardar. Inténtalo otra vez.', 'error'); }
  horario = data[0]; mostrar('mensajeHorario', 'Horario guardado. El bot ya lo usa.', 'ok');
});

// Avisos de lo que falta por llenar y de los productos de ejemplo.
function pintarFaltantes() {
  const n = memorias.filter((m) => faltantes(m.contenido)).length;
  $('#guiaMemorias').innerHTML = n ? `<p class="nota"><b>${n === 1 ? 'Falta completar 1 tema.' : `Faltan completar ${n} temas.`}</b> Toca Editar y cambia lo que está entre [corchetes] por tus datos. Mientras tanto, el bot no lo dice ni lo inventa.</p>` : '';
}
const ejemplosCargados = () => grupos.flatMap((g) => g.ps).filter((p) => p.categoria_oficial === EJEMPLO);
function pintarEjemplos() {
  const n = ejemplosCargados().length;
  $('#guiaProductos').innerHTML = n ? `<div class="nota"><b>Tienes ${n} ${n === 1 ? 'producto' : 'productos'} de ejemplo</b><p>Sirven para probar el bot. Cuando agregues los tuyos, bórralos para que no se los ofrezca a tus clientes.</p><button type="button" class="claro" data-borrarejemplos>Borrar los de ejemplo</button></div>` : '';
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if ('borrarejemplos' in b.dataset) {
    if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = 'Sí, borrarlos'; b.className = 'no'; return; }
    b.disabled = true;
    const ids = ejemplosCargados().map((p) => p.id), r = await cliente.from('productos').delete().in('id', ids).select('id');
    if (r.error) { console.error(r.error); avisar('No se pudieron borrar. Inténtalo otra vez.', true); } else avisar('Productos de ejemplo borrados.');
    cargarProductos();
  }
  if (b.id === 'usarEjemplo') {
    const t = $('#tipoEjemplo').value; if (!t) return mostrar('mensajeAgente', 'Escoge primero el tipo de negocio.', 'error');
    $('#prompt').value = instruccionesDe(t); $('#estilo').value = ESTILO_BASE;
    mostrar('mensajeAgente', 'Puse el texto de ejemplo. Revísalo y toca Guardar. Si no guardas, no cambia nada.', 'ok');
  }
});
