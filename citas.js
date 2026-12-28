// Citas: calendario del mes, la lista del día, los servicios y los avisos al mover o cancelar.
const C = { mes: null, diaVisto: null, citas: [], servicios: [], cupos: 1, listo: false, error: false };
const hoyIso = () => dia(Date.now());
const mediodiaDe = (iso) => new Date(iso + 'T12:00:00-05:00');
const diaBonito = (iso) => mediodiaDe(iso).toLocaleDateString('es-CO', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' });
const mesBonito = (m) => mediodiaDe(m + '-01').toLocaleDateString('es-CO', { timeZone: ZONA, month: 'long', year: 'numeric' });
const horaCampo = (f) => new Date(f).toLocaleTimeString('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit' });
const inicioDe = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);

async function cargarCitas() {
  C.mes ||= hoyIso().slice(0, 7); C.diaVisto ||= hoyIso();
  const [a, m] = C.mes.split('-').map(Number);
  const desde = inicioDe(C.mes + '-01', '00:00'), hasta = inicioDe(`${m === 12 ? a + 1 : a}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, '00:00');
  const [c, s, k] = await Promise.all([
    cliente.from('citas').select('*').eq('agente_id', E.agente.id).eq('estado', 'agendada').gte('inicio', desde.toISOString()).lt('inicio', hasta.toISOString()).order('inicio').limit(1000),
    cliente.from('servicios_cita').select('id,nombre,minutos').eq('agente_id', E.agente.id).order('nombre'),
    cliente.rpc('mis_cupos'),
  ]);
  C.error = !!(c.error || s.error || k.error);
  if (C.error) console.error(c.error || s.error || k.error);
  else { C.citas = c.data; C.servicios = s.data; C.cupos = k.data ?? 1; C.listo = true; }
}

function verCitas() {
  if (!prendida('citas')) return '<div class="hoja pila"><h1>Citas</h1><p class="vacio"><b>Las citas están apagadas</b>Préndelas en <a href="configuracion.html#funciones">Funciones</a>.</p></div>';
  if (!C.listo) return `<div class="hoja pila"><h1>Citas</h1><p class="vacio">${C.error ? 'No se pudo cargar. Revisa tu internet.' : 'Cargando…'}</p></div>`;
  const primero = mediodiaDe(C.mes + '-01'), antes = (primero.getUTCDay() + 6) % 7, [a, m] = C.mes.split('-').map(Number), dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const cuantas = {}; for (const c of C.citas) cuantas[dia(c.inicio)] = (cuantas[dia(c.inicio)] || 0) + 1;
  const celdas = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<b aria-hidden="true">${d}</b>`).join('') + '<span></span>'.repeat(antes) + Array.from({ length: dias }, (_, i) => {
    const iso = `${C.mes}-${String(i + 1).padStart(2, '0')}`, n = cuantas[iso] || 0;
    return `<button type="button" class="celda${iso === hoyIso() ? ' hoy' : ''}" data-diacita="${iso}" aria-pressed="${iso === C.diaVisto}" aria-label="${diaBonito(iso)}, ${n} citas">${i + 1}${n ? `<i>${n}</i>` : ''}</button>`;
  }).join('');
  const del = C.citas.filter((c) => dia(c.inicio) === C.diaVisto);
  const AVISO = { pendiente: ['ocre', 'Sin avisar'], sin_avisar: ['ocre', 'Sin avisar'], avisada: ['verde', 'Avisada'] };
  const filas = del.map((c) => `<article class="pago"><div class="datos"><div style="font-size:18px;font-weight:800">${horaDe(c.inicio)} · ${escapar(c.servicio)}</div><div>${escapar(c.nombre || telBonito(c.telefono) || 'Sin nombre')}</div><div class="sub">${c.telefono ? telBonito(c.telefono) + ' · ' : ''}${c.minutos} minutos${c.origen === 'bot' ? ' · la agendó el bot' : ''}</div>${AVISO[c.avisar] ? `<div class="fuerte ${AVISO[c.avisar][0]}">${AVISO[c.avisar][1]}</div>` : ''}</div>
    <div class="acc"><button type="button" class="claro" data-mover-cita="${c.id}">Mover</button><button type="button" class="no" data-cancelar-cita="${c.id}">Cancelar</button>${c.telefono ? `<button type="button" class="texto" data-avisar-cita="${c.id}">Avisarle</button>` : ''}${c.conversacion_id ? `<a href="#chats" data-irchat="${c.conversacion_id}">Abrir el chat</a>` : ''}</div></article>`).join('');
  const servicios = C.servicios.map((s) => `<li><span><b>${escapar(s.nombre)}</b> · ${s.minutos} minutos</span><button type="button" class="texto" data-quitar-servicio="${s.id}">Quitar</button></li>`).join('');
  return `<div class="hoja pila"><header class="cab-citas"><h1>Citas</h1><button type="button" data-nueva-cita${C.servicios.length ? '' : ' disabled'}>Nueva cita</button></header>
    ${C.servicios.length ? '' : '<p class="tarjeta vacio"><b>Primero agrega un servicio</b>Abajo escribes qué se agenda y cuánto dura. Sin eso el bot no da citas. Las horas salen de tu <a href="configuracion.html#horario">Horario</a>.</p>'}
    <div class="partes"><section class="tarjeta calendario" aria-label="Calendario"><div class="mes"><button type="button" class="claro" data-mes="-1" aria-label="Mes anterior">‹</button><h2>${mesBonito(C.mes)}</h2><button type="button" class="claro" data-mes="1" aria-label="Mes siguiente">›</button></div><div class="rejilla">${celdas}</div></section>
    <section class="pila" style="gap:12px"><h2 class="dia-visto">${diaBonito(C.diaVisto)}</h2><div class="tarjeta">${filas || '<p class="vacio">No hay citas este día.</p>'}</div></section></div>
    <section class="tarjeta servicios"><h2>Qué se agenda</h2>${servicios ? `<ul>${servicios}</ul>` : ''}
      <form id="formServicio" class="filtros"><div class="ancho"><label for="sNombre">Servicio</label><input id="sNombre" required maxlength="80" placeholder="Corte de cabello"></div><div><label for="sMin">Minutos</label><input id="sMin" type="number" required min="5" max="600" step="5" value="30"></div><button type="submit">Agregar</button></form>
      <label for="cupos">¿A cuántas personas atiendes a la misma hora?</label><input id="cupos" type="number" min="1" max="50" value="${C.cupos}" style="max-width:120px">
      <p class="sub" style="margin-top:8px">El bot solo ofrece horas dentro de tu <a href="configuracion.html#horario">Horario</a>.</p></section></div>`;
}

