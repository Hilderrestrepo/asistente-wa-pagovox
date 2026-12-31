// Plantillas de WhatsApp: ver, crear, borrar y enviar. Meta las guarda; aquí no se escribe ninguna clave.
const P = { lista: null, error: '', cargando: false, prueba: false, filtro: '', envio: null };
const ESTADOS = { APPROVED: ['Lista para enviar', 'verde'], PENDING: ['En revisión de Meta', 'ocre'], IN_APPEAL: ['En revisión de Meta', 'ocre'], REJECTED: ['Meta la rechazó', 'rojo'], PAUSED: ['Pausada por Meta', 'rojo'], DISABLED: ['Desactivada por Meta', 'rojo'], PENDING_DELETION: ['Borrándose', ''] };
const grupoPl = (p) => p.estado === 'APPROVED' ? 'listas' : /^(PENDING|IN_APPEAL)$/.test(p.estado) ? 'revision' : 'no';
const TIPOS = { UTILITY: 'Utilidad', MARKETING: 'Marketing', AUTHENTICATION: 'Verificación' };
const tituloPl = (n) => { const t = n.replace(/_/g, ' '); return t[0].toUpperCase() + t.slice(1); };
const nombrePl = (t) => plano(t).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
const conDatos = (t, v) => escapar(t).replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, k) => `<mark>${escapar(v?.[k] || (/^\d+$/.test(k) ? 'dato ' + k : k.replace(/_/g, ' ')))}</mark>`);
// *negrita* y _cursiva_, como las muestra WhatsApp.
const conFormato = (h) => h.replace(/(^|[\s(>])\*(\S(?:[^*\n]*\S)?)\*(?=$|[\s).,;:!?<])/g, '$1<b>$2</b>').replace(/(^|[\s(>])_(\S(?:[^_\n]*\S)?)_(?=$|[\s).,;:!?<])/g, '$1<i>$2</i>');
const globo = (p, v) => `<div class="globo">${p.foto ? `<img src="${escapar(p.foto)}" alt="" referrerpolicy="no-referrer">` : ''}${p.titulo ? `<b>${escapar(p.titulo)}</b>` : ''}<div>${conFormato(conDatos(p.texto, v))}</div>${p.pie ? `<small>${escapar(p.pie)}</small>` : ''}${p.botones.map((b) => `<span class="boton-wa">${escapar(b)}</span>`).join('')}</div>`;
// Un celular de muestra, para ver el mensaje como lo recibe el cliente.
const celular = (p, v) => `<div class="celular" aria-label="Así lo ve el cliente"><div class="cel-cab"><span class="ini" aria-hidden="true">${escapar(iniciales({ nombre: E.agente.negocio }))}</span><b>${escapar(E.agente.negocio)}</b></div><div class="cel-chat">${p.texto.trim() || p.titulo || p.foto ? globo(p, v) : '<p class="sub">Escribe el mensaje y aquí ves cómo va quedando.</p>'}</div></div>`;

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
  const tarjeta = (p) => { const [t, col] = ESTADOS[p.estado] || [p.estado, '']; return `<article class="tarjeta plantilla"><header><h2>${escapar(tituloPl(p.nombre))}</h2><p class="fuerte ${col}">${t}</p><p class="sub">${TIPOS[p.tipo] || escapar(p.tipo)}, ${escapar({ es: 'Español', en: 'Inglés' }[p.idioma.split('_')[0]] || p.idioma)}</p></header><div class="fondo-wa">${globo(p)}</div>
    ${p.rechazo ? `<p class="sub">Motivo de Meta: ${escapar(p.rechazo.replace(/_/g, ' ').toLowerCase())}</p>` : ''}${p.estado === 'APPROVED' && !p.enviable ? `<p class="sub">${escapar(p.motivo)}</p>` : ''}
    <div class="botones">${p.estado === 'APPROVED' && p.enviable ? `<button type="button" data-plenviar="${escapar(p.id)}">Enviar</button><button type="button" class="claro" data-plvarios="${escapar(p.id)}">Enviar a varios</button>` : ''}${EMP ? '' : `<button type="button" class="texto rojo" data-plborrar="${escapar(p.id)}">Borrar</button>`}</div></article>`; };
  return `<div class="hoja pila"><header class="cabeza"><div><h1>Plantillas</h1><p class="sub" style="margin-top:6px">Sirven para escribirle a un cliente cuando pasaron más de 24 horas desde su último mensaje. Meta las revisa antes de poder usarlas.</p></div>${EMP ? '' : '<button type="button" data-plnueva>Crear plantilla</button>'}</header>
    ${P.prueba ? '<p class="nota">Estas son las del número de prueba de Meta. Cuando conectes tu WhatsApp verás las de tu cuenta.</p>' : ''}
    ${P.error ? `<section class="tarjeta"><p class="vacio"><b>No se pudieron cargar</b>${escapar(P.error)}</p></section>` : ''}
    ${P.lista ? `<div class="cabeza">${fichas('plantillas', E.f.plantillas, [['', 'Todas', l.length], ['listas', 'Listas', n('listas')], ['revision', 'En revisión', n('revision')], ['no', 'Con problemas', n('no')]], 'Estado de las plantillas')}<button type="button" class="texto" data-plact>Actualizar</button></div>` : P.error ? '<button type="button" class="claro" data-plact style="align-self:flex-start">Intentar otra vez</button>' : '<p class="vacio">Cargando plantillas…</p>'}
    ${ver.length ? `<div class="rejilla">${ver.map(tarjeta).join('')}</div>` : P.lista ? `<section class="tarjeta"><p class="vacio">${l.length ? 'No hay plantillas con ese filtro.' : '<b>Todavía no tienes plantillas</b>Crea la primera, por ejemplo un recordatorio de cobro.'}</p></section>` : ''}</div>`;
}

