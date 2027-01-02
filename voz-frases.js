// «Mis frases en audio»: el negocio las escribe, las oye y las aprueba. Se graban una vez y se reenvían sin gastar.
let FRASES_VOZ = null, FRASE_NUEVA = false, FRASE_OCUPADA = false;
const BORRADOR_FRASE = {}; // lo que se está escribiendo, para no perderlo al repintar
const sonidoFrase = new Audio();
const minFrase = (seg) => (Number(seg) / 60).toLocaleString('es-CO', { maximumFractionDigits: 1 });

async function cargarFrases(cambio = null) {
  const { data, error } = await cliente.rpc('mis_frases', { p_cambio: cambio });
  if (error) throw error;
  FRASES_VOZ = data; pintarFrases(); return data;
}
async function empezarFrases() {
  try {
    const hay = await cargarFrases();
    const enlace = document.querySelector('[data-sec=frases]'); if (enlace) enlace.hidden = !hay;
    if (hay && document.getElementById('zonaSaludos')) await cargarSaludos();
  } catch (e) { console.error(e); }
}

const valorFrase = (f, campo) => BORRADOR_FRASE[f.id]?.[campo] ?? f[campo] ?? '';
const cambiada = (f) => ['tema', 'texto'].some((c) => valorFrase(f, c).trim() !== (f[c] ?? ''));
function estadoFrase(f) {
  if (f.id === 'nueva' || !f.grabada) return ['ocre', 'Falta oírla'];
  if (f.revisar) return ['rojo', 'Cambió tu información: óyela y vuelve a aprobarla' + (f.aprobada ? ' (se sigue enviando)' : '')];
  return f.aprobada ? ['verde', `Aprobada: el bot la envía${f.usos ? ` · enviada ${enMiles(f.usos)} veces` : ''}`] : ['ocre', 'Falta aprobarla'];
}
function tarjetaFrase(f) {
  const [color, estado] = estadoFrase(f), id = f.id;
  const aprobar = f.grabada && (!f.aprobada || f.revisar) && !cambiada(f);
  return `<form class="tarjeta" data-frase="${id}" style="padding:16px;margin-top:14px"><p class="fuerte ${color}">${estado}</p>
    <label for="ft_${id}">Cuando pregunten por</label><input id="ft_${id}" name="tema" maxlength="40" autocomplete="off" placeholder="ubicación" value="${escapar(valorFrase(f, 'tema'))}">
    <label for="fx_${id}">Lo que dice el audio</label><textarea id="fx_${id}" name="texto" maxlength="300" rows="3">${escapar(valorFrase(f, 'texto'))}</textarea>
    <label for="fe_${id}">Texto que llega debajo (opcional)</label><textarea id="fe_${id}" name="escrito" maxlength="1500" rows="2" placeholder="Dirección o enlace para copiar">${escapar(valorFrase(f, 'escrito'))}</textarea>
    <div class="botones"><button type="submit">Oír</button>${aprobar ? '<button type="button" data-fraseaccion="aprobar">Aprobar</button>' : ''}${f.aprobada ? '<button type="button" class="claro" data-fraseaccion="pausar">Dejar de enviar</button>' : ''}<button type="button" class="claro rojo" data-fraseaccion="borrar">Borrar</button></div>
    <p class="mensaje" role="status"></p></form>`;
}
function pintarFrases() {
  const z = document.getElementById('zonaFrases'); if (!z) return;
  if (!FRASES_VOZ) { z.innerHTML = '<p class="sub">Esta función todavía no está activa en tu negocio.</p>'; return; }
  const l = FRASES_VOZ.frases, quedan = Math.max(0, FRASES_VOZ.minutos * 60 - FRASES_VOZ.usados);
  const todas = FRASE_NUEVA ? [...l, { id: 'nueva', tema: '', texto: '', escrito: '' }] : l;
  z.innerHTML = `<p><b>Haz rendir tus minutos.</b> Graba tus preguntas más frecuentes (ubicación, horarios, domicilios). Cada frase gasta minutos <b>solo al grabarla</b>; después el bot la envía las veces que sea sin descontar nada.</p>
    <p class="sub">Te quedan ${minFrase(quedan)} de ${FRASES_VOZ.minutos} minutos este mes. Tus frases se han enviado ${enMiles(FRASES_VOZ.envios)} veces y te ahorraron ${minFrase(FRASES_VOZ.ahorrados)} minutos.</p>
    <p class="sub">1. Escribe o corrige. 2. Toca <b>Oír</b>. 3. Si te gusta, toca <b>Aprobar</b>. Los datos de cuentas para pagar van solo escritos.</p>
    <div class="botones">${l.length < 10 ? '<button type="button" data-frasesugerir>Llenar con mi información</button><button type="button" class="claro" data-frasenueva>Agregar una frase</button>' : ''}</div>
    <p class="mensaje" id="mensajeFrases" role="status"></p>${todas.map(tarjetaFrase).join('')}`;
}

