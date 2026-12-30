// «Saludos» dentro de Mis frases en audio: secciones por ocasión, con precargados que no se borran y los propios del negocio.
let SALUDOS = null, SALUDO_NUEVO = null; // el recién creado, para mostrar dónde quedó
const BORRADOR_SALUDO = {}; // textos sin guardar, para no perderlos al repintar
const OCASIONES = [['dias', 'Buenos días'], ['tardes', 'Buenas tardes'], ['noches', 'Buenas noches'], ['hola', 'Hola']];

async function cargarSaludos(cambio = null) {
  const { data, error } = await cliente.rpc('mis_saludos', { p_cambio: cambio });
  if (error) throw error;
  SALUDOS = data; pintarSaludos(); return data;
}
function tarjetaSaludo(s) {
  const edita = s.propio || SALUDOS.admin, texto = BORRADOR_SALUDO[s.id] ?? s.texto, cambio = texto.trim() !== s.texto;
  const [color, estado] = !s.grabada || cambio ? ['ocre', 'Falta oírlo'] : s.aprobada ? ['verde', 'Aprobado'] : ['ocre', 'Falta aprobarlo'];
  const encabezado = `<p class="fuerte ${color}">${estado}<span class="sub"> · ${s.como_estas ? 'cuando preguntan «¿cómo estás?»' : 'saludo solo'} · ${s.propio ? 'tuyo' : 'precargado'}</span></p>`;
  const recien = s.id === SALUDO_NUEVO && !s.aprobada;
  return `<form class="prod${recien ? ' saludo-nuevo' : ''}" data-saludo="${s.id}">${recien ? '<p class="fuerte verde">Quedó guardado aquí. Óyelo y toca Aprobar.</p>' : ''}${encabezado}
    ${edita ? `<label class="oculto" for="sa_${s.id}">Lo que dice</label><textarea id="sa_${s.id}" name="texto" maxlength="200" rows="2">${escapar(texto)}</textarea>` : `<p>${escapar(s.texto)}</p>`}
    <div class="botones"><button type="submit" class="claro">Oír</button>${edita && s.grabada && !s.aprobada && !cambio ? '<button type="button" data-saludoaccion="aprobar">Aprobar</button>' : ''}${edita && s.aprobada ? '<button type="button" class="claro" data-saludoaccion="pausar">Dejar de enviar</button>' : ''}${s.propio ? '<button type="button" class="claro rojo" data-saludoaccion="borrar">Borrar</button>' : ''}</div>
    <p class="mensaje" role="status"></p></form>`;
}
function pintarSaludos() {
  const z = document.getElementById('zonaSaludos'); if (!z) return;
  if (!SALUDOS) { z.innerHTML = ''; return; }
  const abiertas = new Set([...z.querySelectorAll('details[open]')].map((d) => d.dataset.ocasion)), b = BORRADOR_SALUDO.nuevo ?? {};
  z.innerHTML = `<div class="tarjeta" style="padding:16px"><div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start"><div><h2 style="margin:0">Saludos</h2>
      <p class="sub">El bot contesta en audio con el mismo saludo del cliente. Si solo dicen «hola», usa la hora.</p></div>
      <label class="interruptor"><input type="checkbox" id="saludosActivos"${SALUDOS.activo ? ' checked' : ''}><span>${SALUDOS.activo ? 'Prendido' : 'Apagado'}</span></label></div>
    <form id="saludoNuevo"><label for="sn_texto">Crear un saludo</label><textarea id="sn_texto" name="texto" maxlength="200" rows="2" placeholder="¡Buenos días! Bienvenido, ¿qué necesita?">${escapar(b.texto ?? '')}</textarea>
      <label for="sn_seccion">Para cuando digan</label><select id="sn_seccion" name="seccion">${OCASIONES.map(([k, t]) => `<option value="${k}"${b.seccion === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <label class="opcion"><input type="checkbox" name="como_estas"${b.como_estas ? ' checked' : ''}><span>También preguntan «¿cómo estás?»</span></label>
      <div class="botones"><button type="submit">Crear</button></div><p class="mensaje" role="status"></p></form>
    ${OCASIONES.map(([k, t]) => { const l = SALUDOS.saludos.filter((s) => s.seccion === k), listos = l.filter((s) => s.aprobada).length;
      return `<details class="guia" data-ocasion="${k}"${abiertas.has(k) ? ' open' : ''}><summary>${t} (${listos} de ${l.length} aprobados)</summary>${l.map(tarjetaSaludo).join('') || '<p class="sub">Todavía no hay saludos aquí.</p>'}</details>`; }).join('')}
    <p class="sub">Los precargados no se borran. Si apruebas uno tuyo, el bot usa el tuyo en esa ocasión.</p></div>`;
}
async function sonarSaludo(datos) {
  const x = await pedirAudio({ accion: 'grabar_saludo', ...datos });
  sonidoFrase.src = `data:${x.mime};base64,${x.audio}`;
}
const tocarSaludo = () => sonidoFrase.play().catch(() => avisar('Ya quedó grabado. Toca Oír otra vez para escucharlo.'));

document.addEventListener('input', (e) => {
  const nuevo = e.target.closest?.('#saludoNuevo'), f = e.target.closest?.('[data-saludo]');
  if (nuevo) { const c = nuevo.elements; BORRADOR_SALUDO.nuevo = { texto: c.texto.value, seccion: c.seccion.value, como_estas: c.como_estas.checked }; }
  if (f && e.target.name === 'texto') { BORRADOR_SALUDO[f.dataset.saludo] = e.target.value; f.querySelector('[data-saludoaccion=aprobar]')?.remove(); } // primero hay que oír el cambio
});
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'saludosActivos') return;
  const si = e.target.checked; e.target.disabled = true;
  try { await cargarSaludos({ accion: 'activar', si }); avisar(si ? 'Listo. El bot saluda con los audios aprobados.' : 'Listo. Saludos en audio apagados.'); }
  catch (x) { console.error(x); pintarSaludos(); avisar('No se pudo guardar. Revisa tu internet.', true); }
});
document.addEventListener('submit', (e) => {
  const id = e.target.dataset?.saludo, nuevo = e.target.id === 'saludoNuevo'; if (!id && !nuevo) return;
  e.preventDefault();
  const c = e.target.elements;
  const datos = nuevo ? { texto: c.texto.value, seccion: c.seccion.value, como_estas: c.como_estas.checked } : { id, texto: c.texto?.value ?? SALUDOS.saludos.find((s) => s.id === id).texto };
  conFrase(e.target.querySelector('[type=submit]'), e.target.querySelector('.mensaje'), 'Preparando el audio…', async () => {
    await sonarSaludo(datos);
    delete BORRADOR_SALUDO[nuevo ? 'nuevo' : id];
    const antes = new Set(SALUDOS.saludos.map((s) => s.id));
    await cargarSaludos();
    if (nuevo) {
      SALUDO_NUEVO = SALUDOS.saludos.find((s) => !antes.has(s.id))?.id ?? null; pintarSaludos();
      document.querySelector(`[data-ocasion=${datos.seccion}]`).open = true;
      document.querySelector('.saludo-nuevo')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    await tocarSaludo();
  });
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-saludoaccion]'); if (!b) return;
  const f = b.closest('[data-saludo]'), que = b.dataset.saludoaccion;
  if (que === 'borrar' && b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = '¿Seguro? Sí, borrar'; return; }
  conFrase(b, f.querySelector('.mensaje'), 'Guardando…', async () => {
    await cargarSaludos({ accion: que, id: f.dataset.saludo });
    avisar({ aprobar: SALUDOS.activo ? 'Aprobado. El bot ya lo puede enviar.' : 'Aprobado. Prende los saludos para que el bot lo envíe.', pausar: 'Listo. Ya no se envía.', borrar: 'Saludo borrado.' }[que]);
  });
});