async function refrescarCitas() { await cargarCitas(); ultimo = ''; if (E.sec === 'citas') pintar(); }

function formCita(c) {
  const fecha = c ? dia(c.inicio) : (C.diaVisto >= hoyIso() ? C.diaVisto : hoyIso()), hora = c ? horaCampo(c.inicio) : '';
  const campos = `<label for="cFecha">Día</label><input id="cFecha" type="date" required min="${hoyIso()}" value="${fecha}"><label for="cHora">Hora</label><input id="cHora" type="time" required step="300" value="${hora}">`;
  ventana.innerHTML = c
    ? `<form id="formMover" data-cita="${c.id}"><h2>Mover la cita</h2><p class="sub">${escapar(c.nombre || telBonito(c.telefono) || 'Sin nombre')} · ${escapar(c.servicio)}</p>${campos}<div class="acc" style="margin-top:16px">${c.telefono ? '<button type="submit" value="avisar">Mover y avisar</button><button type="submit" value="callado" class="claro">Mover sin avisar</button>' : '<button type="submit" value="callado">Mover</button>'}<button type="button" class="texto" data-cerrar>Cancelar</button></div></form>`
    : `<form id="formNueva"><h2>Nueva cita</h2><label for="cNombre">Nombre</label><input id="cNombre" required maxlength="80"><label for="cTel">Celular (opcional)</label><input id="cTel" inputmode="tel" maxlength="20"><label for="cServ">Servicio</label><select id="cServ">${C.servicios.map((s) => `<option value="${s.id}">${escapar(s.nombre)} (${s.minutos} min)</option>`).join('')}</select>${campos}<div class="acc" style="margin-top:16px"><button type="submit" value="callado">Guardar</button><button type="submit" value="avisar" class="claro">Guardar y avisar</button><button type="button" class="texto" data-cerrar>Cancelar</button></div></form>`;
  ventana.showModal();
}
// Guarda en la base. Si esa hora ya está llena, pregunta antes de ponerla encima.
async function guardarCita(d) {
  let r = fallo(await cliente.rpc('mi_cita', d));
  if (r.lleno) {
    if (!confirm('A esa hora ya no hay cupo. ¿Guardarla de todas formas?')) return null;
    r = fallo(await cliente.rpc('mi_cita', { ...d, p_forzar: true }));
  }
  if (r.telefono_malo) throw Object.assign(new Error('teléfono'), { amable: 'Revisa el número de celular.' });
  if (!r.id) throw Object.assign(new Error('cita'), { amable: 'No se pudo guardar. Puede que la cita ya no exista o que las citas estén apagadas.' });
  return r.id;
}
async function avisarCita(id, tipo) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/panel', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify({ cita_id: id, tipo }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return avisar(j.error || 'No se pudo avisar. Inténtalo con el botón «Avisarle».', true);
  if (j.avisado) return avisar('Listo. Le avisamos por el chat.');
  if (j.texto) avisoAMano(id, j);
}
const POR_QUE = { '24h': 'Hace más de 24 horas que no te escribe, así que no puedo enviarlo solo.', sin_chat: 'No tiene un chat abierto contigo, así que no puedo enviarlo solo.', fallo: 'WhatsApp no aceptó el envío automático.' };
function avisoAMano(id, j) {
  ventana.innerHTML = `<h2>Envíale el aviso tú</h2><p class="sub">${POR_QUE[j.motivo] || ''}</p><p class="texto-aviso">${escapar(j.texto)}</p>
    <p><b>Se abrirá WhatsApp con el mensaje listo. Tienes que darle «Enviar» tú mismo.</b></p><p class="sub">Usa el WhatsApp del número de tu negocio. En el computador sirve WhatsApp Web o la aplicación.</p>
    <div class="acc" style="margin-top:14px"><a class="boton" target="_blank" rel="noopener" href="https://wa.me/${encodeURIComponent(j.telefono)}?text=${encodeURIComponent(j.texto)}">Abrir WhatsApp</a><button type="button" class="claro" data-copiar-aviso>Copiar mensaje</button><button type="button" class="texto" data-cerrar>Cerrar</button></div>
    <div class="ya-envio"><b>¿Ya enviaste el aviso?</b><button type="button" class="si" data-marca="avisada" data-cita="${id}">Sí</button><button type="button" class="claro" data-marca="sin_avisar" data-cita="${id}">Todavía no</button></div>`;
  ventana.dataset.aviso = j.texto;
  if (!ventana.open) ventana.showModal();
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, cita = (id) => C.citas.find((x) => x.id === id);
  if (d.mes) { const [a, m] = C.mes.split('-').map(Number), x = new Date(Date.UTC(a, m - 1 + Number(d.mes), 1)); C.mes = x.toISOString().slice(0, 7); C.diaVisto = C.mes === hoyIso().slice(0, 7) ? hoyIso() : C.mes + '-01'; await refrescarCitas(); }
  else if (d.diacita) { C.diaVisto = d.diacita; ultimo = ''; pintar(); }
  else if ('nuevaCita' in d) formCita(null);
  else if (d.moverCita) formCita(cita(d.moverCita));
  else if (d.avisarCita) hacer(b, async () => { await avisarCita(d.avisarCita, cita(d.avisarCita)?.creado_en === cita(d.avisarCita)?.actualizado_en ? 'nueva' : 'cambio'); await cargarCitas(); });
  else if (d.cancelarCita) {
    const c = cita(d.cancelarCita);
    ventana.innerHTML = `<h2>¿Cancelar la cita?</h2><p class="sub">${escapar(c.nombre || telBonito(c.telefono) || 'Sin nombre')} · ${escapar(c.servicio)}, ${cuando(c.inicio)}</p><div class="acc" style="margin-top:16px">${c.telefono ? `<button type="button" class="no" data-si-cancelar="${c.id}" data-avisar="1">Cancelar y avisar</button><button type="button" class="claro" data-si-cancelar="${c.id}">Cancelar sin avisar</button>` : `<button type="button" class="no" data-si-cancelar="${c.id}">Cancelar la cita</button>`}<button type="button" class="texto" data-cerrar>Volver</button></div>`;
    ventana.showModal();
  } else if (d.siCancelar) {
    ventana.close();
    hacer(null, async () => { if (fallo(await cliente.rpc('mi_cita_marca', { p_cita: d.siCancelar, p_accion: 'cancelar' })) !== true) throw new Error('sin cambios'); if (d.avisar) await avisarCita(d.siCancelar, 'cancelada'); else avisar('Cita cancelada.'); await cargarCitas(); });
  } else if ('copiarAviso' in d) {
    try { await navigator.clipboard.writeText(ventana.dataset.aviso); avisar('Mensaje copiado.'); } catch (_) { avisar('No se pudo copiar. Mantén el dedo sobre el mensaje y cópialo.', true); }
  } else if (d.marca) {
    ventana.close();
    hacer(null, async () => { fallo(await cliente.rpc('mi_cita_marca', { p_cita: d.cita, p_accion: d.marca })); await cargarCitas(); });
  } else if (d.quitarServicio) {
    if (!confirm('¿Quitar este servicio? Las citas ya agendadas se quedan.')) return;
    hacer(b, async () => { cambio(await cliente.from('servicios_cita').delete().eq('id', d.quitarServicio).select('id')); await cargarCitas(); }, 'Servicio quitado.');
  }
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (!['formServicio', 'formNueva', 'formMover'].includes(f.id)) return;
  e.preventDefault();
  if (f.id === 'formServicio') {
    const nombre = $('#sNombre').value.trim(), minutos = Number($('#sMin').value);
    if (!nombre) return;
    return hacer(f.querySelector('button'), async () => {
      const r = await cliente.from('servicios_cita').insert({ agente_id: E.agente.id, nombre, minutos });
      if (r.error) throw Object.assign(r.error, { amable: r.error.code === '23505' ? 'Ya tienes un servicio con ese nombre.' : 'No se pudo guardar el servicio.' });
      $('#sNombre').value = ''; await cargarCitas();
    }, 'Servicio agregado.');
  }
  const conAviso = e.submitter?.value === 'avisar', inicio = inicioDe($('#cFecha').value, $('#cHora').value);
  if (inicio < Date.now()) return avisar('Esa hora ya pasó.', true);
  const vieja = f.id === 'formMover' ? C.citas.find((x) => x.id === f.dataset.cita) : null, serv = vieja ? null : C.servicios.find((s) => s.id === $('#cServ').value);
  const d = { p_cita: vieja?.id ?? null, p_nombre: vieja ? null : $('#cNombre').value, p_telefono: vieja ? null : $('#cTel').value, p_servicio: vieja?.servicio ?? serv.nombre, p_inicio: inicio.toISOString(), p_minutos: vieja?.minutos ?? serv.minutos, p_forzar: false };
  ventana.close();
  hacer(null, async () => {
    const id = await guardarCita(d); if (!id) return;
    C.diaVisto = dia(inicio); C.mes = C.diaVisto.slice(0, 7);
    if (conAviso) await avisarCita(id, vieja ? 'cambio' : 'nueva'); else avisar(vieja ? 'Cita movida.' : 'Cita guardada.');
    await cargarCitas();
  });
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'cupos') return;
  const n = Math.min(Math.max(Math.round(Number(e.target.value)) || 1, 1), 50);
  hacer(null, async () => { fallo(await cliente.rpc('mis_cupos', { p_cupos: n })); await cargarCitas(); }, 'Guardado.');
});