const errorPl = (t) => { const m = $('#errorPl'); m.textContent = t || ''; if (t) m.scrollIntoView({ block: 'nearest' }); };
const abrirPl = (html, ancha) => { ventana.className = ancha ? 'editar ancha' : 'editar'; ventana.innerHTML = html; if (!ventana.open) ventana.showModal(); ventana.scrollTop = 0; };
ventana.addEventListener('close', () => { ventana.className = ''; if (P.foto) { URL.revokeObjectURL(P.foto.url); P.foto = null; } if (E.agente) { ultimo = ''; pintar(); } });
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
  ['Oferta de la semana', 'MARKETING', 'Hola {{1}}, esta semana tenemos {{2}} en oferta. ¿Quieres que te apartemos tu pedido?', ['Marta', 'Detodito X12 a $26.400'], ['Sí, quiero', 'No, gracias', 'No más ofertas']],
];
function crearPl() {
  P.foto = null;
  abrirPl(`<form id="formPl"><div class="crear"><div><h2>Crear plantilla</h2><p class="sub" style="margin-top:6px">Empieza con un ejemplo o escribe la tuya.</p><div class="fichas">${EJEMPLOS.map((e, i) => `<button type="button" data-plejemplo="${i}">${e[0]}</button>`).join('')}</div>
    <label for="plNombre">Nombre</label><input id="plNombre" maxlength="60" autocomplete="off" placeholder="Recordatorio de cobro"><p class="sub">Solo lo ves tú.</p>
    <fieldset><legend>¿Para qué es?</legend><label class="opcion"><input type="radio" name="plTipo" value="UTILITY" checked><span><b>Utilidad</b><span class="sub">Algo que el cliente ya tiene contigo: un cobro, un pedido, una cita.</span></span></label><label class="opcion"><input type="radio" name="plTipo" value="MARKETING"><span><b>Marketing</b><span class="sub">Ofertas y novedades. Meta la cobra más cara.</span></span></label></fieldset>
    <label for="plArriba">Arriba del mensaje</label><select id="plArriba"><option value="">Nada</option><option value="titulo">Un título</option><option value="foto">Una foto</option></select>
    <div id="plZonaTitulo" hidden><label for="plTitulo">Título</label><input id="plTitulo" maxlength="60" autocomplete="off"></div>
    <div id="plZonaFoto" hidden><label for="plFoto">Foto (JPG o PNG)</label><input id="plFoto" type="file" accept="image/jpeg,image/png"></div>
    <label for="plTexto">Mensaje</label><textarea id="plTexto" maxlength="1024" style="min-height:130px"></textarea>
    <div class="botones" style="margin-top:8px"><button type="button" class="claro" data-pldato>Agregar un dato que cambia</button><button type="button" class="claro" data-plmarca="*">Negrita</button><button type="button" class="claro" data-plmarca="_">Cursiva</button></div><p class="sub" style="margin-top:6px">Un dato que cambia es, por ejemplo, el nombre o el valor. Lo llenas cada vez que la envías.</p><div id="plEjemplos"></div>
    <label for="plPie">Texto pequeño de abajo (opcional)</label><input id="plPie" maxlength="60" autocomplete="off" placeholder="Distribuidora La Dulcería">
    <fieldset><legend>Botones (opcional)</legend><p class="sub">Para que el cliente responda con un toque</p><div class="tres">${[1, 2, 3].map((i) => `<input id="plBoton${i}" aria-label="Botón de respuesta ${i}" maxlength="25" autocomplete="off" placeholder="Respuesta ${i}">`).join('')}</div>
    <p class="sub" style="margin-top:12px">Para abrir una página</p><div class="tres"><input id="plWebTexto" aria-label="Texto del botón de la página" maxlength="25" autocomplete="off" placeholder="Ver catálogo"><input id="plWebUrl" aria-label="Dirección de la página" type="url" autocomplete="off" placeholder="https://"></div>
    <p class="sub" style="margin-top:12px">Para llamar</p><div class="tres"><input id="plTelTexto" aria-label="Texto del botón de llamar" maxlength="25" autocomplete="off" placeholder="Llamar"><input id="plTelNumero" aria-label="Teléfono del botón de llamar" type="tel" autocomplete="off" placeholder="300 123 4567"></div></fieldset></div>
    <aside><h3>Así le llega al cliente</h3><div id="plVista"></div></aside></div>
    <p id="errorPl" class="mensaje error" role="alert"></p><div class="botones fijos"><button type="submit">Enviar a revisión de Meta</button><button type="button" class="claro" data-cerrar>Cancelar</button></div></form>`, true);
  refrescarPl();
}
const datosDe = (t) => [...new Set([...t.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => m[1]))].sort((a, b) => a - b);
const val = (id) => $('#' + id).value.trim();
const botonesPl = () => [1, 2, 3].map((i) => val('plBoton' + i)).filter(Boolean);
const valoresDe = (caja) => Object.fromEntries([...document.querySelectorAll(caja + ' input')].map((i) => [i.dataset.dato, i.value.trim()]));
function refrescarPl(nuevos) {
  const t = $('#plTexto').value, ds = datosDe(t), v = nuevos || valoresDe('#plEjemplos'), caja = $('#plEjemplos'), arriba = $('#plArriba').value;
  if (nuevos || caja.dataset.ds !== ds.join()) {
    caja.dataset.ds = ds.join();
    caja.innerHTML = ds.map((d) => `<label for="ej${d}">Ejemplo del dato ${d}</label><input id="ej${d}" data-dato="${d}" maxlength="100" autocomplete="off" value="${escapar(v[d])}">`).join('');
  }
  $('#plZonaTitulo').hidden = arriba !== 'titulo'; $('#plZonaFoto').hidden = arriba !== 'foto';
  $('#plVista').innerHTML = celular({ texto: t, titulo: arriba === 'titulo' ? val('plTitulo') : '', foto: arriba === 'foto' ? P.foto?.url : null, pie: val('plPie'), botones: [...botonesPl(), val('plWebTexto'), val('plTelTexto')].filter(Boolean) }, valoresDe('#plEjemplos'));
}
// Achica la foto en el celular o computador antes de mandarla, para que suba rápido.
async function tomarFoto(archivo) {
  if (P.foto) URL.revokeObjectURL(P.foto.url);
  P.foto = null;
  if (archivo) {
    try {
      const im = await createImageBitmap(archivo), k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88));
      const base64 = await new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.onerror = mal; l.readAsDataURL(b); });
      P.foto = { url: URL.createObjectURL(b), base64 };
    } catch (e) { console.error(e); errorPl('No se pudo leer esa foto. Escoge una JPG o PNG.'); }
  }
  if ($('#formPl')) refrescarPl();
}

