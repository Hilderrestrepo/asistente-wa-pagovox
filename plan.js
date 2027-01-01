// Mi plan: mensajes del mes, paquetes, lo gratis de Meta, la tarjeta y las plantillas.
let U = null, usoMal = false, pagoMeta = null, enviosPl = null, NEG = null, mesNeg = '';
const enMiles = (n) => Number(n || 0).toLocaleString('es-CO');
const aPesos = (usd) => usd * U.precios.dolar;
const conDecimal = (n) => '$' + Number(n).toLocaleString('es-CO', { maximumFractionDigits: n < 10 ? 1 : 0 });
// Lo que cobra Meta, siempre con COP: son pesos colombianos, calculados con el dólar oficial del día.
const enCop = (n) => conDecimal(n) + ' COP';
const porMil = (usd) => conDecimal(Math.round(aPesos(usd) * 10) * 100) + ' COP';
const conQueDolar = () => { const f = String(U.precios.dolar_fecha || ''); return `Son valores aproximados y sin impuestos, con el dólar oficial${f ? ` del ${mesDe(`${f.slice(0, 4)}-${f.slice(4, 6)}-${f.slice(6)}`, { day: 'numeric' })}` : ''}: ${Number(U.precios.dolar).toLocaleString('es-CO', { style: 'currency', currency: 'COP', currencyDisplay: 'narrowSymbol' })} COP.`; };
const mesDe = (f, d = {}) => new Date(f + 'T12:00:00Z').toLocaleDateString('es-CO', { timeZone: 'UTC', month: 'long', ...d });
const primeroQueViene = () => { const f = new Date(U.mes + 'T12:00:00Z'); f.setUTCMonth(f.getUTCMonth() + 1); return '1 de ' + mesDe(f.toISOString().slice(0, 10)); };
const GRATIS_META = 1000;
// Sin tarjeta en Meta solo se llega a los 1.000 gratis, aunque el plan sea más grande.
const baseUso = () => U.tarjeta || !U.cobra ? U.limite : Math.min(U.limite, GRATIS_META);
const deudaDe = (cs) => (cs || []).find((c) => !c.pagado_en);
const costoPl = (tipo) => aPesos(tipo === 'MARKETING' ? U.precios.meta_marketing_usd : U.precios.meta_utilidad_usd);

// ---------- Prueba gratis y vencimiento ----------
const fechaDe = (f) => new Date(f).toLocaleDateString('es-CO', { timeZone: ZONA, day: 'numeric', month: 'long' });
const fechaCorta = (f) => new Date(f).toLocaleDateString('es-CO', { timeZone: ZONA, day: 'numeric', month: 'short' });
const graciaDe = (c) => new Date(new Date(c.pagado_hasta).getTime() + 2 * 864e5);
const cuentaInactiva = () => U?.cuenta?.estado === 'inactivo';
const enPrueba = () => !!U?.cuenta && U.cobra && !U.cuenta.pagado_hasta;
const botonPlan = (t) => conQr() ? `<div class="botones"><button type="button" data-pagarplan>Pagar mi plan</button>${pedirQueEscriban()}</div>` : U.cuenta.pidio_plan ? `<p class="nota"><b>Ya recibimos tu solicitud</b>, ${cuando(U.cuenta.pidio_plan)} Te escribimos para activar tu plan.</p>` : `<button type="button" data-pedirplan>${t}</button><p class="mensaje error" role="alert"></p>`;
const PAGOVOX_SOLO = 40000; // lo que vale PagoVox por aparte; el plan Pro lo incluye
const loDePagoVox = (clave) => clave === 'pro' ? `<p class="sub"><b class="verde">Incluye tu licencia de PagoVox</b>, para celular y computador. Sola vale ${pesos(PAGOVOX_SOLO)} al mes. Con cada pago del plan se suman 30 días.</p>` : clave === 'basico' ? `<p class="sub">El plan Pro trae más opciones e <b>incluye la licencia de PagoVox</b>, que sola vale ${pesos(PAGOVOX_SOLO)} al mes.</p>` : clave === 'inicio' ? '<p class="sub">¿Te quedas corto? El plan Básico trae <b>1.000 mensajes</b>, agenda de citas, menú con QR y resumen diario. Lo escoges al pagar.</p>' : '';
const planYPrecio = () => { const p = U.plan; return !p ? '' : `<p class="sub">Plan ${escapar(p.nombre)}: ${enMiles(p.mensajes)} mensajes al mes por <b>${pesos(p.precio)}</b>.${p.extras?.total ? ` Más tus adicionales (${p.extras.lista.map((x) => escapar(x.nombre)).join(', ')}): <b>${pesos(p.extras.total)}</b>.` : ''}${p.hasta ? ` Ese precio va hasta el ${fechaDe(p.hasta)}; después son ${pesos(p.normal)}.` : ''}</p>${loDePagoVox(p.clave)}`; };
function tarjetaCuenta() {
  const c = U?.cuenta; if (!c || c.estado === 'siempre') return '';
  const caja = (clase, titulo, texto, mas = '', precio = true) => `<section class="tarjeta cuenta ${clase}"><h2>${titulo}</h2><p>${texto}</p>${precio ? planYPrecio() : ''}${mas}</section>`;
  const guardado = 'Todo lo que cargaste sigue guardado y puedes atender desde tu WhatsApp.';
  if (c.estado === 'prueba') {
    if (!c.desde) return caja('', 'Tu prueba gratis: 8 días o 100 mensajes', U.conectado ? `Los días todavía no corren. Empiezan cuando pongas el bot a <a href="configuracion.html#conexion">atender a todos</a>. Llevas ${enMiles(c.usados)} de ${enMiles(c.tope)} mensajes.` : 'Todavía no ha empezado. Prepara tu asistente con calma: carga lo que vendes, pruébalo y después conecta tu WhatsApp.', '', false);
    const dias = Math.max(1, Math.ceil((new Date(c.hasta) - Date.now()) / 864e5)), faltan = Math.max(0, c.tope - c.usados), poco = dias <= 2 || faltan <= 20;
    return caja(poco ? 'cerca' : '', 'Tu prueba gratis', `Te ${dias === 1 ? 'queda <b>1 día</b>' : `quedan <b>${dias} días</b>`} y <b>${enMiles(faltan)} mensajes</b>. Va hasta el ${fechaDe(c.hasta)}.`, barraDe(c.usados, c.tope, 'Mensajes de tu prueba', false) + botonPlan('Quiero mi plan'));
  }
  if (c.estado === 'activo') return caja('', 'Tu plan está activo', `Va hasta el ${fechaDe(c.pagado_hasta)}.`, conQr() ? '<button type="button" class="claro" data-pagarplan>Pagar el próximo mes</button>' : '');
  if (c.estado === 'por_vencer') return caja('cerca', 'Tu plan está por vencer', `Va hasta el ${fechaDe(c.pagado_hasta)}. Renuévalo para que el bot no se detenga.`, botonPlan('Renovar mi plan'));
  if (c.estado === 'vencido') return caja('lleno', 'Tu plan se venció', `El bot sigue contestando hasta el ${fechaDe(graciaDe(c))}. Renuévalo antes para que no se detenga.`, botonPlan('Renovar mi plan'));
  return c.pagado_hasta || c.desactivado ? caja('lleno', 'El bot está en pausa', `Ya no les contesta a tus clientes. ${guardado}`, botonPlan('Renovar mi plan')) : caja('lleno', 'Terminó tu prueba gratis', `El bot ya no les contesta a tus clientes. ${guardado}`, botonPlan('Quiero mi plan'));
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pedirplan]'); if (!b) return;
  b.disabled = true;
  const { error } = await cliente.rpc('pedir_plan');
  if (error) { console.error(error); b.disabled = false; b.nextElementSibling.textContent = 'No se pudo enviar. Revisa tu internet e inténtalo otra vez.'; return; }
  avisar('Listo, recibimos tu solicitud.'); await cargarUso();
});

