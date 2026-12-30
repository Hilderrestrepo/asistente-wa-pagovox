// Grabar una nota de voz en el chat y enviarla. WhatsApp la muestra como nota de voz si va en OGG con Opus.
const VOZ = { estado: '', chat: null, rec: null, trozos: [], inicio: 0, seg: 0, blob: null, url: '', reloj: 0 };
const VOZ_MAX = 300; // segundos
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 006 6.9V22h2v-3.1A7 7 0 0019 12z"/></svg>';
const puedeGrabar = () => !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder;

// El formulario de abajo del chat cambia según se esté escribiendo, grabando o revisando la grabación.
function compositor(c) {
  if (VOZ.estado && VOZ.chat === c.id) {
    if (VOZ.estado === 'grabando' || VOZ.estado === 'pidiendo') return `<div class="voz"><span class="grabando">● Grabando <b data-reloj>${minSeg(VOZ.seg)}</b></span><button type="button" class="texto" data-voz="borrar">Cancelar</button><button type="button" data-voz="parar">Listo</button></div>`;
    return `<div class="voz">${cuadroAudio(VOZ.url)}<button type="button" class="texto" data-voz="borrar">Borrar</button><button type="button" data-voz="enviar">Enviar audio</button></div>`;
  }
  return `<form id="envio"><button type="button" class="mic" data-adjuntar aria-label="Enviar una foto, video o documento" title="Enviar una foto, video o documento">${CLIP}</button><textarea id="texto" aria-label="Tu mensaje" placeholder="Mensaje" maxlength="4000">${escapar(E.borrador[c.id])}</textarea>${puedeGrabar() ? `<button type="button" class="mic" data-voz="grabar" aria-label="Grabar un audio">${MIC}</button>` : ''}<button type="submit">Enviar</button></form>`;
}

function borrarVoz() {
  clearInterval(VOZ.reloj);
  const rec = VOZ.rec;
  VOZ.rec = null;
  if (rec) { rec.onstop = null; if (rec.state !== 'inactive') rec.stop(); rec.stream.getTracks().forEach((t) => t.stop()); }
  if (VOZ.url) { if (S.ruta === VOZ.url) { SON.pause(); S.ruta = ''; SON.removeAttribute('src'); } URL.revokeObjectURL(VOZ.url); }
  Object.assign(VOZ, { estado: '', chat: null, trozos: [], seg: 0, blob: null, url: '' });
}

async function grabar() {
  borrarVoz();
  Object.assign(VOZ, { estado: 'pidiendo', chat: E.chat });
  pintar();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); } catch (e) {
    console.error(e); borrarVoz(); pintar();
    return avisar('No pude usar el micrófono. Dale permiso al panel y vuelve a intentarlo.', true);
  }
  if (VOZ.estado !== 'pidiendo') return stream.getTracks().forEach((t) => t.stop()); // canceló mientras tanto
  const tipo = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32000 });
  rec.ondataavailable = (e) => { if (e.data.size) VOZ.trozos.push(e.data); };
  rec.onstop = terminarVoz;
  Object.assign(VOZ, { estado: 'grabando', rec, inicio: Date.now() });
  rec.start();
  VOZ.reloj = setInterval(() => {
    if (E.chat !== VOZ.chat || E.sec !== 'chats') { borrarVoz(); return; } // se fue del chat: no se sigue grabando
    VOZ.seg = Math.floor((Date.now() - VOZ.inicio) / 1000);
    const r = document.querySelector('[data-reloj]');
    if (r) r.textContent = minSeg(VOZ.seg);
    if (VOZ.seg >= VOZ_MAX) parar();
  }, 500);
  pintar();
}
function parar() {
  if (VOZ.estado !== 'grabando') return borrarVoz();
  clearInterval(VOZ.reloj);
  VOZ.rec.stop();
}
async function terminarVoz() {
  const rec = VOZ.rec;
  rec.stream.getTracks().forEach((t) => t.stop());
  try {
    let blob = new Blob(VOZ.trozos, { type: rec.mimeType });
    if (/webm/.test(rec.mimeType)) blob = new Blob([webmAOgg(new Uint8Array(await blob.arrayBuffer()))], { type: 'audio/ogg' });
    if (Date.now() - VOZ.inicio < 800 || blob.size < 200) { borrarVoz(); avisar('El audio quedó muy corto.', true); }
    else Object.assign(VOZ, { estado: 'listo', rec: null, blob, url: URL.createObjectURL(blob) });
  } catch (e) {
    console.error(e); borrarVoz(); avisar('No se pudo preparar el audio. Inténtalo otra vez.', true);
  }
  ultimo = ''; pintar();
}