// Enviar: desde una plantilla (se escoge el cliente) o desde un chat (se escoge la plantilla).
const chatNombre = (c) => c.nombre ? `${c.nombre} (${telBonito(c.telefono)})` : telBonito(c.telefono);
function enviarPl(plantilla, chat, persona) {
  const utiles = (P.lista || []).filter((p) => p.estado === 'APPROVED' && p.enviable);
  P.envio = { chat, persona, plantilla: plantilla || utiles[0]?.id };
  const c = E.chats.find((x) => x.id === chat) || persona;
  if (!utiles.length) return abrirPl('<h2>No tienes plantillas listas</h2><p style="margin-top:10px">Crea una en la sección <b>Plantillas</b> y espera a que Meta la apruebe.</p><div class="botones"><a href="#plantillas" data-cerrar>Ir a Plantillas</a></div>');
  abrirPl(`<form id="formEnvioPl"><div class="crear"><div><h2>Enviar plantilla</h2>
    ${c ? `<p style="margin-top:10px">Para <b>${escapar(chatNombre(c))}</b></p><label for="plCual">Plantilla</label><select id="plCual">${utiles.map((p) => `<option value="${escapar(p.id)}">${escapar(tituloPl(p.nombre))}</option>`).join('')}</select>`
    : `<label for="plPara">¿A quién?</label><select id="plPara"><option value="">Escoge un cliente</option>${E.chats.map((x) => `<option value="${x.id}">${escapar(chatNombre(x))}</option>`).join('')}<option value="otro">Otro número</option></select><div id="plOtro" class="filtros" hidden><div><label for="plTel">Celular</label><input id="plTel" type="tel" autocomplete="off" placeholder="300 123 4567"></div><div><label for="plCliente">Nombre (opcional)</label><input id="plCliente" maxlength="80" autocomplete="off"></div></div>`}
    <div id="plDatos"></div><p class="sub" style="margin-top:14px">Escríbele solo a clientes que te dieron permiso. <span id="plCosto"></span></p></div><aside><h3>Así le llega al cliente</h3><div id="plVista"></div></aside></div><p id="errorPl" class="mensaje error" role="alert"></p>
    <div class="botones fijos"><button type="submit">Enviar</button><button type="button" class="claro" data-cerrar>Cancelar</button></div></form>`, true);
  datosEnvio();
}
const plEnvio = () => P.lista.find((p) => p.id === P.envio.plantilla);
function datosEnvio() {
  const p = plEnvio();
  $('#plDatos').innerHTML = p.variables.map((v) => `<label for="val${escapar(v)}">${/^\d+$/.test(v) ? 'Dato ' + v : escapar(tituloPl(v))}</label><input id="val${escapar(v)}" data-dato="${escapar(v)}" maxlength="300" autocomplete="off">`).join('');
  $('#plCosto').innerHTML = notaPlantilla(p.tipo);
  vistaEnvio();
}
const vistaEnvio = () => { $('#plVista').innerHTML = celular(plEnvio(), valoresDe('#plDatos')); };