async function cargarUso() {
  if (EMP) return; // el plan es cosa del dueño
  const { data, error } = await cliente.rpc('mi_uso');
  usoMal = !!error || !data; if (usoMal) { console.error(error); if (typeof revisarPreparacion === 'function') revisarPreparacion(); return pintarPlan(); }
  const cambio = JSON.stringify(data) !== JSON.stringify(U); U = data;
  if (U.admin && !$('[data-sec=negocios]')) {
    $('#secciones .grupo:last-of-type')?.insertAdjacentHTML('afterend', '<div class="grupo"><h2>Administrar</h2><a href="configuracion.html#negocios" data-sec="negocios">Negocios<span></span></a></div>');
    if (location.hash === '#negocios') marcarMenu('negocios');
  }
  if (!cambio) return;
  pintarPlan(); if (BOT) pintarBot(BOT);
  if (typeof revisarPreparacion === 'function') revisarPreparacion();
  if (typeof E !== 'undefined' && E.agente && ['inicio', 'chats'].includes(E.sec) && !E.ocupado && !ventana.open) pintar();
}
function barraDe(n, total, titulo, avisa = true) {
  const nivel = !avisa ? '' : n >= total - 50 ? 'lleno' : n >= total * 0.8 ? 'cerca' : '';
  return `<div class="barra ${nivel}" role="progressbar" aria-label="${titulo}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${Math.min(n, total)}"><i style="width:${Math.min(100, n / total * 100)}%"></i></div>`;
}
const barraPlan = () => `<p class="cuenta-uso"><b>${enMiles(Math.min(U.enviados, U.limite))}</b> de ${enMiles(U.limite)}</p>${barraDe(U.enviados, U.limite, 'Mensajes de tu plan', U.cobra)}`;
function estadoUso() {
  const base = baseUso(), quedan = base - U.enviados;
  if (cuentaInactiva()) return '<b class="rojo">El bot está en pausa.</b> Renueva tu plan para que siga.';
  if (U.parado) return `<b class="rojo">El bot ya no contesta.</b> ${U.limite < GRATIS_META ? 'Pasa al plan Básico para que siga' : U.tarjeta ? 'Agrega un paquete para que siga' : 'Pon tu tarjeta en Meta para que siga'}, o atiende los chats desde tu WhatsApp, que es gratis. La cuenta vuelve a cero el ${primeroQueViene()}.`;
  if (!U.cobra) return quedan > 0 ? `Te quedan ${enMiles(quedan)}. La cuenta vuelve a cero el ${primeroQueViene()}.` : `Pasaste los ${enMiles(U.limite)}. Tu cuenta no tiene tope y el bot sigue contestando.`;
  if (quedan <= 0) return `<b class="ocre">Estás usando tu paquete.</b> Te quedan ${enMiles(U.saldo)} mensajes guardados.`;
  return `Te quedan ${enMiles(quedan)}. La cuenta vuelve a cero el ${primeroQueViene()}.${base < U.limite ? ` <b class="ocre">Sin tarjeta en Meta, el bot para a los ${enMiles(base - 50)}.</b>` : ''}`;
}
function estadoMeta() {
  const pasa = U.enviados - GRATIS_META;
  if (pasa > 0) return `Ya usaste los gratis. Por los otros ${enMiles(pasa)}, Meta te cobra unos <b>${enCop(pasa * aPesos(U.precios.meta_servicio_usd))}</b> a tu tarjeta. ${conQueDolar()}`;
  return `Meta regala ${enMiles(GRATIS_META)} mensajes al mes. Después, cada uno cuesta unos <b>${enCop(aPesos(U.precios.meta_servicio_usd))}</b>: mil mensajes más son unos <b>${porMil(U.precios.meta_servicio_usd)}</b>. Para eso necesitas tarjeta. ${conQueDolar()}`;
}
const saldoUso = () => !U.cobra || !(U.saldo || U.compras.length) ? '' : `<p class="saldo-uso"><b>${enMiles(U.saldo)}</b> guardados en paquetes</p>`;
// En Inicio.
const tarjetaUso = () => !U || enPrueba() ? '' : `<a class="tarjeta uso-inicio" href="configuracion.html#plan"><h2>Mensajes de ${mesDe(U.mes)}</h2>${barraPlan()}${saldoUso()}<p class="sub">${estadoUso()}</p><p class="sub">Gratis de Meta: ${enMiles(Math.min(U.enviados, GRATIS_META))} de ${enMiles(GRATIS_META)}</p></a>`;
// En el chat, junto al botón de enviar.
const notaEnvio = () => !U ? '' : U.cobra && (U.parado || U.enviados >= baseUso() - 50)
  ? `<p class="nota-envio"><b class="ocre">${U.enviados >= U.limite && U.saldo ? `Este mensaje gasta 1 de tu paquete. Te quedan ${enMiles(U.saldo)}.` : `Ya van ${enMiles(U.enviados)} mensajes este mes.`}</b> Contéstale desde tu WhatsApp: es gratis y no cuenta.</p>`
  : '<p class="nota-envio">Este mensaje cuenta en tu plan. Si contestas desde tu WhatsApp, es gratis.</p>';
const notaPlantilla = (tipo) => !U ? 'Meta puede cobrarte este mensaje.' : `Meta te cobra cerca de <b>${enCop(costoPl(tipo))}</b> por esta plantilla. No gasta tus ${enMiles(U.limite)} mensajes.`;

