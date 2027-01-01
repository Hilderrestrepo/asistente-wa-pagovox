// Pagar el plan con el QR de PagoVox. Se muestra cuando ajustes.cobro_qr está en 1.
let COBRO = null, relojCobro;
const conQr = () => U?.cobra && Number(U.precios?.cobro_qr) === 1;
async function pedirCobro(cuerpo) {
  const { data } = await cliente.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/cobro', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('cobro'), { amable: j.error });
  return j;
}
const pedirQueEscriban = () => U.cuenta.pidio_plan ? `<p class="sub">Ya nos pediste que te escribamos, ${cuando(U.cuenta.pidio_plan)}</p>` : '<button type="button" class="claro" data-pedirplan>Prefiero que me escriban</button><p class="mensaje error" role="alert"></p>';
const cerrarCobro = '<button type="button" class="claro" data-bot="cerrar">Cerrar</button>';
// Los dos últimos dígitos son los que identifican el pago: van en rojo.
const conFinal = (v) => pesos(v).replace(/\d\d$/, '<em class="final">$&</em>');
function pintarCobro() {
  const c = COBRO, d = `<p class="sub">Plan ${escapar(c.nombrePlan || '')}: ${pesos(c.precio)}${c.extras ? `, más ${pesos(c.extras)} de adicionales` : ''}${c.deuda ? `, más ${pesos(c.deuda)} de paquetes` : ''}.</p>`;
  dialogoBot(`<div class="cobro"><h2>Paga exactamente ${conFinal(c.valor)}</h2>${d}<div class="aviso-valor" role="note"><b>No cambies este valor</b><p>Los números en rojo son los que activan tu plan solo. Si pagas un peso más o un peso menos, no se activa: tendrás que escribir a soporte y esperar a que te contesten.</p><a href="https://wa.me/573214098818" target="_blank" rel="noopener">Soporte por WhatsApp: 321 409 8818</a></div>
    <img src="data:image/png;base64,${escapar(c.imagen)}" alt="QR para pagar ${pesos(c.valor)}">
    <dl><div><dt>Llave</dt><dd>${escapar(c.llave)}</dd><button type="button" class="claro" data-copiarcobro="llave">Copiar</button></div><div><dt>Valor</dt><dd>${pesos(c.valor)}</dd><button type="button" class="claro" data-copiarcobro="valor">Copiar</button></div></dl>
    <p class="sub">Sale a nombre de ${escapar(c.nombre)}. Sirve desde cualquier banco con Bre-B.</p>
    <details class="guia"><summary>¿Estás en el mismo celular?</summary><p>Guarda la imagen y súbela en la app de tu banco, donde dice pagar con QR. También puedes enviar a la llave y pegar el valor.</p><a class="boton claro" download="Pago ${c.valor}.png" href="data:image/png;base64,${escapar(c.imagen)}">Guardar el QR</a></details>
    <p class="nota" role="status" id="estadoCobro">Esperando tu pago. Puedes cerrar esto: tu plan se activa solo cuando llegue.</p><div class="botones">${cerrarCobro}</div></div>`);
}
async function mirarCobro() {
  clearTimeout(relojCobro);
  const abierto = () => $('#dlgBot')?.open && $('#estadoCobro');
  if (!COBRO || !abierto()) return;
  const c = COBRO;
  if (!document.hidden) try {
    const r = await pedirCobro({ accion: 'estado', valor: c.valor });
    if (r.pagado) {
      COBRO = null;
      if (abierto()) dialogoBot(`<div class="cobro"><h2 class="verde">Pago recibido</h2><p>Gracias. Tu plan queda activo hasta el <b>${fechaDe(r.hasta)}</b>.</p>${c.plan === 'pro' ? '<p>También se suman 30 días a tu PagoVox.</p>' : ''}<div class="botones"><button type="button" data-bot="cerrar">Listo</button></div></div>`);
      return cargarUso();
    }
  } catch (e) { console.error(e); } // vuelve a preguntar en un momento
  if (COBRO === c && abierto()) relojCobro = setTimeout(mirarCobro, 5000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) mirarCobro(); });
