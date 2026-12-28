// Guías y horario de Mi agente.
const DIAS_SEM = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo'], ['f', 'Festivos']];
let horario = null;
async function cargarHorario() {
  const { data, error } = await cliente.from('horarios').select('*').eq('agente_id', agente.id).limit(1);
  if (error) { console.error(error); $('#zonaHorario').innerHTML = $('#zonaSeguimiento').innerHTML = '<p class="error">No se pudo cargar. Recarga la página.</p>'; return; }
  pintarSeguimiento(data[0]);
  horario = data[0] || { semana: TIPOS_NEGOCIO.tienda.semana, festivo: null, excepciones: {}, dias_cotizacion: 7 };
  $('#zonaHorario').innerHTML = `${data[0]?.revisado ? '' : '<p class="nota" style="margin-bottom:12px"><b>Este horario es de ejemplo.</b> Cámbialo si hace falta y toca Guardar.</p>'}<form id="formHorario">${DIAS_SEM.map(([k, n]) => {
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
  const { data, error } = await cliente.from('horarios').upsert({ agente_id: agente.id, semana, festivo, excepciones: horario.excepciones || {}, dias_cotizacion: horario.dias_cotizacion || 7, revisado: true }).select('*');
  b.disabled = false;
  if (error || !data?.length) { console.error(error); return mostrar('mensajeHorario', 'No se pudo guardar. Inténtalo otra vez.', 'error'); }
  horario = data[0]; pintarSeguimiento(horario); mostrar('mensajeHorario', 'Horario guardado. El bot ya lo usa.', 'ok');
});

// Seguimiento de cotizaciones sin respuesta.
const HORAS_SEG = [1, 2, 3, 4, 6, 8, 12];
function pintarSeguimiento(h) {
  const z = $('#zonaSeguimiento');
  if (!h) { z.innerHTML = '<p class="nota">Primero guarda tu <a href="#horario">horario</a>. El bot solo hace seguimiento cuando están abiertos.</p>'; return; }
  const horas = HORAS_SEG.includes(h.seguimiento_horas) ? HORAS_SEG : [...HORAS_SEG, h.seguimiento_horas].sort((a, b) => a - b);
  z.innerHTML = `<form id="formSeguimiento">
    <label class="marca-disp"><input type="checkbox" id="segActivo"${h.seguimiento_activo ? ' checked' : ''}> Hacer seguimiento a las cotizaciones</label>
    <div id="segOpciones"${h.seguimiento_activo ? '' : ' hidden'}>
      <div class="filtros"><div><label for="segHoras">Escribirle si pasan</label><select id="segHoras">${horas.map((n) => `<option value="${n}"${n === h.seguimiento_horas ? ' selected' : ''}>${n} ${n === 1 ? 'hora' : 'horas'} sin respuesta</option>`).join('')}</select></div>
      <div><label for="segVeces">Cuántas veces</label><select id="segVeces">${[[1, 'Una vez'], [2, 'Hasta 2 veces'], [3, 'Hasta 3 veces']].map(([n, t]) => `<option value="${n}"${n === h.seguimiento_veces ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <p class="sub" id="segResumen" style="margin-top:12px"></p>
      <p style="margin-top:16px"><b>Así le llega al cliente</b></p>
      <div class="glo bot">¡Hola, Marta! 😊 Quedó pendiente tu cotización por <b>$45.000</b>:<br>• [2] ${escapar(ejemploProducto())}<br><br>¿La confirmamos o quieres cambiar algo?</div>
    </div>
    <button type="submit">Guardar seguimiento</button><div id="mensajeSeguimiento" class="mensaje" role="status"></div></form>
    <details class="guia"><summary>¿Cuándo no le escribe?</summary><ul><li>Si está cerrado según tu horario. Espera a que abras.</li><li>Si ya envió un comprobante de pago o el pedido ya se cobró.</li><li>Si pidió hablar con una persona o tú estás atendiendo ese chat.</li><li>Si dijo que no, o que avisa después.</li><li>Si dijo que paga al recibir o en caja, o que pasa a recoger.</li><li>Si pasaron casi 24 horas desde su último mensaje. Ahí WhatsApp ya no lo permite y toca enviar una <a href="panel.html#plantillas">plantilla</a>.</li></ul></details>`;
  resumirSeguimiento();
}
const ejemploProducto = () => (typeof grupos !== 'undefined' && grupos[0]?.nombre) || 'Tu producto';
function resumirSeguimiento() {
  const h = Number($('#segHoras').value), v = Number($('#segVeces').value), t = `${h} ${h === 1 ? 'hora' : 'horas'}`;
  $('#segResumen').textContent = v === 1 ? `El bot le escribe una sola vez, ${t} después del último mensaje, dentro de tu horario.`
    : `El bot le escribe a las ${t}. Si sigue sin contestar, vuelve a escribirle cada ${t}, máximo ${v} veces y dentro de tu horario.` + (h * v >= 23 ? ' Con tantas horas, es posible que no alcance a enviar todas antes de las 24 horas que permite WhatsApp.' : '');
}
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'segActivo') $('#segOpciones').hidden = !ev.target.checked;
  if (['segHoras', 'segVeces'].includes(ev.target.id)) resumirSeguimiento();
});
document.addEventListener('submit', async (ev) => {
  if (ev.target.id !== 'formSeguimiento') return;
  ev.preventDefault();
  const b = ev.target.querySelector('[type=submit]'); b.disabled = true;
  const { data, error } = await cliente.from('horarios').update({ seguimiento_activo: $('#segActivo').checked, seguimiento_horas: Number($('#segHoras').value), seguimiento_veces: Number($('#segVeces').value) }).eq('agente_id', agente.id).select('*');
  b.disabled = false;
  if (error || !data?.length) { console.error(error); return mostrar('mensajeSeguimiento', 'No se pudo guardar. Inténtalo otra vez.', 'error'); }
  horario = data[0]; mostrar('mensajeSeguimiento', horario.seguimiento_activo ? 'Seguimiento guardado.' : 'Seguimiento apagado.', 'ok');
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