// ---------- Pantalla «Mi plan» ----------
const enlaceTarjeta = () => pagoMeta?.portafolio ? `https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=${pagoMeta.cuenta}&business_id=${pagoMeta.portafolio}&placement=whatsapp_ads` : 'https://business.facebook.com/latest/billing_hub/accounts/';
function zonaTarjeta() {
  if (!U.conectado) return '<p>Primero <a href="#conexion">conecta tu WhatsApp</a>. La tarjeta se pone en la cuenta de Meta de tu número.</p>';
  if (!pagoMeta) return '<p class="sub">Buscando tu cuenta en Meta…</p>';
  const dicha = !U.cobra || pagoMeta.tarjeta ? '' : `<label class="marca-disp" style="margin-top:12px"><input type="checkbox" id="tengoTarjeta"${U.tarjeta ? ' checked' : ''}> Ya puse mi tarjeta en Meta</label>`;
  return `${pagoMeta.tarjeta ? '<p class="bien-timbre">Meta ya tiene un medio de pago en tu cuenta</p>' : ''}<a class="boton" target="_blank" rel="noopener" href="${escapar(enlaceTarjeta())}">${pagoMeta.tarjeta ? 'Ver mi tarjeta en Meta' : 'Poner mi tarjeta en Meta'}</a>
    <p class="sub" style="margin-top:10px">Ábrelo con el mismo Facebook con el que conectaste tu número. La tarjeta la guarda Meta; nosotros no la vemos.</p>${dicha}
    ${pagoMeta.portafolio ? '' : `<ol><li>Escoge el portafolio${pagoMeta.portafolio_nombre ? ` <b>${escapar(pagoMeta.portafolio_nombre)}</b>` : ' de tu negocio'}.</li><li>Entra a <b>Cuentas</b> y escoge tu cuenta de WhatsApp${pagoMeta.cuenta ? `, la que termina en <b>${escapar(pagoMeta.cuenta.slice(-4))}</b>` : ''}.</li><li>Toca <b>Agregar un método de pago</b>.</li></ol>`}`;
}
function zonaPlantillas() {
  const m = U.pl_marketing, u = U.pl_utilidad, fila = (t, n, tipo) => `<tr><th scope="row">${t}<small>${enCop(costoPl(tipo))} cada una, más o menos</small></th><td class="der">${enMiles(n)}</td><td class="der">${conDecimal(n * costoPl(tipo))}</td></tr>`;
  return `<p>Las plantillas <b>no gastan tus ${enMiles(U.limite)} mensajes</b>. Meta las cobra aparte, desde la primera, a la tarjeta que tengas allá.</p>
    <table class="tabla-uso"><thead><tr><th>Tipo</th><th class="der">Enviadas</th><th class="der">Costo</th></tr></thead><tbody>${fila('Marketing', m, 'MARKETING')}${fila('Utilidad', u, 'UTILITY')}</tbody><tfoot><tr><th scope="row">Total</th><td class="der">${enMiles(m + u)}</td><td class="der">${conDecimal(m * costoPl('MARKETING') + u * costoPl('UTILITY'))}</td></tr></tfoot></table>
    ${m + u ? '<details class="guia" id="cualesPl"><summary>¿Cuáles envié?</summary><div id="listaPl"><p class="sub">Cargando…</p></div></details>' : ''}
    <p class="sub">El valor es aproximado: depende del dólar y Meta solo cobra las que entrega. La cuenta exacta está en Meta.</p>`;
}
function zonaPaquetes() {
  if (enPrueba()) return '<p>Los paquetes sirven cuando ya tienes tu plan. Se guardan de un mes a otro.</p>';
  if (!U.cobra) return '<p>Tu cuenta no tiene tope: el bot no se detiene y no necesitas paquetes.</p>';
  const debe = deudaDe(U.compras), fecha = (f) => new Date(f).toLocaleDateString('es-CO', { timeZone: ZONA, day: 'numeric', month: 'long' });
  return `<p>Cuando se acaba tu plan, el bot sigue con tus paquetes. <b>Lo que no uses pasa al mes siguiente</b> mientras tengas tu plan activo.</p>${saldoUso()}
    ${debe ? `<p class="nota"><b>Debes ${pesos(debe.precio)}</b> del paquete de ${enMiles(debe.mensajes)} que pediste el ${fecha(debe.pedido_en)}. Se suma a tu próximo pago. Cuando lo pagues puedes pedir otro.</p>`
    : cuentaInactiva() || U.cuenta?.estado === 'vencido' ? '<p class="nota">Primero renueva tu plan.</p>' : !U.tarjeta ? '<p class="nota"><b>Primero pon tu tarjeta en Meta.</b> Sin ella, Meta no entrega más de 1.000 mensajes al mes. Lo haces aquí abajo.</p>'
    : `<div class="paquetes">${U.paquetes.map((p) => `<button type="button" data-paquete="${p.mensajes}"><b>${enMiles(p.mensajes)}</b><span>mensajes</span><strong>${pesos(p.precio)}</strong></button>`).join('')}</div><p class="sub">Queda activo de una vez y lo pagas con tu próximo cobro.</p>`}
    ${U.compras.length ? `<details class="guia"><summary>Mis paquetes</summary>${U.compras.map((c) => `<div class="prod"><b>${enMiles(c.mensajes)} mensajes, ${pesos(c.precio)}</b><p class="sub">${fecha(c.pedido_en)}, <span class="${c.pagado_en ? 'verde' : 'ocre'}">${c.pagado_en ? 'pagado' : 'por pagar'}</span></p></div>`).join('')}</details>` : ''}`;
}
function pintarPlan() {
  const z = $('#zonaPlan'); if (!z) return;
  if (!U) { z.innerHTML = `<div class="tarjeta"><p class="${usoMal ? 'error' : 'sub'}">${usoMal ? 'No se pudo cargar tu plan. Revisa tu internet y recarga la página.' : 'Cargando…'}</p></div>`; return; }
  const base = baseUso();
  z.innerHTML = `<div class="tarjeta"><p>Tu número de cliente es <b>${U.id_cliente}</b></p><p class="sub">Dilo cuando pidas ayuda.</p></div>` + tarjetaCuenta() + `<div class="tarjeta"><details class="guia"${enPrueba() ? ' open' : ''}><summary>Todo lo que hace tu asistente</summary>${listaTodos(enPrueba() ? 'En tu prueba gratis y en todos los planes' : 'En todos los planes')}</details></div><div id="zonaPagos">${tarjetaPagos()}</div><div class="tarjeta"><h2>${enPrueba() ? `Tus mensajes de ${mesDe(U.mes)}` : `Tu plan de ${enMiles(U.limite)}, en ${mesDe(U.mes)}`}</h2>${enPrueba() ? '' : `${barraPlan()}<p>${estadoUso()}</p>`}
      <table class="tabla-uso"><tbody><tr><th scope="row">Respuestas del bot</th><td class="der">${enMiles(U.bot)}</td></tr><tr><th scope="row">Escritos por ti desde este panel</th><td class="der">${enMiles(U.panel)}</td></tr><tr><th scope="row">Escritos por ti desde tu WhatsApp</th><td class="der">Gratis</td></tr>${U.de_paquete ? `<tr><th scope="row">De estos, salieron de tu paquete</th><td class="der">${enMiles(U.de_paquete)}</td></tr>` : ''}</tbody></table>
      <p class="sub">Los mensajes que te mandan los clientes no cuentan.${enPrueba() ? '' : ` Te avisamos cuando lleves ${enMiles(base * 0.8)} y ${enMiles(base - 50)}.`}</p></div>
    <div class="tarjeta" id="paquetesPlan"><h2>Paquetes de mensajes</h2>${zonaPaquetes()}</div>
    <div class="tarjeta"><h2>Gratis de Meta</h2><p class="cuenta-uso"><b>${enMiles(Math.min(U.enviados, GRATIS_META))}</b> de ${enMiles(GRATIS_META)}</p>${barraDe(U.enviados, GRATIS_META, 'Mensajes gratis de Meta', U.cobra)}<p>${estadoMeta()}</p><p class="sub">Es aparte de tu plan: tu plan nos lo pagas a nosotros, y esto lo cobra Meta.</p></div>
    <div class="tarjeta" id="tarjetaMeta"><h2>Tarjeta en Meta</h2><div id="zonaTarjeta">${zonaTarjeta()}</div><div id="mensajeTarjeta" class="mensaje" role="status"></div></div>
    <div class="tarjeta"><h2>Plantillas de ${mesDe(U.mes)}</h2>${zonaPlantillas()}</div>`;
  if (location.hash === '#plan') buscarPago();
  if (U.cobra) cargarPagos();
}
let buscandoPago = false;
async function buscarPago() {
  if (pagoMeta || buscandoPago || !U?.conectado) return; buscandoPago = true;
  // Si Meta no contesta, queda el camino general con sus pasos.
  try { pagoMeta = await pedirServidor({ accion: 'pago' }); } catch (e) { console.error(e); pagoMeta = {}; }
  buscandoPago = false; const z = $('#zonaTarjeta'); if (z) z.innerHTML = zonaTarjeta();
  if (pagoMeta.tarjeta === true && !U.tarjeta && !(await cliente.rpc('decir_tarjeta', { p_si: true })).error) cargarUso(); // Meta ya la ve
}
async function listarPl() {
  const z = $('#listaPl'); if (!z) return;
  const { data, error } = await cliente.from('mensajes').select('id,texto,origen,enviado_en,conversaciones!inner(agente_id,clientes(nombre,telefono))').eq('conversaciones.agente_id', agente.id).in('origen', ['plantilla_marketing', 'plantilla_utilidad']).gte('enviado_en', U.mes + 'T00:00:00-05:00').order('enviado_en', { ascending: false }).limit(100);
  if (error) { console.error(error); z.innerHTML = '<p class="error">No se pudieron cargar. Inténtalo otra vez.</p>'; return; }
  z.innerHTML = data.map((m) => { const c = m.conversaciones?.clientes || {}; return `<div class="prod"><b>${escapar(c.nombre || telBonito(c.telefono))}</b><p class="sub">${m.origen === 'plantilla_marketing' ? 'Marketing' : 'Utilidad'}, ${cuando(m.enviado_en)}</p><p class="corta">${escapar(m.texto.replace(/^\[foto\]\s*/, '').replace(/\s+/g, ' '))}</p></div>`; }).join('') + (data.length === 100 ? '<p class="sub">Se muestran las últimas 100.</p>' : '');
}
document.addEventListener('toggle', (e) => { if (e.target.id === 'cualesPl' && e.target.open) listarPl(); }, true);
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'tengoTarjeta') return;
  const si = e.target.checked; e.target.disabled = true;
  const { error } = await cliente.rpc('decir_tarjeta', { p_si: si });
  if (error) { console.error(error); e.target.checked = !si; e.target.disabled = false; return mostrar('mensajeTarjeta', 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.', 'error'); }
  await cargarUso(); if (e.target.isConnected) e.target.disabled = false;
  mostrar('mensajeTarjeta', si ? 'Guardado. Ya puedes agregar paquetes.' : 'Guardado.', 'ok');
});
const NO_PAQUETE = { sin_plan: 'Primero activa o renueva tu plan.', debe_paquete: 'Tienes un paquete por pagar. Cuando lo pagues puedes pedir otro.', falta_tarjeta: 'Primero pon tu tarjeta en Meta.', cambio_precio: 'El precio cambió. Recarga la página.' };
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-paquete],[data-sipaquete]'); if (!b) return;
  const n = Number(b.dataset.paquete || b.dataset.sipaquete), p = U.paquetes.find((x) => x.mensajes === n);
  if (b.dataset.paquete) return dialogoBot(`<h2>¿Agregar ${enMiles(n)} mensajes?</h2><p style="margin:8px 0 12px">Cuestan <b>${pesos(p.precio)}</b>, que se suman a tu próximo pago. Quedan activos de una vez, y los que no uses pasan al mes siguiente.</p><p class="sub">Aparte, Meta cobra a tu tarjeta unos ${enCop(aPesos(U.precios.meta_servicio_usd))} por cada mensaje después de los ${enMiles(GRATIS_META)} gratis: unos ${porMil(U.precios.meta_servicio_usd)} por mil.</p><p class="mensaje error" role="alert"></p><div class="botones"><button type="button" data-sipaquete="${n}">Sí, agregar</button><button type="button" class="claro" data-bot="cerrar">Cancelar</button></div>`);
  b.disabled = true;
  const { error } = await cliente.rpc('pedir_paquete', { p_mensajes: n, p_precio: p.precio });
  if (error) { console.error(error); b.disabled = false; $('#dlgBot .error').textContent = NO_PAQUETE[error.message] || 'No se pudo agregar. Revisa tu internet e inténtalo otra vez.'; return cargarUso(); }
  $('#dlgBot').close(); await cargarUso(); avisar(`Listo, agregaste ${enMiles(n)} mensajes.`);
});

