// La aplicación avisa cada minuto que sigue abierta. De ahí sale quién la tiene abierta y el aviso de los clientes de la noche.
const PR = { id: '', tipo: '', token: '', recien: 0, luego: 0, manana: null, visto: '', ocupado: false };
async function empezarPresencia() {
  try { PR.id = localStorage.getItem('aparato') || ''; if (!PR.id) localStorage.setItem('aparato', PR.id = crypto.randomUUID()); } catch (_) { return; } // sin guardado local cada recarga sería un aparato nuevo
  PR.tipo = esAndroid || esIphone ? 'cel' : 'pc';
  if (abiertaComoApp()) despertarAudio(); // la aplicación instalada puede sonar sin que nadie la toque
  await avisarPresencia(true);
  setInterval(avisarPresencia, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) avisarPresencia(); });
  addEventListener('pagehide', () => { if (PR.token) fetch(SUPABASE_URL + '/rest/v1/rpc/estoy_aqui', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + PR.token }, body: JSON.stringify({ p_aparato: PR.id, p_tipo: PR.tipo, p_fuera: true }) }).catch(() => {}); });
}
async function avisarPresencia(inicio) {
  if (PR.ocupado || (PR.tipo === 'cel' && document.hidden)) return;
  PR.ocupado = true;
  try {
    PR.token = (await cliente.auth.getSession()).data.session?.access_token || '';
    if (PR.token) {
      let { data, error } = await cliente.rpc('estoy_aqui', { p_aparato: PR.id, p_tipo: PR.tipo, p_inicio: inicio === true });
      if (error) throw error;
      if (data?.recien) { PR.recien = Date.now(); PR.luego = 0; }
      if (data?.revisar && Date.now() >= PR.luego) {
        const r = await pedirTimbre({ accion: 'manana', recien: Date.now() - PR.recien < 5 * 60000, tipo: PR.tipo });
        PR.luego = Date.now() + (r.espera || 60000);
        if (r.listo) ({ data } = await cliente.rpc('estoy_aqui', { p_aparato: PR.id, p_tipo: PR.tipo }));
      }
      PR.manana = data?.manana || null; pintarManana();
    }
  } catch (e) { console.error('presencia', e); }
  PR.ocupado = false;
}
function pintarManana() {
  const m = PR.manana; let d = $('#dlgManana');
  if (!m || PR.visto === m.dia) { if (d?.open) d.close(); return; } // alguien ya tocó «Enterado»
  if (d?.open) return;
  // No se le atraviesa a quien está escribiendo.
  if (document.querySelector('dialog[open]') || (/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName) && document.activeElement.value)) return setTimeout(pintarManana, 15000);
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgManana'; document.body.append(d); d.addEventListener('cancel', (e) => { e.preventDefault(); enterado(); }); }
  const si = m.datos.filter((x) => x.necesita), no = m.datos.filter((x) => !x.necesita), n = m.datos.length;
  const fila = (x) => `<button type="button" class="fila-noche" data-noche="${escapar(x.chat)}"><span><b>${escapar(x.nombre || telBonito(x.telefono) || 'Cliente')}</b><time>${cuando(x.hora)}</time></span><small>${escapar((typeof resumenMensaje === 'function' ? resumenMensaje(x.texto) : x.texto) || '')}</small>${x.motivo ? `<small class="${x.necesita ? 'rojo' : ''}">${escapar(x.motivo)}</small>` : ''}</button>`;
  d.innerHTML = `<h2>☀️ ${n === 1 ? 'Escribió 1 cliente' : `Escribieron ${n} clientes`} mientras ${EMP ? 'estaba' : 'estabas'} cerrado</h2><p class="sub">Desde ${cuando(m.desde)}</p>
    <div class="noche">${si.length ? `<h3 class="rojo">${si.length === 1 ? 'Necesita' : 'Necesitan'} que ${si.length === 1 ? 'lo' : 'los'} atiendan (${si.length})</h3>${si.map(fila).join('')}` : ''}${no.length ? `<h3>Los atendió el bot (${no.length})</h3>${no.map(fila).join('')}` : ''}</div>
    <div class="botones"><button type="button" data-noche="">Enterado</button></div><p class="sub">Toca un cliente para abrir su chat. Al tocar «Enterado» se quita en todos los aparatos.</p>`;
  d.showModal();
  if (si.length && leido('timbre_sonido') !== 'no') { dingDong(); setTimeout(dingDong, 3500); }
}
async function enterado() {
  PR.visto = PR.manana?.dia || PR.visto; $('#dlgManana')?.close();
  const { error } = await cliente.rpc('enterado_manana'); if (error) console.error(error);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-noche]'); if (!b) return;
  enterado().then(() => { if (b.dataset.noche) location.href = 'panel.html#chat-' + b.dataset.noche; });
});

// ---------- Para el dueño, en Empleados ----------
let quienPintado = '';
async function cargarQuien() {
  const z = $('#zonaQuien'); if (!z || document.hidden || z.hidden) return;
  const { data, error } = await cliente.rpc('quien_esta');
  if (error) return console.error(error);
  if (!data) { z.innerHTML = quienPintado = ''; return; }
  const gente = [[null, 'Tú'], ...(EM.lista || []).map((e) => [e.nombre, e.nombre])], m = data.manana;
  const aparato = (a) => `<li class="${a.abierta ? 'on' : ''}"><i aria-hidden="true"></i><span>${a.tipo === 'pc' ? 'Computador' : 'Celular'}: ${a.abierta ? `<b>abierta ahora</b>, desde ${cuando(a.desde)}` : `cerrada. Última vez ${cuando(a.visto)}`}</span></li>`;
  const html = `<h2>Quién tiene la aplicación abierta</h2>${gente.map(([k, n]) => {
    const suyos = data.aparatos.filter((a) => (a.empleado || null) === k), ult = data.mensajes[k || ''];
    return `<div class="quien-esta"><b>${escapar(n)}</b><ul>${suyos.slice(0, 4).map(aparato).join('') || '<li><i aria-hidden="true"></i>Todavía no la ha abierto</li>'}</ul>${ult ? `<small>Último mensaje que escribió: ${cuando(ult)}</small>` : ''}</div>`;
  }).join('')}${m?.n ? `<p class="sub">Clientes de la noche: ${m.n}. ${m.en ? `${escapar(m.por || 'Tú')} ${m.por ? 'los vio' : 'los viste'} ${cuando(m.en)}` : 'Nadie ha tocado «Enterado».'}</p>` : ''}
    <p class="sub">Que esté abierta no quiere decir que la estén mirando. En el celular solo cuenta mientras la tienen en pantalla. Cuéntales a tus empleados que puedes ver esto.</p>`;
  if (html !== quienPintado) z.innerHTML = quienPintado = html;
}
setInterval(cargarQuien, 20000);
