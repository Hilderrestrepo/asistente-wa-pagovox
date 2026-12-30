// Enviar fotos, videos y documentos desde el chat. Se escogen, se revisan y salen uno por uno.
const ADJ = { chat: null, lista: [], enviando: false };
const ADJ_MAX = 10, CLIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 6v11.5a4 4 0 01-8 0V5a2.5 2.5 0 015 0v10.5a1 1 0 01-2 0V6H10v9.5a2.5 2.5 0 005 0V5a4 4 0 00-8 0v12.5a5.5 5.5 0 0011 0V6z"/></svg>';
const ADJ_ACEPTA = 'image/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';
const ADJ_TRUCO = 'Envíatelo a ti mismo por WhatsApp, descárgalo de ahí y sube ese.';
const pesoDe = (n) => n < 104858 ? 'menos de 0,1 MB' : (n / 1048576).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' MB';

// Las fotos se achican antes de salir: llegan igual de claras y suben rápido.
async function alistarFoto(f) {
  const b = await createImageBitmap(f), x = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * x); c.height = Math.round(b.height * x);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close?.();
  const r = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
  if (!r) throw new Error('foto');
  return r;
}
async function alistarAdjunto(f) {
  const a = { id: crypto.randomUUID(), nombre: f.name || 'archivo', peso: f.size, clase: f.type.startsWith('image/') ? 'imagen' : f.type.startsWith('video/') ? 'video' : 'documento', blob: f, url: '', mal: '' };
  if (a.clase === 'imagen') {
    try { a.blob = await alistarFoto(f); a.peso = a.blob.size; } catch (e) { console.error(e); a.mal = 'Este celular o navegador no puede abrir esa foto. Prueba con una JPG o PNG.'; }
  } else if (f.size > 16 * 1048576) a.mal = `Pesa ${pesoDe(f.size)} y el máximo es 16 MB.${a.clase === 'video' ? ' ' + ADJ_TRUCO : ''}`;
  else if (a.clase === 'video') {
    const t = new TextDecoder('latin1').decode(await f.arrayBuffer());
    if (t.slice(4, 8) !== 'ftyp' || t.slice(8, 12) === 'qt  ' || !t.includes('avc1')) a.mal = 'Ese video viene en un formato que WhatsApp no entrega. ' + ADJ_TRUCO;
  } else if (!/\.(pdf|docx?|xlsx?|pptx?|txt|csv)$/i.test(a.nombre) && f.type !== 'application/pdf') a.mal = 'Ese tipo de archivo no se puede enviar. Sirven PDF, Word, Excel, PowerPoint y texto.';
  if (!a.mal && a.clase !== 'documento') a.url = URL.createObjectURL(a.blob);
  return a;
}
async function agregarAdjuntos(files) {
  const c = E.chats.find((x) => x.id === E.chat); files = [...files];
  if (!files.length || !c || E.sec !== 'chats' || ADJ.enviando) return;
  if (vencio(c)) return avisar('Pasaron más de 24 horas desde su último mensaje. WhatsApp no permite enviarle archivos hasta que él escriba.', true);
  if (ADJ.chat !== c.id) soltarAdjuntos();
  ADJ.chat = c.id;
  const caben = ADJ_MAX - ADJ.lista.length;
  if (files.length > caben) avisar(`Puedes enviar hasta ${ADJ_MAX} archivos a la vez.`, true);
  if (!ventana.open) { ventana.innerHTML = '<p>Preparando…</p>'; ventana.showModal(); }
  for (const f of files.slice(0, caben)) { const a = await alistarAdjunto(f); if (ADJ.chat !== c.id) return; ADJ.lista.push(a); } // si cerró mientras tanto, no sigue
  pintarAdjuntos();
}
function soltarAdjuntos() { ADJ.lista.forEach((a) => a.url && URL.revokeObjectURL(a.url)); ADJ.lista = []; ADJ.chat = null; }
function pintarAdjuntos(error = '') {
  const c = E.chats.find((x) => x.id === ADJ.chat), pie = $('#pieAdjunto')?.value ?? E.borrador[ADJ.chat] ?? '', buenos = ADJ.lista.filter((a) => !a.mal).length;
  ventana.innerHTML = `<div class="adjuntos"><h2>Enviar a ${escapar(nombreDe(c))}</h2>
    <ul>${ADJ.lista.map((a) => `<li class="${a.mal ? 'mal' : ''}">${a.url && a.clase === 'imagen' ? `<img src="${a.url}" alt="">` : a.url ? `<video src="${a.url}" muted playsinline preload="metadata"></video>` : `<span class="icono" aria-hidden="true">${a.clase === 'documento' ? '📄' : '⚠️'}</span>`}<span class="cuerpo"><b>${escapar(a.nombre)}</b><small>${a.mal ? escapar(a.mal) : pesoDe(a.peso)}</small></span><button type="button" class="texto" data-adjquitar="${a.id}" aria-label="Quitar ${escapar(a.nombre)}"${ADJ.enviando ? ' disabled' : ''}>Quitar</button></li>`).join('')}</ul>
    ${ADJ.lista.length < ADJ_MAX ? `<button type="button" class="texto" data-adjuntar${ADJ.enviando ? ' disabled' : ''}>Agregar otro</button>` : ''}
    <label for="pieAdjunto">Mensaje (opcional)</label><textarea id="pieAdjunto" maxlength="1000"${ADJ.enviando ? ' disabled' : ''}>${escapar(pie.slice(0, 1000))}</textarea>
    <p class="nota-envio">${buenos === 1 ? 'Cuenta como un mensaje' : `Son ${buenos} archivos: cuentan como ${buenos} mensajes`}${EMP ? '' : ' de tu plan'}.</p><p class="mensaje error" role="alert">${escapar(error)}</p>
    <div class="botones"><button type="button" data-adjenviar${!buenos || ADJ.enviando ? ' disabled' : ''}>Enviar</button><button type="button" class="claro" data-adjcancelar${ADJ.enviando ? ' disabled' : ''}>Cancelar</button></div></div>`;
}
async function enviarAdjuntos() {
  const id = ADJ.chat, antes = E.chats.some((c) => c.id === id && enHumano(c)), van = ADJ.lista.filter((a) => !a.mal);
  if (!van.length || ADJ.enviando || E.ocupado) return;
  let pie = $('#pieAdjunto').value.trim(), error = '', ultima = null, n = 0;
  if (E.borrador[id]) E.borrador[id] = ''; // ese texto ya va con el archivo
  ADJ.enviando = E.ocupado = true; pintarAdjuntos(); 
  for (const a of van) {
    $('[data-adjenviar]').textContent = van.length > 1 ? `Enviando ${n + 1} de ${van.length}…` : 'Enviando…';
    try {
      const { data } = await cliente.auth.getSession(), f = new FormData();
      f.append('conversacion_id', id); if (pie) f.append('texto', pie);
      f.append('archivo', a.blob, a.clase === 'imagen' ? 'foto.jpg' : a.nombre);
      const r = await fetch(SUPABASE_URL + '/functions/v1/panel', { method: 'POST', headers: { apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: f }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error('archivo ' + r.status), { amable: j.error });
      ultima = j; n++; pie = ''; $('#pieAdjunto').value = '';
      if (a.url) URL.revokeObjectURL(a.url); ADJ.lista = ADJ.lista.filter((x) => x !== a);
    } catch (e) { console.error(e); error = e.amable || 'No se pudo enviar. Revisa tu internet e inténtalo otra vez.'; break; }
  }
  ADJ.enviando = E.ocupado = false; cargarUso();
  if (error) pintarAdjuntos((n ? `${n === 1 ? 'Se envió 1' : `Se enviaron ${n}`}. ` : '') + error);
  else { soltarAdjuntos(); ventana.close(); avisar(ultima?.aviso || (n === 1 ? 'Enviado.' : `Se enviaron los ${n} archivos.`) + (ultima?.pausa_hasta && !antes ? ` El bot se calla ${minutosPausa()}.` : ''), !!ultima?.aviso); }
  try { await traer(); } catch (e) { console.error(e); }
  ultimo = ''; pintar(!error);
}
function escogerAdjuntos() {
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: ADJ_ACEPTA, id: 'escogerAdjunto', hidden: true });
  $('#escogerAdjunto')?.remove(); document.body.append(i);
  i.addEventListener('change', () => { agregarAdjuntos(i.files); i.remove(); }); i.click();
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-adjuntar],[data-adjquitar],[data-adjenviar],[data-adjcancelar],[data-abrir]'); if (!b) return;
  const d = b.dataset;
  if ('adjuntar' in d) return escogerAdjuntos();
  if ('adjenviar' in d) return enviarAdjuntos();
  if ('adjcancelar' in d) return ventana.close();
  if (d.adjquitar) {
    const a = ADJ.lista.find((x) => x.id === d.adjquitar); if (a?.url) URL.revokeObjectURL(a.url);
    ADJ.lista = ADJ.lista.filter((x) => x !== a); return ADJ.lista.length ? pintarAdjuntos() : ventana.close();
  }
  const u = await enlaceFoto(d.abrir); // ver un video o documento ya enviado
  ventana.innerHTML = (!u ? '<p style="margin-bottom:14px">Este archivo ya no está guardado. Puedes verlo en WhatsApp.</p>' : d.clase === 'video' ? `<video src="${escapar(u)}" controls playsinline style="display:block;max-width:100%;max-height:70vh;margin-bottom:14px"></video>` : `<h2 style="overflow-wrap:anywhere">${escapar(d.nombre)}</h2><p style="margin:12px 0"><a class="boton" href="${escapar(u)}&download=${encodeURIComponent(d.nombre)}">Descargar</a></p>`) + '<button type="button" class="claro" data-cerrar>Cerrar</button>';
  ventana.showModal();
});
ventana.addEventListener('cancel', (e) => { if (ADJ.enviando) e.preventDefault(); });
ventana.addEventListener('close', () => { if (ADJ.chat && !ADJ.enviando) soltarAdjuntos(); });
// En el computador también se puede pegar una captura o arrastrar los archivos al chat.
document.addEventListener('paste', (e) => { if (e.clipboardData?.files.length && E.chat && E.sec === 'chats' && (!ventana.open || ADJ.chat)) { e.preventDefault(); agregarAdjuntos(e.clipboardData.files); } });
const sobreElChat = (e) => E.chat && E.sec === 'chats' && !ADJ.enviando && [...(e.dataTransfer?.types || [])].includes('Files');
document.addEventListener('dragover', (e) => { if (sobreElChat(e)) e.preventDefault(); });
document.addEventListener('drop', (e) => { if (sobreElChat(e)) { e.preventDefault(); agregarAdjuntos(e.dataTransfer.files); } });