// ---------- Negocios: solo la ve el administrador ----------
const dolares = (n) => 'US$' + Number(n).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const leerDolares = (t) => { const s = t.replace(/[^\d.,]/g, ''); return /^(\d+([.,]\d{1,2})?|\d{1,3}([.,]\d{3})+([.,]\d{1,2})?)$/.test(s) ? Number(s.replace(/[.,](?=\d{3})/g, '').replace(',', '.')) : NaN; };
// Los saldos se escriben a mano: ni Claude ni OpenAI dejan que el bot los consulte.
const SALDOS = {
  claude: { rpc: 'poner_saldo_ia', nombre: 'Claude', para: 'Paga las respuestas de todos los bots. Si se acaba, dejan de contestar.', url: 'https://platform.claude.com/settings/billing', poco: 2 },
  openai: { rpc: 'poner_saldo_openai', nombre: 'OpenAI', para: 'Paga pasar los audios a texto. Si se acaba, el bot no entiende los audios.', url: 'https://platform.openai.com/settings/organization/billing/overview', poco: 0.5 },
};
function formaSaldo(k, valor, en, nota = '') {
  const x = SALDOS[k];
  return `<div class="saldo-ia"><h3>${x.nombre}</h3><p class="sub">${x.para}</p>${valor == null ? '' : `<p class="sumas" style="margin-top:8px"><span><b class="${valor <= x.poco ? 'rojo' : ''}">${dolares(valor)}</b> aproximado</span></p><p class="sub">${nota}Último cambio: ${cuando(en)}</p>`}
    <form data-saldo="${k}"><label for="saldo_${k}">${valor == null ? 'Escribe el saldo que ves en' : 'Cuando recargues, escribe el saldo nuevo de'} ${x.nombre}, en dólares</label><input id="saldo_${k}" inputmode="decimal" autocomplete="off" placeholder="Ej.: 4,83"><div class="botones"><button type="submit">Guardar</button><a class="boton claro" href="${x.url}" target="_blank" rel="noopener">Ver mi saldo en ${x.nombre}</a></div><p id="mensajeSaldo_${k}" class="mensaje" role="status"></p></form></div>`;
}
function tarjetaSalud(s) {
  if (!s) return '<div class="tarjeta"><p class="error">No se pudieron cargar los saldos de la IA.</p></div>';
  const dias = Math.min(3, (Date.now() - new Date(s.desde || Date.now())) / 864e5), porDia = dias >= 1 ? s.gasto_3dias / dias : 0, quedan = porDia ? Math.floor(s.saldo / porDia) : 0;
  const ritmo = !porDia ? '' : (quedan > 60 ? 'Alcanza para más de 2 meses' : quedan < 1 ? 'Alcanza para menos de un día' : `Alcanza para unos ${quedan} día${quedan === 1 ? '' : 's'}`) + ' al ritmo actual. ';
  return `<div class="tarjeta"><h2>Saldos de la IA</h2>${formaSaldo('claude', s.saldo, s.puesto_en, ritmo)}${formaSaldo('openai', s.openai, s.openai_en)}</div>
    <div class="tarjeta"><h2>Cómo va el bot</h2><p class="sub">Últimas 24 horas, todos los negocios.</p><table class="tabla-uso"><tbody>
      <tr><th scope="row">Se demora en contestar</th><td class="der">${s.respuestas ? `${Math.max(1, Math.round(s.medio / 1000))} segundos` : 'Sin datos'}</td></tr>
      <tr><th scope="row">Respuestas</th><td class="der">${enMiles(s.respuestas)}</td></tr>
      <tr><th scope="row">Veces que la IA estuvo ocupada<small>El bot insiste solo</small></th><td class="der">${enMiles(s.ocupada)}</td></tr>
      <tr><th scope="row">Clientes esperando ahora</th><td class="der${s.esperando ? ' ocre' : ''}">${enMiles(s.esperando)}</td></tr>
      <tr><th scope="row">Fallas</th><td class="der${s.fallas ? ' rojo' : ''}">${enMiles(s.fallas)}</td></tr></tbody></table>
      <p class="sub">Si un saldo baja o el bot se pone lento, te suena el timbre en los celulares donde lo activaste.</p></div>`;
}
document.addEventListener('submit', async (e) => {
  const k = e.target.dataset?.saldo; if (!k) return;
  e.preventDefault();
  const v = leerDolares($('#saldo_' + k).value), b = e.target.querySelector('[type=submit]'), m = 'mensajeSaldo_' + k;
  if (!(v >= 0 && v <= 100000)) return mostrar(m, 'Escribe solo el valor, por ejemplo 4,83.', 'error');
  b.disabled = true;
  const { error } = await cliente.rpc(SALDOS[k].rpc, { p_usd: v });
  if (error) { console.error(error); b.disabled = false; return mostrar(m, 'No se pudo guardar. Inténtalo otra vez.', 'error'); }
  avisar(`Saldo de ${SALDOS[k].nombre} guardado: ${dolares(v)}.`); await cargarNegocios();
});
// Estado de cada negocio: prueba, plan al día, vencido o inactivo.
function estadoNegocio(n) {
  const c = n.cuenta;
  const va = `${enMiles(c.usados)} de ${enMiles(c.tope)} mensajes`, boton = (que, valor, texto, seguro, clase = '') => `<button type="button" class="${clase}" data-cuenta="${que}" data-valor="${valor}" data-negocio="${n.id}" data-pregunta="${seguro}">${texto}</button>`;
  if (c.estado === 'siempre') return `<p class="estado-cuenta verde">Siempre activo</p><div class="botones">${boton('cobra', 'si', 'Empezar a cobrarle', '¿Seguro? Sí, cobrarle', 'claro')}</div>`;
  const t = c.desactivado ? ['rojo', 'Desactivado por ti'] : c.estado === 'prueba' ? c.desde ? ['ocre', `En prueba hasta el ${fechaDe(c.hasta)}, ${va}`] : ['', n.numero ? `Conectado, sin empezar los 8 días. Lleva ${va}` : 'Preparando su asistente']
    : c.estado === 'activo' ? ['verde', `Activo hasta el ${fechaDe(c.pagado_hasta)}`] : c.estado === 'por_vencer' ? ['ocre', `Vence el ${fechaDe(c.pagado_hasta)}`] : c.estado === 'vencido' ? ['rojo', `Venció el ${fechaDe(c.pagado_hasta)}. El bot para el ${fechaDe(graciaDe(c))}`]
    : ['rojo', c.pagado_hasta ? `Inactivo. Venció el ${fechaDe(c.pagado_hasta)}` : `Inactivo. Terminó la prueba, ${va}`];
  return `<p class="estado-cuenta ${t[0]}">${t[1]}</p>${c.pidio_plan ? `<p class="nota"><b>Quiere su plan.</b> Lo pidió ${cuando(c.pidio_plan)}</p>` : ''}
    <div class="botones">${boton('mes', 1, c.pagado_hasta ? 'Agregar 1 mes' : 'Activar 1 mes', '¿Ya te pagó? Sí, activar')}${c.pagado_hasta ? boton('dias', 3, 'Dar 3 días más', '¿Seguro? Sí, 3 días', 'claro') : c.desde || c.usados ? boton('prueba', 1, 'Dar otra prueba', '¿Seguro? 8 días y 100 mensajes', 'claro') : ''}${c.desactivado ? boton('desactivado', 'no', 'Volver a activar', '¿Seguro? Sí, activar', 'claro') : boton('desactivado', 'si', 'Desactivar', '¿Seguro? El bot se calla', 'claro rojo')}${boton('cobra', 'no', 'Dejarlo sin cobro', '¿Seguro? Queda gratis y sin tope', 'claro')}</div>${(n.cobros || []).length ? `<details class="guia"><summary>Pagos con QR</summary>${n.cobros.map((p) => `<p>${cuando(p.pagado_en)}: <b>${pesos(p.valor)}</b>, hasta el ${fechaDe(p.hasta)}</p>`).join('')}</details>` : ''}`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cuenta]'); if (!b) return;
  if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = b.dataset.pregunta; return; }
  const { cuenta, valor, negocio } = b.dataset; b.disabled = true;
  ajustarNegocio(negocio, cuenta, valor, { mes: 'Listo, tiene 1 mes más.', dias: 'Listo, tiene 3 días más.', prueba: 'Listo, tiene otra prueba.', desactivado: valor === 'si' ? 'Desactivado. El bot ya no contesta.' : 'Activado otra vez.', cobra: valor === 'si' ? 'Listo, ya tiene cobro.' : 'Listo, quedó sin cobro.' }[cuenta]);
});
let ADI = {}, DIAS_PV = {};
async function cargarNegocios() {
  const z = $('#zonaNegocios'); if (!z) return;
  const [{ data, error }, salud, adi] = await Promise.all([cliente.rpc('uso_negocios', mesNeg ? { p_mes: mesNeg } : {}), cliente.rpc('salud_sistema'), cliente.rpc('admin_adicionales')]);
  const pv = await cliente.rpc('admin_dias_pagovox'); if (pv.error) console.error(pv.error); DIAS_PV = pv.data || {};
  if (adi.error) console.error(adi.error); ADI = adi.data || {};
  const vz = await cliente.rpc('admin_voz'); if (vz.error) console.error(vz.error); VOZ = vz.data || {};
  if (salud.error) console.error(salud.error);
  if (error) { console.error(error); z.innerHTML = '<div class="tarjeta"><p class="error">No se pudo cargar.</p></div>'; return; }
  NEG = data; const d = NEG.dolar, ns = NEG.negocios, suma = (k) => ns.reduce((s, n) => s + Number(n[k]), 0);
  const modo = (n) => !n.numero ? 'Sin WhatsApp conectado' : n.modo === 'todos' ? 'Atiende a todos' : n.modo === 'prueba' ? 'En prueba' : 'Bot apagado';
  const teDeben = ns.reduce((s, n) => s + n.compras.filter((c) => !c.pagado_en).reduce((x, c) => x + c.precio, 0), 0);
  const letras = (n) => n.tamano.prompt + n.tamano.estilo + n.tamano.saber + n.tamano.catalogo;
  const tope = (n) => { const v = n.tamano.tope_productos; return `<select data-ajuste="productos" data-negocio="${n.id}" aria-label="Tope de productos de ${escapar(n.negocio)}">${[...new Set([1500, 2000, v])].sort((a, b) => a - b).map((x) => `<option value="${x}"${x === v ? ' selected' : ''}>${enMiles(x)}</option>`).join('')}</select>`; };
  const ficha = (n) => { const r = n.ia_respuestas + n.ia_pruebas, l = letras(n), e = resumenNegocio(n), ia = n.ia_usd * d, paga = ['activo', 'por_vencer', 'vencido'].includes(n.cuenta.estado); return `<details class="tarjeta negocio" data-ficha="${n.id}"${NF.abierto === n.id ? ' open' : ''}><summary><span><b>${n.id_cliente} · ${escapar(n.negocio)}</b><small>${escapar(n.numero ? telBonito(n.numero) : n.correo || 'Sin correo')}</small></span><span class="der"><b class="${e[0]}">${e[1]}</b><small>${n.cobra ? `${escapar(n.plan.nombre)}, ${pesos(n.plan.precio + (n.plan.extras?.total || 0))}${n.plan.precio !== n.plan.normal ? ' especial' : ''}` : 'Sin cobro'}</small></span></summary>
      <p class="sub">${n.dueno ? escapar(n.dueno) + ', ' : ''}${escapar(n.correo || 'Sin correo')}</p><p class="sub">${n.numero ? telBonito(n.numero) + ', ' : ''}${modo(n)}${n.cobra ? '' : '. Sin tope ni cobro'}</p>${estadoNegocio(n)}
      ${n.compras.filter((c) => !c.pagado_en).map((c) => `<div class="nota deuda"><p><b>Te debe ${pesos(c.precio)}</b><br>Paquete de ${enMiles(c.mensajes)}, ${cuando(c.pedido_en)}</p><button type="button" data-pagado="${c.id}" data-negocio="${n.id}">Ya me pagó</button></div>`).join('')}
      ${formaLicencia(n)}
      ${n.cobra ? formaPrecio(n) : n.especial?.nota ? `<p class="sub">${escapar(n.especial.nota)}</p>` : ''}
      ${n.cobra ? formaAdicionales(n) : ''}
      ${formaVoz(n)}
      <table class="tabla-uso"><tbody>${paga ? `<tr><th scope="row">Te queda en ${mesDe(NEG.mes)}<small>Paga ${pesos(n.plan.precio + (n.plan.extras?.total || 0))} y la IA va en ${pesos(ia)}, sin contar audios</small></th><td class="der"><b class="${n.plan.precio + (n.plan.extras?.total || 0) - ia < 0 ? 'rojo' : 'verde'}">${n.plan.precio + (n.plan.extras?.total || 0) - ia < 0 ? '-' : ''}${pesos(Math.abs(n.plan.precio + (n.plan.extras?.total || 0) - ia))}</b></td></tr>` : ''}
      <tr><th scope="row">Mensajes<small>${enMiles(n.bot)} del bot, ${enMiles(n.panel)} del panel${n.de_paquete ? `, ${enMiles(n.de_paquete)} salieron de paquetes` : ''}</small></th><td class="der">${enMiles(n.enviados)}</td></tr>
      ${n.cobra ? `<tr><th scope="row">Guardados en paquetes</th><td class="der">${enMiles(n.saldo)}</td></tr><tr><th scope="row">Tarjeta en Meta</th><td class="der">${n.tarjeta ? 'Sí' : 'No'}</td></tr>` : ''}
      <tr><th scope="row">Plantillas</th><td class="der">${enMiles(n.pl_marketing)} marketing, ${enMiles(n.pl_utilidad)} utilidad</td></tr><tr><th scope="row">Audios</th><td class="der">${enMiles(n.audios)}</td></tr>
      <tr><th scope="row">Tope de productos<small>Tiene ${enMiles(n.tamano.productos)}</small></th><td class="der">${tope(n)}</td></tr>
      <tr><th scope="row">Letras que lee la IA<small>${l > 160000 ? '<span class="rojo">Muy cerca del tamaño en que Claude cobra 5 veces más</span>' : 'Entre más letras, más cuesta cada respuesta'}</small></th><td class="der">${enMiles(l)}</td></tr>
      <tr><th scope="row">Costo de la IA<small>${r ? `${conDecimal(n.ia_usd * d / r)} por respuesta, en ${enMiles(r)}` : 'Todavía sin respuestas medidas'}</small></th><td class="der"><b>${pesos(ia)}</b></td></tr></tbody></table>
      ${n.compras.some((c) => c.pagado_en) ? `<details class="guia"><summary>Paquetes pagados</summary>${n.compras.filter((c) => c.pagado_en).map((c) => `<div class="prod"><b>${enMiles(c.mensajes)} por ${pesos(c.precio)}</b><p class="sub">Pagado ${cuando(c.pagado_en)}</p></div>`).join('')}</details>` : ''}</details>`; };
  fichaNegocio = ficha;
  z.innerHTML = `<div class="tarjeta buscar-negocio"><label for="qNegocios" style="margin-top:0">Buscar negocio</label><input id="qNegocios" type="search" placeholder="Número de cliente, nombre, teléfono o correo" autocomplete="off" value="${escapar(NF.q)}"><div id="fichasNegocios"></div></div><div id="listaNegocios"></div>
    <div class="tarjeta"><label for="mesNegocios" style="margin-top:0">Mes</label><select id="mesNegocios">${[...new Set([NEG.mes, ...NEG.meses])].sort().reverse().map((m) => `<option value="${m}"${m === NEG.mes ? ' selected' : ''}>${mesDe(m, { year: 'numeric' })}</option>`).join('')}</select>
      <div class="sumas" style="margin-top:16px"><p><b>${ns.length}</b> negocios</p><p><b>${enMiles(suma('enviados'))}</b> mensajes</p><p><b>${pesos(suma('ia_usd') * d)}</b> de IA</p><p><b class="${teDeben ? 'ocre' : ''}">${pesos(teDeben)}</b> te deben</p></div><p class="sub" style="margin-top:8px">El costo de la IA lo pagas tú. Incluye el chat de prueba y no incluye pasar audios a texto. Dólar a ${pesos(d)}. Se empezó a medir el 27 de diciembre de 2026.</p></div>
    <div class="tarjeta"><h2>Precio normal de los planes</h2><p class="sub">Lo pagan todos los que no tienen precio especial.</p>${NEG.planes.map((p) => `<form data-precioplan="${p.clave}" class="precio-plan"><label for="pp_${p.clave}">${escapar(p.nombre)}, ${enMiles(p.mensajes)} mensajes al mes${p.oculto ? ' (oculto: solo tú lo activas)' : ''}</label><div><input id="pp_${p.clave}" inputmode="numeric" autocomplete="off" value="${enMiles(p.precio)}"><button type="submit" class="claro">Guardar</button></div>${p.codigo ? `<p class="sub" style="margin:8px 0">Sale en la página solo a quien le mandes este enlace.</p><button type="button" class="claro" data-copiarenlace="https://asistente-wa-pagovox.onrender.com/?p=${escapar(p.codigo)}">Copiar enlace especial</button>` : ''}</form>`).join('')}<p id="mensajePlanes" class="mensaje" role="status"></p></div>
    ${tarjetaSalud(salud.data)}`;
  pintarNegocios();
}
// ---------- Buscador, filtros y precio especial ----------
const NF = { q: '', filtro: 'todos', abierto: null };
let fichaNegocio = () => '';
const grupoNegocio = (n) => ({ siempre: 'activo', activo: 'activo', prueba: 'prueba', por_vencer: 'vence', vencido: 'vence', inactivo: 'inactivo' })[n.cuenta.estado];
const resumenNegocio = (n) => { const c = n.cuenta; return c.pidio_plan ? ['ocre', 'Quiere su plan'] : c.estado === 'siempre' ? ['verde', 'Siempre activo'] : c.estado === 'prueba' ? c.desde ? ['ocre', `Prueba hasta el ${fechaCorta(c.hasta)}`] : ['', n.numero ? 'Conectado, sin empezar' : 'Preparando'] : c.estado === 'activo' ? ['verde', `Activo, ${fechaCorta(c.pagado_hasta)}`] : c.estado === 'por_vencer' ? ['ocre', `Vence el ${fechaCorta(c.pagado_hasta)}`] : c.estado === 'vencido' ? ['rojo', `Venció el ${fechaCorta(c.pagado_hasta)}`] : ['rojo', 'Inactivo']; };
function pintarNegocios() {
  const pasa = { todos: () => true, plan: (n) => !!n.cuenta.pidio_plan, prueba: (n) => grupoNegocio(n) === 'prueba', activo: (n) => grupoNegocio(n) === 'activo', vence: (n) => grupoNegocio(n) === 'vence', inactivo: (n) => grupoNegocio(n) === 'inactivo' };
  const q = plano(NF.q.trim()), num = q.replace(/[\s().+-]/g, ''), tel = /^\d{3,}$/.test(num) ? num : '';
  const porId = NEG.negocios.filter((n) => String(n.id_cliente) === q);
  const hallados = porId.length ? porId : NEG.negocios.filter((n) => !q || [n.negocio, n.correo, n.dueno].some((t) => plano(t).includes(q)) || (tel && String(n.numero || '').includes(tel)));
  const cuenta = (k) => hallados.filter(pasa[k]).length, l = hallados.filter(pasa[NF.filtro]);
  $('#fichasNegocios').innerHTML = fichas('negocios', NF.filtro, [['todos', 'Todos'], ['plan', 'Quieren su plan'], ['prueba', 'En prueba'], ['activo', 'Activos'], ['vence', 'Por vencer'], ['inactivo', 'Inactivos']].map(([k, t]) => [k, t, cuenta(k)]), 'Filtrar negocios');
  const van = l.slice(0, 50);
  $('#listaNegocios').innerHTML = van.map(fichaNegocio).join('') + (l.length > 50 ? `<p class="sub vacio-neg">Se muestran 50 de ${enMiles(l.length)}. Escribe el nombre para encontrar los demás.</p>` : !l.length ? `<p class="sub vacio-neg">${q ? 'No encontramos ningún negocio con ese dato.' : 'No hay negocios aquí.'}</p>` : '');
}
document.addEventListener('input', (e) => { if (e.target.id === 'qNegocios') { NF.q = e.target.value; pintarNegocios(); } });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-filtro=negocios]'); if (b) { NF.filtro = b.dataset.valor; pintarNegocios(); } });
document.addEventListener('toggle', (e) => { const id = e.target.dataset?.ficha; if (id) NF.abierto = e.target.open ? id : NF.abierto === id ? null : NF.abierto; }, true);
const leerPesos = (t) => { const x = t.replace(/[$\s]/g, ''); return /^\d{1,3}([.,]\d{3})+$|^\d+$/.test(x) ? Number(x.replace(/[.,]/g, '')) : NaN; };
// Licencia de PagoVox con la que se confirman solos los comprobantes de este negocio.
function formaLicencia(n) {
  const l = n.pagovox;
  return `<form class="precio-negocio" data-licencia="${n.id}"><label for="li_${n.id}">Licencia de PagoVox</label>
    ${l ? `<p class="fuerte ${l.activa ? 'verde' : 'ocre'}">Licencia ${l.licencia}${l.nombre ? ', ' + escapar(l.nombre) : ''}</p><p class="sub">${escapar(l.correo || '')}. ${l.activa ? 'Los comprobantes se confirman solos.' : 'En pausa: va con el plan Pro (o como adicional) al día.'}</p>` : '<p class="sub">Con ella, el bot confirma solo si llegó la plata. Va con el plan Pro.</p>'}
    ${DIAS_PV[n.id] ? `<p class="nota">Pagó Pro y falta sumarle ${DIAS_PV[n.id] * 30} días de PagoVox. ${l ? 'Se vuelve a intentar solo.' : 'Une aquí su licencia y se le suman.'}</p>` : ''}
    <input id="li_${n.id}" name="licencia" inputmode="numeric" autocomplete="off" placeholder="${l ? 'Otro número, si la vas a cambiar' : 'Ej.: 11'}"><div class="botones"><button type="submit">Buscar licencia</button>${l ? `<button type="button" class="claro rojo" data-quitarlicencia="${n.id}">Quitar</button>` : ''}</div><div class="mensaje" role="status"></div></form>`;
}
document.addEventListener('submit', async (e) => {
  const id = e.target.dataset?.licencia; if (!id) return;
  e.preventDefault();
  const f = e.target, m = f.querySelector('.mensaje'), b = f.querySelector('[type=submit]'), n = Number(f.licencia.value.replace(/\D/g, '')), guardar = b.dataset.num === String(n);
  const decir = (t, c = '') => { m.className = 'mensaje ' + c; m.innerHTML = t; };
  if (!n) return decir('Escribe el número de la licencia, por ejemplo 11.', 'error');
  b.disabled = true;
  try {
    const l = await pedirCobro({ accion: 'licencia', agente: id, licencia: n, guardar });
    if (guardar) { avisar(`Listo, quedó con la licencia ${n}.`); return cargarNegocios(); }
    decir(`<b>${escapar(l.nombre || 'Sin nombre')}</b>, ${escapar(l.correo)}<br>${l.pagos ? `${enMiles(l.pagos)} pagos en los últimos 2 días. El último, ${cuando(l.ultimo)}` : '<span class="ocre">PagoVox no tiene pagos de los últimos 2 días. Revisa que le esté funcionando.</span>'}`);
    b.dataset.num = n; b.textContent = 'Sí, es esta. Unirla';
  } catch (x) { console.error(x); decir(escapar(x.amable || 'No se pudo buscar. Revisa tu internet e inténtalo otra vez.'), 'error'); }
  b.disabled = false;
});
document.addEventListener('input', (e) => { const b = e.target.closest('[data-licencia]')?.querySelector('[type=submit]'); if (b?.dataset.num) { delete b.dataset.num; b.textContent = 'Buscar licencia'; } });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-quitarlicencia]'); if (!b) return;
  if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = '¿Seguro? Sí, quitarla'; return; }
  b.disabled = true;
  try { await pedirCobro({ accion: 'licencia', agente: b.dataset.quitarlicencia, licencia: null }); avisar('Listo. Los comprobantes se revisan a mano.'); await cargarNegocios(); }
  catch (x) { console.error(x); b.disabled = false; avisar(x.amable || 'No se pudo quitar. Inténtalo otra vez.', true); }
});
// Funciones sueltas que el plan no trae, con su valor al mes.
function formaAdicionales(n) {
  const l = ADI[n.id] || [];
  if (!l.length) return '';
  return `<div class="precio-negocio adicionales"><h3>Adicionales</h3><p class="sub">Solo para este negocio. El valor se suma a su pago de cada mes; en $0 es cortesía.</p>
    ${l.map((x) => `<form data-adicional="${n.id}" data-clave="${x.clave}"><label for="ad_${n.id}_${x.clave}">${escapar(x.nombre)}${x.puesto ? ` <em class="verde">Activo</em>` : ''}</label>
      <div><input id="ad_${n.id}_${x.clave}" name="precio" inputmode="numeric" autocomplete="off" placeholder="Valor al mes" value="${x.puesto ? enMiles(x.precio) : ''}"><button type="submit" class="claro">${x.puesto ? 'Guardar' : 'Activar'}</button>${x.puesto ? '<button type="button" class="claro rojo" data-quitaradicional>Quitar</button>' : ''}</div></form>`).join('')}<p class="mensaje" role="status"></p></div>`;
}
async function ponerAdicional(f, si) {
  const m = f.closest('.adicionales').querySelector('.mensaje'), decir = (t) => { m.textContent = t; m.className = 'mensaje error'; };
  const escrito = f.precio.value.trim(), v = escrito ? leerPesos(escrito) : null;
  if (si && !(v >= 0 && v <= 5000000)) return decir('Escribe el valor al mes. Si es cortesía, escribe 0.');
  const { error } = await cliente.rpc('admin_adicionales', { p_agente: f.dataset.adicional, p_clave: f.dataset.clave, p_si: si, p_precio: si ? v : 0 });
  if (error) { console.error(error); return decir('No se pudo guardar. Inténtalo otra vez.'); }
  avisar(si ? `Adicional activo: ${pesos(v)} al mes.` : 'Adicional quitado.'); await cargarNegocios(); cargarUso();
}
document.addEventListener('submit', (e) => { if (!e.target.dataset?.adicional) return; e.preventDefault(); ponerAdicional(e.target, true); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-quitaradicional]'); if (!b) return;
  if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = '¿Seguro? Sí, quitar'; return; }
  ponerAdicional(b.closest('form'), false);
});
function formaPrecio(n) {
  const x = n.especial || {}, vencio = x.precio && x.hasta && new Date(x.hasta) < Date.now(), v = vencio ? null : x.precio, dura = v && x.hasta ? 'igual' : 'siempre';
  const ops = [...(dura === 'igual' ? [['igual', `Hasta el ${fechaDe(x.hasta)}`]] : []), ['siempre', 'Para siempre'], ['1', 'Por 1 mes'], ['3', 'Por 3 meses'], ['6', 'Por 6 meses'], ['12', 'Por 12 meses']];
  return `<form class="precio-negocio" data-especial="${n.id}"><label for="pl_${n.id}">Plan</label><select id="pl_${n.id}" data-ajuste="plan" data-negocio="${n.id}">${NEG.planes.map((p) => `<option value="${p.clave}"${p.clave === n.plan.clave ? ' selected' : ''}>${escapar(p.nombre)}, ${pesos(p.precio)}${p.oculto ? ', oculto' : ''}</option>`).join('')}</select>
    <div class="filtros"><div><label for="pe_${n.id}">Precio especial al mes</label><input id="pe_${n.id}" name="precio" inputmode="numeric" autocomplete="off" placeholder="Vacío: paga ${pesos(n.plan.normal)}" value="${v ? enMiles(v) : ''}"></div><div><label for="du_${n.id}">Hasta cuándo</label><select id="du_${n.id}" name="duracion">${ops.map(([k, t]) => `<option value="${k}"${k === dura ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>
    ${vencio ? `<p class="sub">Tuvo ${pesos(x.precio)} hasta el ${fechaDe(x.hasta)}.</p>` : ''}<label for="no_${n.id}">Nota para ti</label><input id="no_${n.id}" name="nota" maxlength="300" autocomplete="off" placeholder="El cliente no la ve" value="${escapar(x.nota || '')}">
    <button type="submit">Guardar precio</button><p class="mensaje" role="status"></p></form>`;
}
document.addEventListener('submit', async (e) => {
  const f = e.target, id = f.dataset?.especial, plan = f.dataset?.precioplan; if (!id && !plan) return;
  e.preventDefault();
  const m = id ? f.querySelector('.mensaje') : $('#mensajePlanes'), decir = (t) => { m.textContent = t; m.className = 'mensaje error'; };
  const escrito = (id ? f.precio.value : $('#pp_' + plan).value).trim(), v = escrito ? leerPesos(escrito) : null;
  if (v === null && plan) return decir('Escribe el precio.');
  if (v !== null && !(v >= 1000 && v <= 5000000)) return decir('Escribe el precio completo, por ejemplo 20.000.');
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  const { data, error } = await cliente.rpc(id ? 'poner_precio_especial' : 'poner_precio_plan', id ? { p_agente: id, p_precio: v, p_duracion: f.duracion.value, p_nota: f.nota.value } : { p_plan: plan, p_precio: v });
  if (error || !data) { console.error(error); b.disabled = false; return decir('No se pudo guardar. Inténtalo otra vez.'); }
  avisar(id ? v ? `Precio especial guardado: ${pesos(v)}.` : 'Guardado. Paga el precio normal.' : `Precio guardado: ${pesos(v)}.`); await cargarNegocios(); cargarUso();
});
async function ajustarNegocio(id, que, valor, bien) {
  const { data, error } = await cliente.rpc('ajustar_negocio', { p_agente: id, p_que: que, p_valor: String(valor) });
  if (error || !data) console.error(error);
  avisar(error || !data ? 'No se pudo guardar. Inténtalo otra vez.' : bien, !!error || !data);
  await cargarNegocios(); cargarUso();
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'mesNegocios') { mesNeg = e.target.value; cargarNegocios(); }
  const d = e.target.dataset; if (d?.ajuste) ajustarNegocio(d.negocio, d.ajuste, e.target.value, d.ajuste === 'plan' ? `Plan ${NEG.planes.find((p) => p.clave === e.target.value).nombre} activado.` : `Ahora caben ${enMiles(e.target.value)} productos.`);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pagado]'); if (!b) return;
  if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = '¿Seguro? Sí, me pagó'; return; }
  b.disabled = true; ajustarNegocio(b.dataset.negocio, 'pagado', b.dataset.pagado, 'Marcado como pagado. Ya puede pedir otro paquete.');
});

function empezarUso() { cargarUso(); setInterval(() => { if (!document.hidden) cargarUso(); }, 60000); }
