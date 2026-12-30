// Lo que sale del chat: aparece de una vez y viaja por detrás, en orden. Los chulitos dicen en qué va cada mensaje.
const SAL = { lista: [], corren: new Set() };
const pendientes = () => SAL.lista.some((s) => s.estado !== 'enviado');
const CHULO = '<path d="M1.5 6.5l3.5 3.5L12 2.5"/>', CHULOS = '<path d="M1.5 6.5l3.5 3.5L12 2.5M8.5 9.6l.6.4L16.5 2.5"/>';
const signo = (clase, dice, dibujo, ancho = 18) => `<span class="llego ${clase}" role="img" aria-label="${dice}" title="${dice}"><svg viewBox="0 0 ${ancho} 12" width="${ancho}" height="12" aria-hidden="true">${dibujo}</svg></span>`;
const ENTREGA = {
  saliendo: () => signo('', 'Saliendo', '<circle cx="6" cy="6" r="4.8"/><path d="M6 3.2V6l2 1.3"/>', 12),
  enviado: () => signo('', 'Enviado', CHULO, 14),
  entregado: () => signo('', 'Le llegó al cliente', CHULOS),
  leido: () => signo('leido', 'El cliente lo leyó', CHULOS),
  fallo: () => '<span class="llego mal">⚠️ No le llegó</span>',
};
const marcaEntrega = (m) => m.autor === 'cliente' ? '' : ENTREGA[m.entrega]?.() || '';

// Los que ya volvieron de la base se quitan de aquí, para no verlos dos veces.
function recogerEnviados(chat, msgs) {
  const ya = new Map(msgs.map((m) => [m.id, m]));
  SAL.lista = SAL.lista.filter((s) => {
    const m = s.chat === chat && ya.get(s.id); if (!m) return true;
    const a = m.adjuntos?.[0]; // la foto o el audio ya está aquí: no hay que volver a bajarlo
    if (s.url && a?.media_id) enlaces[`${E.agente.id}/${a.media_id}`] = { url: s.url, hasta: Infinity };
    return false;
  });
}
function verSalida(chat) {
  return SAL.lista.filter((s) => s.chat === chat).map((s) => {
    const cosa = s.clase === 'audio' ? cuadroAudio(s.url) : s.clase === 'imagen' ? `<img class="foto-enviada" src="${escapar(s.url)}" alt="Foto que enviaste">` : s.clase ? `<span class="dijo">${s.clase === 'video' ? '🎬' : '📄'} ${escapar(s.nombre)}</span>` : '';
    const mal = s.estado === 'fallo';
    return `<div class="m persona${mal ? ' sin-salir' : ''}"><div>${quienEscribio({ autor: 'persona', origen: 'panel', empleado: EMP?.nombre })}${cosa}${s.texto ? `<span class="dijo">${escapar(s.texto)}</span>` : ''}${mal ? `<span class="llego mal" role="alert">⚠️ No salió. ${escapar(s.error)}</span><span class="otra-vez"><button type="button" data-reintentar="${s.id}">Reintentar</button><button type="button" class="texto" data-noenviar="${s.id}">Borrar</button></span>` : ''}<small>${cuando(s.en)}${mal ? '' : ENTREGA[s.estado]()}</small></div></div>`;
  }).join('');
}

// cosas: [{ texto, blob, clase, nombre, url }]
function enviarAlChat(chat, cosas) {
  for (const c of cosas) SAL.lista.push({ id: crypto.randomUUID(), chat, texto: '', en: new Date().toISOString(), estado: 'saliendo', error: '', ...c });
  pintar(true); correr(chat);
}
async function correr(chat) {
  if (SAL.corren.has(chat)) return; // ese chat ya va enviando, uno detrás de otro
  SAL.corren.add(chat);
  for (let s; (s = SAL.lista.find((x) => x.chat === chat && x.estado === 'saliendo'));) await mandar(s);
  SAL.corren.delete(chat);
  if (E.chat === chat) [2500, 6000].forEach((ms) => setTimeout(() => mirarEntrega(chat), ms));
}
async function mandar(s) {
  const c = E.chats.find((x) => x.id === s.chat), antes = !!c && enHumano(c);
  try {
    const { data } = await cliente.auth.getSession(), cabezas = { apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token };
    let body;
    if (s.blob) {
      body = new FormData(); body.append('conversacion_id', s.chat); body.append('id', s.id); if (s.texto) body.append('texto', s.texto);
      if (s.clase === 'audio') body.append('audio', s.blob, /mp4/.test(s.blob.type) ? 'nota.m4a' : 'nota.ogg');
      else body.append('archivo', s.blob, s.clase === 'imagen' ? 'foto.jpg' : s.nombre);
    } else { cabezas['content-type'] = 'application/json'; body = JSON.stringify({ conversacion_id: s.chat, id: s.id, texto: s.texto }); }
    const r = await fetch(SUPABASE_URL + '/functions/v1/panel', { method: 'POST', headers: cabezas, body }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error('envío ' + r.status), { amable: j.error });
    s.estado = 'enviado'; s.blob = null;
    if (c && !j.repetido) {
      const n = E.chats.find((x) => x.id === s.chat) || c;
      Object.assign(n, { autor: 'persona', texto: s.clase === 'audio' ? '[audio]' : s.clase ? `${{ imagen: '[foto]', video: '[video]' }[s.clase] || `[archivo: ${s.nombre}]`} ${s.texto}` : s.texto, enviado_en: s.en, empleado: EMP?.nombre || null, estado: 'humano', pausa_hasta: j.pausa_hasta, alerta: null });
      if (j.pausa_hasta && !antes && !j.aviso) avisar(`Tomaste la conversación. El bot se calla ${minutosPausa()}.`);
    }
    if (j.aviso) avisar(j.aviso, true);
    cargarUso();
  } catch (e) {
    console.error(e); s.estado = 'fallo'; s.error = e.amable || 'Revisa tu internet.';
    if (E.chat !== s.chat || E.sec !== 'chats') avisar(`Un mensaje para ${nombreDe(c)} no salió. Abre su chat para reintentar.`, true);
  }
  if (E.chat === s.chat) await mirarEntrega(s.chat); else if (!ventana.open) pintar();
}
async function mirarEntrega(chat) {
  if (E.chat !== chat) return;
  try { await traerMensajes(); } catch (e) { console.error(e); }
  if (!E.ocupado) pintar();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-reintentar],[data-noenviar]'); if (!b) return;
  const s = SAL.lista.find((x) => x.id === (b.dataset.reintentar || b.dataset.noenviar)); if (!s) return;
  if (b.dataset.noenviar) { SAL.lista = SAL.lista.filter((x) => x !== s); if (s.url) URL.revokeObjectURL(s.url); return pintar(); }
  s.estado = 'saliendo'; pintar(true); correr(s.chat);
});
addEventListener('beforeunload', (e) => { if (pendientes()) e.preventDefault(); });