async function plantillaPara(b, id, persona) {
  b.disabled = true;
  if (!P.lista) await cargarPlantillas();
  b.disabled = false;
  if (!P.lista) return avisar(P.error, true);
  enviarPl(null, id, persona);
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('plnueva' in d) crearPl();
  else if ('plact' in d) { P.lista = null; P.error = ''; pintar(); }
  else if (d.plenviar) enviarPl(d.plenviar);
  else if (d.plchat) plantillaPara(b, d.plchat);
  else if (d.plejemplo) {
    const [n, tipo, texto, ej, bot] = EJEMPLOS[d.plejemplo];
    $('#plNombre').value = n; $(`[name=plTipo][value=${tipo}]`).checked = true; $('#plTexto').value = texto;
    [1, 2, 3].forEach((i) => { $('#plBoton' + i).value = bot[i - 1] || ''; }); errorPl('');
    refrescarPl(Object.fromEntries(ej.map((x, i) => [i + 1, x])));
  }
  else if (d.plmarca) {
    const t = $('#plTexto'), i = t.selectionStart, j = t.selectionEnd, x = t.value.slice(i, j).trim();
    if (!x) return errorPl('Primero selecciona en el mensaje las palabras que quieres resaltar.');
    t.setRangeText(d.plmarca + x + d.plmarca, i, j, 'select'); t.focus(); errorPl(''); refrescarPl();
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
  if (ev.target.id === 'plFoto') tomarFoto(ev.target.files[0]);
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
    const arriba = $('#plArriba').value;
    if (arriba === 'foto' && !P.foto) return errorPl('Escoge la foto, o cambia «Arriba del mensaje» a Nada.');
    if (arriba === 'titulo' && !val('plTitulo')) return errorPl('Escribe el título, o cambia «Arriba del mensaje» a Nada.');
    trabajarPl(b, 'Enviando…', async () => {
      const r = await servidorPl({ accion: 'crear', nombre, tipo: f.plTipo.value, texto, ejemplos: datosDe(texto).map((d) => v[d]), botones: botonesPl(), pie: val('plPie'),
        ...(arriba === 'titulo' ? { titulo: val('plTitulo') } : arriba === 'foto' ? { foto: P.foto.base64 } : {}), web: { texto: val('plWebTexto'), url: val('plWebUrl') }, llamar: { texto: val('plTelTexto'), telefono: val('plTelNumero') } });
      ventana.close(); P.lista = null; E.f.plantillas = ''; ultimo = ''; pintar();
      avisar(r.estado === 'APPROVED' ? 'Meta ya la aprobó. Puedes enviarla.' : 'Meta la está revisando. Aquí verás cuando esté lista.');
    });
  }
  if (f.id === 'formEnvioPl') {
    ev.preventDefault();
    const p = plEnvio(), de = P.envio.persona, para = P.envio.chat || (de ? 'persona' : $('#plPara').value), valores = valoresDe('#plDatos');
    if (!para) return errorPl('Escoge a quién se la envías.');
    if (para === 'otro' && !$('#plTel').value.trim()) return errorPl('Escribe el celular.');
    if (Object.values(valores).some((x) => !x)) return errorPl('Llena todos los datos del mensaje.');
    trabajarPl(b, 'Enviando…', async () => {
      const j = await servidorPl({ accion: 'enviar', nombre: p.nombre, idioma: p.idioma, valores, ...(para === 'persona' ? { telefono: de.telefono, cliente: de.nombre } : para === 'otro' ? { telefono: $('#plTel').value, cliente: $('#plCliente').value } : { conversacion_id: para }) });
      ventana.close(); cargarUso();
      avisar(j.aviso || 'WhatsApp recibió la plantilla y la está entregando.', !!j.aviso);
      try { await traer(); pintar(); } catch (e) { console.error(e); }
    });
  }
});
