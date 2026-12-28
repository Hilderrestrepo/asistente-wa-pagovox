// «Videos y archivos» en Mi agente: lo que el bot puede enviar.
let losArchivos = null;
const TIPO_ARCHIVO = { video: 'Video', imagen: 'Foto', documento: 'PDF' };
const EXT_ARCHIVO = { 'video/mp4': 'mp4', 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
const enMB = (n) => n < 104858 ? 'menos de 0,1 MB' : (n / 1048576).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' MB';
const TRUCO_VIDEO = 'Envíatelo a ti mismo por WhatsApp, descárgalo de ahí y sube ese.';
const fallaArchivo = (e) => {
  const t = String(e?.message || '');
  return /tope_archivos/.test(t) ? 'Ya tienes 20 archivos, que es el máximo. Borra uno para subir otro.'
    : /tope_peso|row-level/.test(t) ? 'Ya no cabe: tus archivos pueden sumar hasta 100 MB. Borra uno para subir otro.'
    : /archivo_pesado|exceeded|too large/i.test(t) ? 'Pesa mucho. Máximo 16 MB para videos y PDF, y 5 MB para fotos.'
    : /archivo_formato|mime/i.test(t) ? 'Solo se pueden subir videos MP4, fotos JPG o PNG y PDF.'
    : e?.code === '23505' ? 'Ya tienes un archivo con ese nombre. Ponle otro.' : 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.';
};
// Devuelve qué tiene de malo, o nada si sirve.
async function revisarArchivo(f) {
  if (!f) return 'Escoge el archivo.';
  const video = f.type.startsWith('video/');
  if (video && f.type !== 'video/mp4') return `WhatsApp solo recibe videos MP4. ${TRUCO_VIDEO}`;
  if (!EXT_ARCHIVO[f.type]) return 'Solo se pueden subir videos MP4, fotos JPG o PNG y PDF.';
  if (f.size > (f.type.startsWith('image/') ? 5 : 16) * 1048576) return video ? `Pesa ${enMB(f.size)} y el máximo es 16 MB. ${TRUCO_VIDEO}` : fallaArchivo({ message: 'archivo_pesado' });
  // WhatsApp solo entrega videos H.264; los de algunos celulares vienen en otro formato.
  if (video && !new TextDecoder('latin1').decode(await f.arrayBuffer()).includes('avc1')) return `Este video viene en un formato que WhatsApp no entrega. ${TRUCO_VIDEO}`;
  return '';
}
async function cargarArchivos() {
  const { data, error } = await cliente.from('archivos').select('id,nombre,cuando,tipo,peso,ruta,activo').eq('agente_id', agente.id).order('creado_en');
  if (error) { console.error(error); $('#zonaArchivos').innerHTML = '<p class="error">No se pudieron cargar los archivos. Recarga la página.</p>'; return; }
  losArchivos = data; pintarArchivos();
}
function pintarArchivos() {
  const peso = losArchivos.reduce((s, a) => s + a.peso, 0);
  $('#zonaArchivos').innerHTML = `<button type="button" id="nuevoArchivo" style="margin-top:0">Subir archivo</button><p class="sub" style="margin-top:12px">Videos MP4 y PDF de hasta 16 MB, y fotos de hasta 5 MB. Cada envío cuenta como un mensaje de tu plan.</p><div id="mensajeArchivos" class="mensaje" role="status"></div>
    <h2 style="margin-top:22px">${losArchivos.length ? `${losArchivos.length} de 20 archivos, ${enMB(peso)} de 100 MB` : 'Todavía no hay archivos'}</h2>
    <div class="catalogo">${losArchivos.map((a) => `<div class="prod"><b>${escapar(a.nombre)}</b><p class="sub" style="margin-top:4px">${TIPO_ARCHIVO[a.tipo]}, ${enMB(a.peso)}. ${a.activo ? 'El bot lo puede enviar' : '<b>Apagado: el bot no lo envía</b>'}</p><p style="margin-top:6px">${a.cuando ? escapar(a.cuando) : 'Solo si el cliente lo pide.'}</p><div class="botones" style="margin-top:4px"><button type="button" class="texto" data-verarchivo="${a.id}">Ver</button><button type="button" class="texto" data-editararchivo="${a.id}">Editar</button><button type="button" class="texto" data-prenderarchivo="${a.id}">${a.activo ? 'Apagar' : 'Encender'}</button><button type="button" class="texto" data-borrararchivo="${a.id}">Borrar</button></div></div>`).join('')}</div>`;
}
function abrirArchivo(a) {
  dialogoBot(`<h2>${a ? 'Editar archivo' : 'Subir archivo'}</h2><form id="formArchivo" data-id="${a?.id || ''}">
    ${a ? '' : '<label for="arArchivo">Archivo</label><input type="file" id="arArchivo" accept="video/*,image/jpeg,image/png,application/pdf">'}
    <label for="arNombre">Nombre</label><input id="arNombre" maxlength="80" required value="${escapar(a?.nombre || '')}" placeholder="Cómo hacer un pedido">
    <label for="arCuando">¿Cuándo lo envía el bot?</label><textarea id="arCuando" maxlength="500" style="min-height:96px" placeholder="Cuando pregunten cómo comprar en la tienda">${escapar(a?.cuando || '')}</textarea>
    <p class="sub">Si lo dejas vacío, solo lo envía cuando el cliente lo pida.</p><p class="mensaje error" role="alert"></p>
    <div class="botones"><button type="submit">${a ? 'Guardar' : 'Subir'}</button><button type="button" class="claro" data-bot="cerrar">Cancelar</button></div></form>`);
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formArchivo') return;
  e.preventDefault();
  const id = e.target.dataset.id, b = e.target.querySelector('[type=submit]'), mal = (t) => { b.disabled = false; b.textContent = id ? 'Guardar' : 'Subir'; e.target.querySelector('.error').textContent = t; };
  const nombre = $('#arNombre').value.trim(), cuando = $('#arCuando').value.trim();
  b.disabled = true; e.target.querySelector('.error').textContent = '';
  let r;
  if (id) r = await cliente.from('archivos').update({ nombre, cuando }).eq('id', id).select('id');
  else {
    const f = $('#arArchivo').files[0], p = await revisarArchivo(f); if (p) return mal(p);
    if (losArchivos.some((a) => a.nombre.toLowerCase() === nombre.toLowerCase())) return mal(fallaArchivo({ code: '23505' }));
    b.textContent = 'Subiendo…';
    const ruta = `${agente.id}/${crypto.randomUUID()}.${EXT_ARCHIVO[f.type]}`, s = await cliente.storage.from('archivos').upload(ruta, f, { contentType: f.type });
    if (s.error) { console.error(s.error); return mal(fallaArchivo(s.error)); }
    r = await cliente.from('archivos').insert({ agente_id: agente.id, nombre, cuando, ruta }).select('id');
    if (r.error) await cliente.storage.from('archivos').remove([ruta]);
  }
  if (r.error || !r.data?.length) { console.error(r.error); return mal(fallaArchivo(r.error)); }
  $('#dlgBot').close(); await cargarArchivos(); mostrar('mensajeArchivos', id ? 'Guardado.' : 'Listo. El bot ya lo puede enviar.', 'ok');
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('#nuevoArchivo,[data-verarchivo],[data-editararchivo],[data-prenderarchivo],[data-borrararchivo],[data-siborrararchivo]'); if (!b) return;
  if (b.id) return abrirArchivo();
  const d = b.dataset, a = losArchivos.find((x) => x.id === Object.values(d)[0]); if (!a) return;
  if (d.editararchivo) return abrirArchivo(a);
  if (d.borrararchivo) return dialogoBot(`<h2>¿Borrar «${escapar(a.nombre)}»?</h2><p style="margin:8px 0 12px">El bot deja de enviarlo y el archivo se elimina. No se puede recuperar.</p><p class="mensaje error" role="alert"></p><div class="botones"><button type="button" data-siborrararchivo="${a.id}">Sí, borrar</button><button type="button" class="claro" data-bot="cerrar">Cancelar</button></div>`);
  b.disabled = true;
  if (d.verarchivo) {
    const { data, error } = await cliente.storage.from('archivos').createSignedUrl(a.ruta, 3600); b.disabled = false;
    if (error) { console.error(error); return mostrar('mensajeArchivos', 'No se pudo abrir. Inténtalo otra vez.', 'error'); }
    const u = escapar(data.signedUrl);
    return dialogoBot(`<h2>${escapar(a.nombre)}</h2>${a.tipo === 'video' ? `<video src="${u}" controls playsinline style="width:100%;max-height:60vh;margin:10px 0"></video>` : a.tipo === 'imagen' ? `<img src="${u}" alt="" style="max-width:100%;max-height:60vh;margin:10px 0">` : `<p style="margin:10px 0"><a href="${u}" target="_blank" rel="noopener">Abrir el PDF</a></p>`}<div class="botones"><button type="button" class="claro" data-bot="cerrar">Cerrar</button></div>`);
  }
  const { data, error } = d.prenderarchivo ? await cliente.from('archivos').update({ activo: !a.activo }).eq('id', a.id).select('id') : await cliente.from('archivos').delete().eq('id', a.id).select('id');
  if (error || !data?.length) { console.error(error); b.disabled = false; const t = 'No se pudo guardar. Inténtalo otra vez.'; if (d.siborrararchivo) $('#dlgBot .error').textContent = t; else mostrar('mensajeArchivos', t, 'error'); return; }
  if (d.siborrararchivo) { const s = await cliente.storage.from('archivos').remove([a.ruta]); if (s.error) console.error(s.error); $('#dlgBot').close(); }
  await cargarArchivos(); mostrar('mensajeArchivos', d.siborrararchivo ? 'Borrado.' : a.activo ? 'Apagado. El bot ya no lo envía.' : 'Encendido. El bot ya lo puede enviar.', 'ok');
});
