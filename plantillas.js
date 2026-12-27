// Plantillas de WhatsApp: ver, crear, borrar y enviar. Meta las guarda; aquí no se escribe ninguna clave.
const P = { lista: null, error: '', cargando: false, prueba: false, filtro: '', envio: null };
const ESTADOS = { APPROVED: ['Lista para enviar', 'verde'], PENDING: ['En revisión de Meta', 'ocre'], IN_APPEAL: ['En revisión de Meta', 'ocre'], REJECTED: ['Meta la rechazó', 'rojo'], PAUSED: ['Pausada por Meta', 'rojo'], DISABLED: ['Desactivada por Meta', 'rojo'], PENDING_DELETION: ['Borrándose', ''] };
const grupoPl = (p) => p.estado === 'APPROVED' ? 'listas' : /^(PENDING|IN_APPEAL)$/.test(p.estado) ? 'revision' : 'no';
const TIPOS = { UTILITY: 'Utilidad', MARKETING: 'Marketing', AUTHENTICATION: 'Verificación' };
const tituloPl = (n) => { const t = n.replace(/_/g, ' '); return t[0].toUpperCase() + t.slice(1); };
const nombrePl = (t) => plano(t).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
const conDatos = (t, v) => escapar(t).replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, k) => `<mark>${escapar(v?.[k] || (/^\d+$/.test(k) ? 'dato ' + k : k.replace(/_/g, ' ')))}</mark>`);
const globo = (p, v) => `<div class="globo">${p.titulo ? `<b>${escapar(p.titulo)}</b>` : ''}<div>${conDatos(p.texto, v)}</div>${p.pie ? `<small>${escapar(p.pie)}</small>` : ''}${p.botones.map((b) => `<span class="boton-wa">${escapar(b)}</span>`).join('')}</div>`;

async function servidorPl(cuerpo) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/plantillas', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('plantillas'), { amable: j.error });
  return j;
}
async function cargarPlantillas() {
  if (P.cargando) return;
  P.cargando = true; P.error = '';
  try { const j = await servidorPl({ accion: 'listar' }); P.lista = j.plantillas; P.prueba = j.prueba; }
  catch (e) { console.error(e); P.error = e.amable || 'No se pudieron traer las plantillas. Revisa tu internet.'; }
  P.cargando = false;
  if (E.sec === 'plantillas' && !ventana.open) pintar();
}

function verPlantillas() {
  if (!E.agente.phone_number_id) return '<div class="hoja pila"><h1>Plantillas</h1><section class="tarjeta"><p class="vacio"><b>Primero conecta tu WhatsApp</b>Las plantillas quedan guardadas en tu cuenta de WhatsApp. Conéctalo en <a href="configuracion.html">Mi agente</a>.</p></section></div>';
  if (!P.lista && !P.error) cargarPlantillas();
  const l = P.lista || [], n = (g) => l.filter((p) => grupoPl(p) === g).length;
  const ver = l.filter((p) => !E.f.plantillas || grupoPl(p) === E.f.plantillas);
  const tarjeta = (p) => { const [t, col] = ESTADOS[p.estado] || [p.estado, '']; return `<article class="tarjeta plantilla"><header><h2>${escapar(tituloPl(p.nombre))}</h2><p class="fuerte ${col}">${t}</p><p class="sub">${TIPOS[p.tipo] || escapar(p.tipo)}, ${escapar({ es: 'Español', en: 'Inglés' }[p.idioma.split('_')[0]] || p.idioma)}</p></header>${globo(p)}
    ${p.rechazo ? `<p class="sub">Motivo de Meta: ${escapar(p.rechazo.replace(/_/g, ' ').toLowerCase())}</p>` : ''}${p.estado === 'APPROVED' && !p.enviable ? `<p class="sub">${escapar(p.motivo)}</p>` : ''}
    <div class="botones">${p.estado === 'APPROVED' && p.enviable ? `<button type="button" data-plenviar="${escapar(p.id)}">Enviar</button>` : ''}<button type="button" class="texto rojo" data-plborrar="${escapar(p.id)}">Borrar</button></div></article>`; };
  return `<div class="hoja pila"><header class="cabeza"><div><h1>Plantillas</h1><p class="sub" style="margin-top:6px">Sirven para escribirle a un cliente cuando pasaron más de 24 horas desde su último mensaje. Meta las revisa antes de poder usarlas.</p></div><button type="button" data-plnueva>Crear plantilla</button></header>
    ${P.prueba ? '<p class="nota">Estas son las del número de prueba de Meta. Cuando conectes tu WhatsApp verás las de tu cuenta.</p>' : ''}
    ${P.error ? `<section class="tarjeta"><p class="vacio"><b>No se pudieron cargar</b>${escapar(P.error)}</p></section>` : ''}
    ${P.lista ? `<div class="cabeza">${fichas('plantillas', E.f.plantillas, [['', 'Todas', l.length], ['listas', 'Listas', n('listas')], ['revision', 'En revisión', n('revision')], ['no', 'Con problemas', n('no')]], 'Estado de las plantillas')}<button type="button" class="texto" data-plact>Actualizar</button></div>` : P.error ? '<button type="button" class="claro" data-plact style="align-self:flex-start">Intentar otra vez</button>' : '<p class="vacio">Cargando plantillas…</p>'}
    ${ver.length ? `<div class="rejilla">${ver.map(tarjeta).join('')}</div>` : P.lista ? `<section class="tarjeta"><p class="vacio">${l.length ? 'No hay plantillas con ese filtro.' : '<b>Todavía no tienes plantillas</b>Crea la primera, por ejemplo un recordatorio de cobro.'}</p></section>` : ''}</div>`;
}