function enviarVoz(boton) {
  const id = VOZ.chat, blob = VOZ.blob, antes = E.chats.some((c) => c.id === id && enHumano(c));
  if (!blob) return;
  hacer(boton, async () => {
    const { data } = await cliente.auth.getSession();
    const f = new FormData();
    f.append('conversacion_id', id);
    f.append('audio', blob, /mp4/.test(blob.type) ? 'nota.m4a' : 'nota.ogg');
    const r = await fetch(SUPABASE_URL + '/functions/v1/panel', { method: 'POST', headers: { apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: f });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error('envío'), { amable: j.error });
    borrarVoz(); cargarUso();
    if (j.aviso) avisar(j.aviso, true);
    else if (j.pausa_hasta && !antes) avisar(`Tomaste la conversación. El bot se calla ${minutosPausa()}.`);
  });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-voz]'); if (!b) return;
  const que = b.dataset.voz;
  if (que === 'grabar') grabar();
  else if (que === 'parar') parar();
  else if (que === 'borrar') { borrarVoz(); pintar(); }
  else enviarVoz(b);
});

// El celular graba en WebM; las mismas piezas de Opus se pasan a OGG, sin volver a comprimir.
function webmAOgg(b) {
  let p = 0, cabeza = null;
  const piezas = [], abrir = new Set([0x18538067, 0x1654ae6b, 0xae, 0x1f43b675, 0xa0]); // partes que se leen por dentro
  const numero = (conMarca) => {
    const primero = b[p]; let largo = 1, m = 0x80;
    while (m && !(primero & m)) { m >>= 1; largo++; }
    if (!m || p + largo > b.length) { p = b.length; return -1; }
    let v = conMarca ? primero : primero & (m - 1), todos = !conMarca && v === m - 1;
    for (let i = 1; i < largo; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 255) todos = false; }
    p += largo;
    return todos ? -2 : v; // -2: tamaño desconocido
  };
  while (p < b.length) {
    const id = numero(true), n = numero(false);
    if (id < 0 || n === -1) break;
    if (abrir.has(id)) continue;
    if (n < 0) break;
    const fin = p + n;
    if (id === 0x63a2) cabeza = b.slice(p, fin);
    else if (id === 0xa3 || id === 0xa1) {
      numero(false); p += 3; // pista, tiempo y marcas
      if (fin <= b.length && fin > p) piezas.push(b.slice(p, fin));
    }
    p = fin;
  }
  if (!cabeza || !piezas.length) throw new Error('grabación sin audio');

  const tabla = Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
  const paginas = [], serie = (Math.random() * 0xffffffff) >>> 0;
  let orden = 0, muestras = 0;
  const pagina = (paquetes, marca, posicion) => {
    const tramos = [];
    for (const q of paquetes) { for (let n = q.length; n >= 255; n -= 255) tramos.push(255); tramos.push(q.length % 255); }
    const o = new Uint8Array(27 + tramos.length + paquetes.reduce((s, q) => s + q.length, 0)), v = new DataView(o.buffer);
    o.set([79, 103, 103, 83, 0, marca]);
    v.setUint32(6, posicion % 2 ** 32, true); v.setUint32(10, Math.floor(posicion / 2 ** 32), true);
    v.setUint32(14, serie, true); v.setUint32(18, orden++, true);
    o[26] = tramos.length; o.set(tramos, 27);
    let i = 27 + tramos.length;
    for (const q of paquetes) { o.set(q, i); i += q.length; }
    let crc = 0;
    for (const x of o) crc = ((crc << 8) ^ tabla[((crc >>> 24) ^ x) & 255]) >>> 0;
    v.setUint32(22, crc, true);
    paginas.push(o);
  };
  // Duración de cada pieza de Opus, en muestras de 48.000 por segundo.
  const dura = (q) => {
    const c = q[0] >> 3, cada = c < 12 ? [480, 960, 1920, 2880][c % 4] : c < 16 ? [480, 960][c % 2] : [120, 240, 480, 960][c % 4];
    return cada * ([1, 2, 2][q[0] & 3] ?? (q[1] & 63));
  };
  pagina([cabeza], 2, 0);
  const letras = (x) => Array.from(x, (l) => l.charCodeAt(0));
  pagina([Uint8Array.from([...letras('OpusTags'), 5, 0, 0, 0, ...letras('panel'), 0, 0, 0, 0])], 0, 0); // quién lo grabó y cero comentarios
  let grupo = [], tramos = 0;
  piezas.forEach((q, i) => {
    grupo.push(q); tramos += Math.floor(q.length / 255) + 1; muestras += dura(q);
    const sig = piezas[i + 1];
    if (!sig || grupo.length >= 50 || tramos + Math.floor(sig.length / 255) + 1 > 255) { pagina(grupo, sig ? 0 : 4, muestras); grupo = []; tramos = 0; }
  });
  const salida = new Uint8Array(paginas.reduce((s, x) => s + x.length, 0));
  paginas.reduce((i, x) => (salida.set(x, i), i + x.length), 0);
  return salida;
}
