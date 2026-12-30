// Audios y fotos dentro del chat. Un solo reproductor: aunque el chat se vuelva a dibujar, el audio sigue sonando.
const SON = new Audio(); SON.preload = 'none';
const S = { ruta: '', vel: 1, falla: {} };
const minSeg = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const TOCAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>', PAUSAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const cuadroAudio = (ruta) => `<span class="audio" data-audio="${escapar(ruta)}"><button type="button" class="tocar" data-tocar aria-label="Oír el audio">${TOCAR}</button><span class="cual"><span data-estado>Mensaje de audio</span><i><b></b></i></span><button type="button" class="vel" data-vel aria-label="Velocidad">1×</button></span>`;
function pintarAudios() {
  document.querySelectorAll('[data-audio]').forEach((x) => {
    const mio = x.dataset.audio === S.ruta, suena = mio && !SON.paused, dura = Number.isFinite(SON.duration) ? SON.duration : 0, b = x.querySelector('[data-tocar]');
    if (b.dataset.suena !== String(suena)) { b.dataset.suena = suena; b.innerHTML = suena ? PAUSAR : TOCAR; b.setAttribute('aria-label', suena ? 'Pausar el audio' : 'Oír el audio'); }
    const t = S.falla[x.dataset.audio] || (mio && (suena || SON.currentTime) ? minSeg(SON.currentTime) + (dura ? ' de ' + minSeg(dura) : '') : 'Mensaje de audio'), e = x.querySelector('[data-estado]');
    if (e.textContent !== t) e.textContent = t;
    x.querySelector('i b').style.width = mio && dura ? Math.min(100, SON.currentTime / dura * 100) + '%' : 0;
    x.querySelector('[data-vel]').textContent = String(S.vel).replace('.', ',') + '×';
  });
}
['play', 'pause', 'timeupdate', 'durationchange'].forEach((e) => SON.addEventListener(e, pintarAudios));
SON.addEventListener('ended', () => { SON.currentTime = 0; pintarAudios(); });
async function tocar(ruta) {
  if (S.ruta === ruta && SON.src) { if (SON.paused) await SON.play(); else SON.pause(); return; }
  SON.pause(); S.ruta = ruta; delete S.falla[ruta];
  const u = ruta.startsWith('blob:') ? ruta : await enlaceFoto(ruta); // blob: lo que se acaba de grabar
  if (S.ruta !== ruta) return; // tocó otro mientras tanto
  if (!u) { S.ruta = ''; S.falla[ruta] = 'Este audio ya no está guardado'; return pintarAudios(); }
  SON.src = u; SON.playbackRate = SON.defaultPlaybackRate = S.vel;
  await SON.play();
}
document.addEventListener('click', async (e) => {
  const x = e.target.closest('[data-audio]'); if (!x) return;
  if (e.target.closest('[data-vel]')) { S.vel = { 1: 1.5, 1.5: 2, 2: 1 }[S.vel]; SON.playbackRate = SON.defaultPlaybackRate = S.vel; return pintarAudios(); }
  if (!e.target.closest('[data-tocar]')) return;
  const ruta = x.dataset.audio;
  try { await tocar(ruta); } catch (y) {
    if (y.name === 'AbortError') return; // lo pausó antes de que empezara
    console.error(y); S.falla[ruta] = 'No se pudo reproducir. Tócalo otra vez'; S.ruta = ''; SON.removeAttribute('src'); pintarAudios();
  }
});

// Lo que va dentro del globo de cada mensaje.
function dentroDelMensaje(m) {
  const as = m.adjuntos || [], ruta = (a) => `${E.agente.id}/${a.media_id}`, audio = as.find((a) => a.tipo === 'audio' && a.media_id);
  if (/^\[audio\]/.test(m.texto || '')) {
    const t = m.texto.replace(/^\[audio\]\s*/, '');
    return `${audio ? cuadroAudio(ruta(audio)) : ''}${t ? `<span class="dijo">🎤 Audio: «${escapar(t)}»</span>` : m.leyendo ? '<span class="dijo">🎤 Pasando a texto…</span>' : m.autor === 'persona' ? (audio ? '' : '<span class="dijo">🎤 Audio</span>') : `<span class="dijo rojo">🎤 No se pudo pasar a texto.${audio ? ' Óyelo y contéstale tú.' : ''}</span>`}`;
  }
  const propias = as.filter((a) => a.tipo === 'producto' && String(a.url).startsWith(SUPABASE_URL + '/storage/v1/object/public/productos/'));
  const fotos = as.filter((a) => a.media_id && !['audio', 'video', 'documento'].includes(a.tipo)), sueltos = as.filter((a) => a.media_id && ['video', 'documento'].includes(a.tipo));
  const vistas = fotos.map((a) => `<button type="button" class="foto en-chat" data-foto="${escapar(ruta(a))}" aria-label="Ver la foto en grande"><span>Cargando foto…</span></button>`).join('') + propias.map((a) => `<img class="foto-enviada" src="${escapar(a.url)}" alt="Foto que envió el bot" loading="lazy">`).join('')
    + sueltos.map((a) => { const n = a.nombre || (a.tipo === 'video' ? 'Video' : 'Archivo'); return `<button type="button" class="suelto" data-abrir="${escapar(ruta(a))}" data-clase="${a.tipo}" data-nombre="${escapar(n)}">${a.tipo === 'video' ? '🎬 Ver el video' : '📄 ' + escapar(n)}</button>`; }).join('');
  let t = m.texto || '';
  if (vistas) t = t.replace(/^\[(?:foto|video|archivo)(?::[^\]]*)?\]\s*/, '');
  else if (m.autor === 'cliente' && /^\[foto\]/.test(t)) t = t.replace(/^\[foto\]/, '📷 Foto que no quedó guardada.');
  t = t.replace(/^\[video\]/, '🎬 Video.').replace(/^\[archivo: ([^\]]*)\]/, '📄 $1.');
  return vistas + (t ? `<span class="dijo">${escapar(t)}</span>` : '');
}
const resumenMensaje = (t) => String(t ?? '').replace(/^\[audio\]\s*$/, '🎤 Audio').replace(/^\[audio\]\s*/, '🎤 ').replace(/^\[foto\]\s*$/, '📷 Foto').replace(/^\[foto\]\s*/, '📷 ').replace(/^\[video\]\s*$/, '🎬 Video').replace(/^\[video\]\s*/, '🎬 ').replace(/^\[archivo: ([^\]]*)\]\s*/, '📄 $1 ');