const errorPl = (t) => { const m = $('#errorPl'); m.textContent = t || ''; if (t) m.scrollIntoView({ block: 'nearest' }); };
const abrirPl = (html) => { ventana.className = 'editar'; ventana.innerHTML = html; if (!ventana.open) ventana.showModal(); ventana.scrollTop = 0; };
ventana.addEventListener('close', () => { ventana.className = ''; if (E.agente) { ultimo = ''; pintar(); } });
// Mientras trabaja, el botón queda quieto para no enviar dos veces.
async function trabajarPl(boton, texto, tarea) {
  if (P.ocupado) return;
  P.ocupado = true; const antes = boton.textContent; boton.disabled = true; boton.textContent = texto; errorPl('');
  try { await tarea(); }
  catch (e) { console.error(e); if ($('#errorPl')) errorPl(e.amable || 'No hubo respuesta. Antes de repetir, revisa si ya quedó hecho.'); boton.disabled = false; boton.textContent = antes; }
  P.ocupado = false;
}

// Crear
const EJEMPLOS = [
  ['Recordatorio de cobro', 'UTILITY', 'Hola {{1}}, te recordamos que tienes un saldo pendiente de {{2}} con nosotros. Si ya pagaste, envíanos el comprobante por aquí.', ['Marta', '$68.500'], ['Ya pagué', 'Pago hoy']],
  ['Pedido en camino', 'UTILITY', 'Hola {{1}}, tu pedido {{2}} ya va en camino. Cualquier duda, respóndenos por este chat.', ['Marta', '1001'], []],
  ['Oferta de la semana', 'MARKETING', 'Hola {{1}}, esta semana tenemos {{2}} en oferta. ¿Quieres que te apartemos tu pedido?', ['Marta', 'Detodito X12 a $26.400'], ['Sí, quiero', 'No, gracias']],
];
function crearPl() {
  abrirPl(`<form id="formPl"><h2>Crear plantilla</h2><p class="sub" style="margin-top:6px">Empieza con un ejemplo o escribe la tuya.</p><div class="fichas">${EJEMPLOS.map((e, i) => `<button type="button" data-plejemplo="${i}">${e[0]}</button>`).join('')}</div>
    <label for="plNombre">Nombre</label><input id="plNombre" maxlength="60" autocomplete="off" placeholder="Recordatorio de cobro"><p class="sub">Solo lo ves tú.</p>
    <fieldset><legend>¿Para qué es?</legend><label class="opcion"><input type="radio" name="plTipo" value="UTILITY" checked><span><b>Utilidad</b><span class="sub">Algo que el cliente ya tiene contigo: un cobro, un pedido, una cita.</span></span></label><label class="opcion"><input type="radio" name="plTipo" value="MARKETING"><span><b>Marketing</b><span class="sub">Ofertas y novedades. Meta la cobra más cara.</span></span></label></fieldset>
    <label for="plTexto">Mensaje</label><textarea id="plTexto" maxlength="1024" style="min-height:130px"></textarea>
    <button type="button" class="claro" data-pldato style="margin-top:8px">Agregar un dato que cambia</button><p class="sub" style="margin-top:6px">Por ejemplo el nombre o el valor. Lo llenas cada vez que la envías.</p><div id="plEjemplos"></div>
    <fieldset><legend>Botones de respuesta (opcional)</legend><div class="tres">${[1, 2, 3].map((i) => `<input id="plBoton${i}" aria-label="Botón ${i}" maxlength="25" autocomplete="off" placeholder="Botón ${i}">`).join('')}</div></fieldset>
    <h3 style="margin-top:18px">Así la verá el cliente</h3><div id="plVista"></div><p id="errorPl" class="mensaje error" role="alert"></p>
    <div class="botones"><button type="submit">Enviar a revisión de Meta</button><button type="button" class="claro" data-cerrar>Cancelar</button></div></form>`);
  refrescarPl();
}
const datosDe = (t) => [...new Set([...t.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => m[1]))].sort((a, b) => a - b);
const botonesPl = () => [1, 2, 3].map((i) => $('#plBoton' + i).value.trim()).filter(Boolean);
const valoresDe = (caja) => Object.fromEntries([...document.querySelectorAll(caja + ' input')].map((i) => [i.dataset.dato, i.value.trim()]));
function refrescarPl(nuevos) {
  const t = $('#plTexto').value, ds = datosDe(t), v = nuevos || valoresDe('#plEjemplos'), caja = $('#plEjemplos');
  if (nuevos || caja.dataset.ds !== ds.join()) {
    caja.dataset.ds = ds.join();
    caja.innerHTML = ds.map((d) => `<label for="ej${d}">Ejemplo del dato ${d}</label><input id="ej${d}" data-dato="${d}" maxlength="100" autocomplete="off" value="${escapar(v[d])}">`).join('');
  }
  $('#plVista').innerHTML = t.trim() ? globo({ texto: t, titulo: '', pie: '', botones: botonesPl() }, valoresDe('#plEjemplos')) : '<p class="sub">Escribe el mensaje para verlo aquí.</p>';
}

