// Archivos que llegan desde «Compartir» o «Abrir con». Quedan un momento en este aparato mientras se escoge el chat.
const COM = { files: [], texto: '', busca: '', detalle: '' };
const COM_TIPOS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', jfif: 'image/jpeg', bmp: 'image/bmp', mp4: 'video/mp4', pdf: 'application/pdf' };
// Algunos programas entregan el archivo sin decir qué es: se saca del nombre.
const tipoDe = (nombre, tipo) => tipo && tipo !== 'application/octet-stream' ? tipo : COM_TIPOS[nombre.split('.').pop().toLowerCase()] || tipo || '';
const COM_CAJON = 'compartido', COM_VENCE = 15 * 60000; // si nadie los usa en 15 minutos, se botan
async function recibirCompartido() {
  if (!window.caches || ventana.open || !E.agente) return;
  const caja = await caches.open(COM_CAJON), llaves = await caja.keys(); if (!llaves.length) return;
  const files = []; let texto = '', detalle = '';
  for (const k of llaves) {
    const r = await caja.match(k); if (!r || Date.now() - Number(r.headers.get('x-hora')) > COM_VENCE) continue;
    if (r.headers.get('x-texto')) { texto = await r.text(); detalle = decodeURIComponent(r.headers.get('x-detalle') || ''); }
    else { const nombre = decodeURIComponent(r.headers.get('x-nombre') || 'archivo'); files.push(new File([await r.blob()], nombre, { type: tipoDe(nombre, r.headers.get('content-type')) })); }
  }
  await caches.delete(COM_CAJON);
  if (!files.length && !texto && !detalle) return;
  Object.assign(COM, { files, texto: texto.slice(0, 1000), busca: '', detalle });
  pintarCompartir(); ventana.showModal(); $('#buscaCompartir')?.focus();
}
function filasCompartir() {
  const q = plano(COM.busca).trim(), n = q.replace(/\D/g, '');
  const l = E.chats.filter((c) => !q || plano(c.nombre || '').includes(q) || (n && c.telefono.includes(n))), si = l.filter((c) => !vencio(c)), no = q ? l.filter(vencio) : [];
  return si.map((c) => `<button type="button" class="fila" data-compartira="${c.id}"><span class="ini" aria-hidden="true">${escapar(iniciales(c))}</span><span class="cuerpo"><span class="linea1"><span class="corta">${escapar(nombreDe(c))}</span><time>${cuando(c.enviado_en || c.ultima_actividad, true)}</time></span><span class="sub corta">${telBonito(c.telefono)}</span></span></button>`).join('')
    + no.slice(0, 10).map((c) => `<div class="fila no-se-puede"><span class="cuerpo"><span class="corta">${escapar(nombreDe(c))}</span><span class="sub">Lleva más de 24 horas sin escribir. Envíaselo desde tu WhatsApp.</span></span></div>`).join('')
    || `<p class="vacio">${q ? 'Nadie coincide con esa búsqueda.' : 'Nadie ha escrito en las últimas 24 horas.'}</p>`;
}
function pintarCompartir() {
  const n = COM.files.length, foto = COM.files.find((f) => f.type.startsWith('image/'));
  ventana.innerHTML = `<div class="compartir"><h2>¿A quién se lo envías?</h2>${foto ? `<img class="vista" src="${URL.createObjectURL(foto)}" alt="Lo que vas a enviar">` : ''}${n ? '' : `<p class="mensaje error" role="alert">No llegó el archivo${COM.texto ? ', solo este texto' : ''}. Escógelo tú: si se acaba de descargar, sale de primero.</p><button type="button" class="escoger" data-comescoger>Escoger la imagen o el PDF</button>`}<p class="sub">${n ? (n === 1 ? '📄 ' + escapar(COM.files[0].name) : `📄 ${n} archivos`) : escapar(COM.texto.slice(0, 120))}${COM.detalle ? `<br><small>Detalle: ${escapar(COM.detalle)}</small>` : ''}</p>
    <label for="buscaCompartir">Buscar</label><input id="buscaCompartir" type="search" placeholder="Nombre o celular" autocomplete="off"><div id="filasCompartir">${filasCompartir()}</div>
    <button type="button" class="claro" data-cerrar>Cancelar</button></div>`;
}
document.addEventListener('input', (e) => { if (e.target.id === 'buscaCompartir') { COM.busca = e.target.value; $('#filasCompartir').innerHTML = filasCompartir(); } });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-compartira]'); if (!b) return;
  const id = b.dataset.compartira, { files, texto } = COM;
  COM.files = []; if (!files.length) ventana.close(); // con archivos, la misma ventana sigue abierta para revisarlos
  E.sec = 'chats'; history.replaceState(null, '', '#chats');
  if (texto) E.borrador[id] = [E.borrador[id], texto].filter(Boolean).join('\n');
  const abre = abrirChat(id);
  if (files.length) await agregarAdjuntos(files); // sigue la misma ventana de siempre: revisar, escribir algo y Enviar
  await abre;
});
// Hay programas que al compartir solo mandan el nombre y dejan el archivo en Descargas: se abre esa carpeta de una vez.
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-comescoger]')) return;
  let files = [];
  try {
    if (window.showOpenFilePicker) files = await Promise.all((await showOpenFilePicker({ id: 'recibos', startIn: 'downloads', multiple: true })).map((h) => h.getFile()));
    else files = await new Promise((ok) => { const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: ADJ_ACEPTA }); i.addEventListener('change', () => ok([...i.files])); i.click(); });
  } catch (x) { if (x.name !== 'AbortError') { console.error(x); avisar('No se pudo abrir el archivo.', true); } return; }
  if (!files.length) return;
  Object.assign(COM, { files: files.slice(0, 10), texto: '', detalle: '' }); // el texto era solo el nombre del recibo
  pintarCompartir();
  $('#buscaCompartir').value = COM.busca; $('#buscaCompartir').focus();
});
// «Abrir con»: el computador entrega los archivos aquí. Van al mismo cajón, por si primero hay que iniciar sesión.
window.launchQueue?.setConsumer(async (p) => {
  if (!p.files?.length) return;
  try {
    await caches.delete(COM_CAJON); const caja = await caches.open(COM_CAJON);
    for (const [i, h] of [...p.files].slice(0, 10).entries()) { const f = await h.getFile(); await caja.put('compartido/' + i, new Response(f, { headers: { 'content-type': f.type, 'x-nombre': encodeURIComponent(f.name), 'x-hora': String(Date.now()) } })); }
    await recibirCompartido();
  } catch (e) { console.error(e); avisar('No se pudo abrir el archivo. Arrástralo al chat.', true); }
});
