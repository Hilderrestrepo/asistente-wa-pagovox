// Respuestas en audio dentro de cada negocio (solo el administrador).
let VOZ = {};
const NIVELES = [['apagado', 'Apagado'], ['pocos', 'Pocos: solo si el cliente manda audio'], ['normal', 'Normal: también preguntas cortas'], ['muchos', 'Muchos: casi toda la conversación']];
const minutosDe = (seg) => (Number(seg) / 60).toLocaleString('es-CO', { maximumFractionDigits: 1 });
const opciones = (lista, actual) => lista.map(([v, t]) => `<option value="${v}"${String(v) === String(actual) ? ' selected' : ''}>${t}</option>`).join('');

function formaVoz(n) {
  const v = VOZ[n.id];
  if (!v) return '';
  return `<form class="precio-negocio voz-admin" data-voz="${n.id}"><h3>Respuestas en audio</h3>
    <p class="sub">${minutosDe(v.usados)} de ${v.minutos} minutos usados (${enMiles(v.letras)} letras). Se renueva el ${fechaDe(v.renueva + 'T12:00:00')}.</p>
    <label for="vn_${n.id}">Cuánto audio</label><select id="vn_${n.id}" name="nivel">${opciones(NIVELES, v.nivel)}</select>
    <label for="vm_${n.id}">Minutos al mes</label><input id="vm_${n.id}" name="minutos" inputmode="numeric" autocomplete="off" value="${v.minutos}">
    <label for="vv_${n.id}">Código de la voz</label><input id="vv_${n.id}" name="voz" autocomplete="off" value="${escapar(v.voz)}">
    <label for="vs_${n.id}">Velocidad</label><select id="vs_${n.id}" name="velocidad">${opciones([[0.9, 'Pausada'], [1, 'Normal'], [1.1, 'Un poco rápida'], [1.2, 'Rápida']], Number(v.velocidad))}</select>
    <label for="vc_${n.id}">Calidad</label><select id="vc_${n.id}" name="modelo">${opciones([['eleven_multilingual_v2', 'Natural'], ['eleven_flash_v2_5', 'Económica (gasta la mitad)']], v.modelo)}</select>
    <label class="opcion"><input type="checkbox" name="frases"${v.frases_cliente ? ' checked' : ''}><span><b>El cliente puede grabar sus frases</b><span class="sub">Le aparece «Mis frases en audio» en su panel.</span></span></label>
    <div class="botones"><button type="submit">Guardar</button><button type="button" class="claro" data-probarvoz>Oír prueba</button></div>
    ${v.guardados.length ? `<details class="guia"><summary>Audios guardados (${v.guardados.length})</summary>${v.guardados.map((g) => `<div class="prod"><b>${escapar(g.tema)}</b><p class="sub">${escapar(g.texto)} · reenviado ${enMiles(g.usos)} veces</p><div class="botones"><button type="button" class="claro" data-oirguardado="${g.id}">Oír</button><button type="button" class="claro rojo" data-borrarguardado="${g.id}">Borrar</button></div></div>`).join('')}</details>` : ''}
    <p class="mensaje" role="status"></p></form>`;
}

const sonidoVoz = new Audio();
async function oirVoz(boton, datos) {
  const m = boton.closest('form').querySelector('.mensaje'), decir = (t, c = '') => { m.textContent = t; m.className = 'mensaje ' + c; };
  boton.disabled = true; decir('Preparando el audio…');
  try {
    const { data } = await cliente.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/whatsapp-webhook/voz`, { method: 'POST', headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${data.session.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(datos) });
    const x = await r.json();
    if (!r.ok) throw new Error(x.error);
    sonidoVoz.src = `data:${x.mime};base64,${x.audio}`; await sonidoVoz.play(); decir('');
  } catch (e) { console.error(e); decir(e.message || 'No se pudo reproducir.', 'error'); }
  boton.disabled = false;
}
async function guardarVoz(agente, cambio, aviso) {
  const { data, error } = await cliente.rpc('admin_voz', { p_agente: agente, p_cambio: cambio });
  if (error) { console.error(error); return avisar('No se pudo guardar. Revisa el código de la voz y los minutos.', true); }
  VOZ = data; avisar(aviso); pintarNegocios();
}
document.addEventListener('submit', (e) => {
  const id = e.target.dataset?.voz; if (!id) return;
  e.preventDefault();
  const f = e.target.elements;
  guardarVoz(id, { nivel: f.nivel.value, minutos: Number(f.minutos.value.replace(/\D/g, '') || 0), voz: f.voz.value.trim(), velocidad: Number(f.velocidad.value), modelo: f.modelo.value, frases_cliente: f.frases.checked }, 'Guardado.');
});
document.addEventListener('click', (e) => {
  const probar = e.target.closest('[data-probarvoz]'), oir = e.target.closest('[data-oirguardado]'), borrar = e.target.closest('[data-borrarguardado]');
  if (probar) { const f = probar.closest('form').elements; oirVoz(probar, { voz: f.voz.value.trim(), velocidad: Number(f.velocidad.value), modelo: f.modelo.value }); }
  if (oir) oirVoz(oir, { accion: 'oir', id: oir.dataset.oirguardado });
  if (borrar) {
    if (borrar.dataset.seguro !== 'si') { borrar.dataset.seguro = 'si'; borrar.textContent = '¿Seguro? Sí, borrar'; return; }
    guardarVoz(borrar.closest('form').dataset.voz, { borrar_guardado: borrar.dataset.borrarguardado }, 'Audio borrado.');
  }
});