async function pedirAudio(datos) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/whatsapp-webhook/voz`, { method: 'POST', headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${data.session.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(datos) });
  const x = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(x.error || 'No se pudo. Inténtalo otra vez.'), { amable: true });
  return x;
}
async function conFrase(boton, zona, espera, tarea) {
  if (FRASE_OCUPADA) return;
  FRASE_OCUPADA = true; boton.disabled = true; zona.textContent = espera; zona.className = 'mensaje';
  try { await tarea(); }
  catch (e) { console.error(e); zona.textContent = e.amable ? e.message : 'No se pudo. Revisa tu internet e inténtalo otra vez.'; zona.className = 'mensaje error'; }
  FRASE_OCUPADA = false; boton.disabled = false;
}
document.addEventListener('input', (e) => {
  const f = e.target.closest?.('[data-frase]'); if (!f || !e.target.name) return;
  (BORRADOR_FRASE[f.dataset.frase] ??= {})[e.target.name] = e.target.value;
  if (e.target.name !== 'escrito') f.querySelector('[data-fraseaccion=aprobar]')?.remove(); // primero hay que oír el cambio
});
document.addEventListener('submit', (e) => {
  const id = e.target.dataset?.frase; if (!id) return;
  e.preventDefault();
  const c = e.target.elements, datos = { accion: 'grabar_frase', id: id === 'nueva' ? null : id, tema: c.tema.value, texto: c.texto.value, escrito: c.escrito.value };
  conFrase(e.target.querySelector('[type=submit]'), e.target.querySelector('.mensaje'), 'Preparando el audio…', async () => {
    const x = await pedirAudio(datos);
    sonidoFrase.src = `data:${x.mime};base64,${x.audio}`;
    delete BORRADOR_FRASE[id]; if (id === 'nueva') FRASE_NUEVA = false;
    await cargarFrases();
    await sonidoFrase.play().catch(() => avisar('Ya quedó grabada. Toca Oír otra vez para escucharla.'));
  });
});
document.addEventListener('click', (e) => {
  const sugerir = e.target.closest('[data-frasesugerir]'), nueva = e.target.closest('[data-frasenueva]'), accion = e.target.closest('[data-fraseaccion]');
  if (nueva) { FRASE_NUEVA = true; pintarFrases(); document.getElementById('ft_nueva')?.focus(); }
  if (sugerir) conFrase(sugerir, document.getElementById('mensajeFrases'), 'Leyendo tu información…', async () => {
    const x = await pedirAudio({ accion: 'sugerir' });
    await cargarFrases();
    avisar(x.puestas ? 'Listo. Revísalas, óyelas y apruébalas.' : 'No encontré temas nuevos en tu información.');
  });
  if (accion) {
    const f = accion.closest('[data-frase]'), id = f.dataset.frase, que = accion.dataset.fraseaccion;
    if (que === 'borrar') {
      if (id === 'nueva') { FRASE_NUEVA = false; delete BORRADOR_FRASE.nueva; return pintarFrases(); }
      if (accion.dataset.seguro !== 'si') { accion.dataset.seguro = 'si'; accion.textContent = '¿Seguro? Sí, borrar'; return; }
    }
    conFrase(accion, f.querySelector('.mensaje'), 'Guardando…', async () => {
      // Si solo cambió el texto de abajo, se guarda antes de aprobar (no gasta minutos).
      if (que === 'aprobar' && BORRADOR_FRASE[id]) { const c = f.elements; await pedirAudio({ accion: 'grabar_frase', id, tema: c.tema.value, texto: c.texto.value, escrito: c.escrito.value }); delete BORRADOR_FRASE[id]; }
      await cargarFrases({ accion: que, id });
      avisar({ aprobar: 'Aprobada. El bot ya la puede enviar.', pausar: 'Listo. Ya no se envía.', borrar: 'Frase borrada.' }[que]);
    });
  }
});