// Enviar: desde una plantilla (se escoge el cliente) o desde un chat (se escoge la plantilla).
const chatNombre = (c) => c.nombre ? `${c.nombre} (${telBonito(c.telefono)})` : telBonito(c.telefono);
function enviarPl(plantilla, chat) {
  const utiles = (P.lista || []).filter((p) => p.estado === 'APPROVED' && p.enviable);
  P.envio = { chat, plantilla: plantilla || utiles[0]?.id };
  const c = E.chats.find((x) => x.id === chat);
  if (!utiles.length) return abrirPl('<h2>No tienes plantillas listas</h2><p style="margin-top:10px">Crea una en la sección <b>Plantillas</b> y espera a que Meta la apruebe.</p><div class="botones"><a href="#plantillas" data-cerrar>Ir a Plantillas</a></div>');
  abrirPl(`<form id="formEnvioPl"><h2>Enviar plantilla</h2>
    ${c ? `<p style="margin-top:10px">Para <b>${escapar(chatNombre(c))}</b></p><label for="plCual">Plantilla</label><select id="plCual">${utiles.map((p) => `<option value="${escapar(p.id)}">${escapar(tituloPl(p.nombre))}</option>`).join('')}</select>`
    : `<label for="plPara">¿A quién?</label><select id="plPara"><option value="">Escoge un cliente</option>${E.chats.map((x) => `<option value="${x.id}">${escapar(chatNombre(x))}</option>`).join('')}<option value="otro">Otro número</option></select><div id="plOtro" class="filtros" hidden><div><label for="plTel">Celular</label><input id="plTel" type="tel" autocomplete="off" placeholder="300 123 4567"></div><div><label for="plCliente">Nombre (opcional)</label><input id="plCliente" maxlength="80" autocomplete="off"></div></div>`}
    <div id="plDatos"></div><h3 style="margin-top:18px">Así le llega</h3><div id="plVista"></div>
    <p class="sub" style="margin-top:10px">Escríbele solo a clientes que te dieron permiso. Meta puede cobrarte este mensaje.</p><p id="errorPl" class="mensaje error" role="alert"></p>
    <div class="botones"><button type="submit">Enviar</button><button type="button" class="claro" data-cerrar>Cancelar</button></div></form>`);
  datosEnvio();
}
const plEnvio = () => P.lista.find((p) => p.id === P.envio.plantilla);
function datosEnvio() {
  const p = plEnvio();
  $('#plDatos').innerHTML = p.variables.map((v) => `<label for="val${escapar(v)}">${/^\d+$/.test(v) ? 'Dato ' + v : escapar(tituloPl(v))}</label><input id="val${escapar(v)}" data-dato="${escapar(v)}" maxlength="300" autocomplete="off">`).join('');
  vistaEnvio();
}
const vistaEnvio = () => { $('#plVista').innerHTML = globo(plEnvio(), valoresDe('#plDatos')); };