// Primero escoge Básico o Pro; con el que escoja se crea el QR.
let PLANES = null, planEscogido = null;
// Primero lo que trae desde el plan más económico; en Pro, lo que solo trae Pro va aparte y resaltado.
function loQueTrae(p, planes) {
  const de = (clave) => planes.find((x) => x.clave === clave)?.funciones || [];
  const basico = de('basico'), inicio = de('inicio');
  const peso = (f) => inicio.includes(f) ? 0 : basico.includes(f) ? 1 : 2;
  const l = [...p.funciones].sort((a, b) => peso(a) - peso(b));
  const fila = (f, c = '') => `<span class="${c}">✓ ${escapar(f)}</span>`;
  const solo = p.clave === 'pro' && basico.length ? l.filter((f) => !basico.includes(f)) : [];
  return `<small class="lo-trae">${l.filter((f) => !solo.includes(f)).map((f) => fila(f)).join('')}${solo.length ? `<b>Y además, solo en ${escapar(p.nombre)}:</b>${solo.map((f) => fila(f, 'solo')).join('')}` : ''}</small>`;
}
function pintarPlanes() {
  const { planes, deuda } = PLANES;
  const tarjeta = (p) => p.mensajes > GRATIS_META && !U.tarjeta ? `<small class="ocre">Para pasar de ${enMiles(GRATIS_META)} mensajes debes poner tu tarjeta en Meta.</small>` : '';
  dialogoBot(`<h2>¿Qué plan quieres pagar?</h2><p class="sub">Arriba, lo propio de cada plan. Más abajo, lo que traen todos.</p>${deuda ? `<p class="sub">A cualquiera se le suman ${pesos(deuda)} de paquetes.</p>` : ''}
    <div class="planes-pago">${planes.map((p) => `<button type="button" class="claro" data-escogerplan="${escapar(p.clave)}"${p.permitido ? '' : ' disabled'}>
      <b>${escapar(p.nombre)}${p.actual ? ' <em>el tuyo</em>' : ''}</b><span>${pesos(p.precio + (p.extras?.total || 0))} al mes, ${enMiles(p.mensajes)} mensajes</span>
      ${p.extras?.total ? `<small>Incluye tus adicionales: ${p.extras.lista.map((x) => `${escapar(x.nombre)} ${pesos(x.precio)}`).join(', ')}</small>` : ''}${p.convierte ? `<small class="ocre">Lo que te queda pasa a ${p.convierte.dias} días de ${escapar(p.nombre)}. Si pagas hoy, vas hasta el ${fechaDe(p.convierte.hasta)}.</small>` : ''}
      ${p.clave === 'pro' ? `<small class="verde"><b>Incluye tu licencia de PagoVox por 30 días.</b> Sola vale ${pesos(PAGOVOX_SOLO)}.</small>` : ''}${loQueTrae(p, planes)}${tarjeta(p)}${p.permitido ? '' : '<small>Disponible cuando se venza tu plan.</small>'}</button>`).join('')}</div>
    <div class="planes-todos">${listaTodos()}</div>
    <div class="botones">${cerrarCobro}</div>`);
}
async function abrirCobro() {
  COBRO = null; planEscogido = null;
  dialogoBot(`<h2>Pagar mi plan</h2><p class="sub" role="status" style="margin:10px 0 14px">Cargando los planes…</p><div class="botones">${cerrarCobro}</div>`);
  const { data, error } = await cliente.rpc('planes_para_pagar');
  if (!$('#dlgBot').open) return;
  if (error || !data) { console.error(error); return dialogoBot(`<h2>No se pudieron cargar los planes</h2><p class="error" style="margin:10px 0 14px">Revisa tu internet e inténtalo otra vez.</p><div class="botones"><button type="button" data-pagarplan>Intentar otra vez</button>${cerrarCobro}</div>`); }
  PLANES = data; pintarPlanes();
}
async function crearCobro(plan) {
  COBRO = null; planEscogido = plan;
  dialogoBot(`<h2>Pagar mi plan</h2><p class="sub" role="status" style="margin:10px 0 14px">Creando tu QR…</p><div class="botones">${cerrarCobro}</div>`);
  try {
    const c = await pedirCobro({ accion: 'crear', plan });
    if (!$('#dlgBot').open) return;
    const escogido = PLANES.planes.find((p) => p.clave === c.plan);
    c.nombrePlan = escogido?.nombre; c.extras = escogido?.extras?.total || 0;
    COBRO = c; pintarCobro(); relojCobro = setTimeout(mirarCobro, 5000);
  } catch (e) {
    console.error(e); if (!$('#dlgBot').open) return;
    dialogoBot(`<h2>No se pudo crear el QR</h2><p class="error" style="margin:10px 0 14px">${escapar(e.amable || 'Revisa tu internet e inténtalo otra vez.')}</p><div class="botones"><button type="button" data-escogerplan="${escapar(planEscogido)}">Intentar otra vez</button>${cerrarCobro}</div>`);
  }
}
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-pagarplan]')) return abrirCobro();
  const p = e.target.closest('[data-escogerplan]'); if (p) return crearCobro(p.dataset.escogerplan);
  const b = e.target.closest('[data-copiarcobro]'); if (!b || !COBRO) return;
  // El valor se copia sin puntos, como lo piden los bancos.
  try { await navigator.clipboard.writeText(String(COBRO[b.dataset.copiarcobro])); b.textContent = 'Copiado'; } catch (_) { b.textContent = 'No se pudo'; }
  setTimeout(() => { b.textContent = 'Copiar'; }, 2000);
});
// Pagos hechos, en «Mi plan».
let misPagos = null;
async function cargarPagos() {
  const { data, error } = await cliente.rpc('mis_cobros');
  if (error) return console.error(error);
  misPagos = data; const z = $('#zonaPagos'); if (z) z.innerHTML = tarjetaPagos();
}
const tarjetaPagos = () => !misPagos?.length ? '' : `<div class="tarjeta"><h2>Mis pagos</h2><table class="tabla-uso"><tbody>${misPagos.map((p) => `<tr><th scope="row">${cuando(p.pagado_en)}<small>Plan ${escapar(p.plan)}${p.deuda ? ` y ${pesos(p.deuda)} de paquetes` : ''}, hasta el ${fechaDe(p.hasta)}</small></th><td class="der">${pesos(p.valor)}</td></tr>`).join('')}</tbody></table></div>`;
