// Avisos por voz de PagoVox: una casilla por cada PC y celular. La misma que el interruptor dentro de PagoVox.
const AV = { pintado: '', ocupado: false, msg: '', clase: '' };
const PRUEBA_MS = 3 * 60000;
const vistoHace = (f) => (Date.now() - new Date(f) < 15 * 60000 ? 'Conectado' : 'Visto ' + cuando(f));

// Aviso por cada pedido de la tienda en línea. Cada tienda manda un mensaje distinto: el negocio escribe la frase que siempre trae.
const PED = { datos: null, ocupado: false }, CAMPOS_PED = 'avisos_pedidos,avisos_pedidos_horario,frase_pedido';
async function cargarPedidos() {
  const z = $('#zonaPedidos');
  if (!z || !cliente || !T.agente || PED.ocupado || z.offsetParent === null || document.activeElement?.id === 'frasePedido') return;
  const { data, error } = await cliente.from('agentes').select(CAMPOS_PED).eq('id', T.agente.id).single();
  if (error) return console.error(error);
  const igual = JSON.stringify(data) === JSON.stringify(PED.datos) && z.innerHTML; PED.datos = data; if (!igual) pintarPedidos();
}
function pintarPedidos(texto = '', bien = true, escrito = PED.datos.frase_pedido || '') {
  const p = PED.datos, falta = p.avisos_pedidos && !p.frase_pedido;
  $('#zonaPedidos').innerHTML = `<div class="fila-pedidos"><div><h2>Avisarme cada pedido de la tienda</h2><p class="sub">Suena cuando un cliente te manda por WhatsApp la compra que hizo en tu tienda en línea. Deja de sonar cuando le escribes.</p></div>
    <label class="interruptor"><input type="checkbox" id="avisosPedidos"${p.avisos_pedidos ? ' checked' : ''}><span>${p.avisos_pedidos ? 'Prendido' : 'Apagado'}</span></label></div>
    ${p.avisos_pedidos ? `<form id="formFrasePedido">${falta ? '<p class="nota">Falta escribir la frase. Mientras tanto no suena.</p>' : ''}<label for="frasePedido">¿Qué dice el mensaje cuando llega un pedido?</label>
      <input id="frasePedido" maxlength="160" autocomplete="off" placeholder="Acabo de realizar una compra en tu tienda en línea" value="${escapar(escrito)}">
      <p class="sub">Copia la parte del mensaje de tu tienda que siempre es igual, sin el número del pedido ni los productos.</p>
      <button type="submit">Guardar frase</button></form>
      <label class="marca-disp"><input type="checkbox" id="avisosPedidosHorario"${p.avisos_pedidos_horario ? ' checked' : ''}> Que suene solo en mi horario</label><p class="sub">Los que lleguen fuera de horario quedan en pantalla, sin sonar.</p>` : ''}
    <div class="mensaje ${bien ? 'ok' : 'error'}" role="status">${texto}</div>`;
}
async function guardarPedidos(cambios, aviso) {
  PED.ocupado = true;
  const { data, error } = await cliente.from('agentes').update(cambios).eq('id', T.agente.id).select(CAMPOS_PED);
  PED.ocupado = false;
  const bien = !error && data?.length; if (bien) PED.datos = data[0]; else console.error(error);
  pintarPedidos(bien ? aviso : 'No se pudo guardar. Inténtalo otra vez.', bien, bien ? undefined : cambios.frase_pedido);
}
// Por qué una frase no serviría para reconocer los pedidos.
function fallaFrase(t) {
  const f = t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (/\d/.test(f)) return 'Quita los números: el del pedido cambia cada vez y no volvería a sonar.';
  if (f.length < 10 || f.split(' ').length < 3) return 'Escribe una parte más larga, de tres palabras o más. Si es muy corta, sonaría con mensajes que no son pedidos.';
  return '';
}
document.addEventListener('change', (e) => {
  const campo = { avisosPedidos: 'avisos_pedidos', avisosPedidosHorario: 'avisos_pedidos_horario' }[e.target.id]; if (!campo) return;
  e.target.disabled = true; guardarPedidos({ [campo]: e.target.checked }, 'Guardado.');
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'formFrasePedido') return;
  e.preventDefault();
  const t = $('#frasePedido').value.replace(/\s+/g, ' ').trim(), falla = fallaFrase(t);
  if (falla) return pintarPedidos(falla, false, t);
  e.target.querySelector('button').disabled = true; $('#frasePedido').blur(); guardarPedidos({ frase_pedido: t }, 'Guardado. Suena cuando un mensaje traiga esa frase.');
});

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
window.addEventListener('hashchange', () => setTimeout(() => { cargarAvisos(); cargarPedidos(); }, 50));
setInterval(() => { if (!document.hidden) { cargarAvisos(); cargarPedidos(); } }, 5000);