async function plantillaParaChat(b, id) {
  b.disabled = true;
  if (!P.lista) await cargarPlantillas();
  b.disabled = false;
  if (!P.lista) return avisar(P.error, true);
  enviarPl(null, id);
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('plnueva' in d) crearPl();
  else if ('plact' in d) { P.lista = null; P.error = ''; pintar(); }
  else if (d.plenviar) enviarPl(d.plenviar);
  else if (d.plchat) plantillaParaChat(b, d.plchat);
  else if (d.plejemplo) {
    const [n, tipo, texto, ej, bot] = EJEMPLOS[d.plejemplo];
    $('#plNombre').value = n; $(`[name=plTipo][value=${tipo}]`).checked = true; $('#plTexto').value = texto;
    [1, 2, 3].forEach((i) => { $('#plBoton' + i).value = bot[i - 1] || ''; }); errorPl('');
    refrescarPl(Object.fromEntries(ej.map((x, i) => [i + 1, x])));
  }
  else if ('pldato' in d) {
    const t = $('#plTexto'), n = datosDe(t.value).length + 1, x = `{{${n}}}`, i = t.selectionStart, j = t.selectionEnd;
    t.setRangeText(x, i, j, 'end'); t.focus(); refrescarPl();
  }
  else if (d.plborrar) {
    const p = P.lista.find((x) => x.id === d.plborrar);
    abrirPl(`<h2>¿Borrar «${escapar(tituloPl(p.nombre))}»?</h2><p style="margin-top:10px">Se borra de tu cuenta de WhatsApp y no se puede recuperar. Si ya estaba aprobada, no podrás usar ese mismo nombre por 30 días.</p><p id="errorPl" class="mensaje error" role="alert"></p><div class="botones"><button type="button" class="no" data-plsi="${escapar(p.id)}">Sí, borrar</button><button type="button" class="claro" data-cerrar>Cancelar</button></div>`);
  }
  else if (d.plsi) {
    const p = P.lista.find((x) => x.id === d.plsi);
    trabajarPl(b, 'Borrando…', async () => { await servidorPl({ accion: 'borrar', id: p.id, nombre: p.nombre }); P.lista = P.lista.filter((x) => x !== p); ventana.close(); avisar('Plantilla borrada.'); });
  }
});
document.addEventListener('input', (ev) => {
  if (ev.target.closest('#formPl,#formEnvioPl')) errorPl('');
  if (ev.target.closest('#formPl')) refrescarPl();
  else if (ev.target.closest('#plDatos')) vistaEnvio();
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'plPara') $('#plOtro').hidden = ev.target.value !== 'otro';
  if (ev.target.id === 'plCual') { P.envio.plantilla = ev.target.value; datosEnvio(); }
});
document.addEventListener('submit', (ev) => {
  const f = ev.target, b = f.querySelector('[type=submit]');
  if (f.id === 'formPl') {
    ev.preventDefault();
    const nombre = nombrePl($('#plNombre').value), v = valoresDe('#plEjemplos'), texto = $('#plTexto').value.trim();
    if (!nombre) return errorPl('Ponle un nombre.');
    if (!texto) return errorPl('Escribe el mensaje.');
    if (P.lista?.some((p) => p.nombre === nombre)) return errorPl('Ya tienes una plantilla con ese nombre. Ponle otro.');
    trabajarPl(b, 'Enviando…', async () => {
      const r = await servidorPl({ accion: 'crear', nombre, tipo: f.plTipo.value, texto, ejemplos: datosDe(texto).map((d) => v[d]), botones: botonesPl() });
      ventana.close(); P.lista = null; E.f.plantillas = ''; ultimo = ''; pintar();
      avisar(r.estado === 'APPROVED' ? 'Meta ya la aprobó. Puedes enviarla.' : 'Meta la está revisando. Aquí verás cuando esté lista.');
    });
  }
  if (f.id === 'formEnvioPl') {
    ev.preventDefault();
    const p = plEnvio(), para = P.envio.chat || $('#plPara').value, valores = valoresDe('#plDatos');
    if (!para) return errorPl('Escoge a quién se la envías.');
    if (para === 'otro' && !$('#plTel').value.trim()) return errorPl('Escribe el celular.');
    if (Object.values(valores).some((x) => !x)) return errorPl('Llena todos los datos del mensaje.');
    trabajarPl(b, 'Enviando…', async () => {
      const j = await servidorPl({ accion: 'enviar', nombre: p.nombre, idioma: p.idioma, valores, ...(para === 'otro' ? { telefono: $('#plTel').value, cliente: $('#plCliente').value } : { conversacion_id: para }) });
      ventana.close();
      avisar(j.aviso || 'WhatsApp recibió la plantilla y la está entregando.', !!j.aviso);
      try { await traer(); pintar(); } catch (e) { console.error(e); }
    });
  }
});
