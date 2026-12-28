// Mi plan: cuántos mensajes van en el mes, qué pasa al acabarse, la tarjeta en Meta y las plantillas.
let U = null, usoMal = false, pagoMeta = null, enviosPl = null, NEG = null, mesNeg = '';
const enMiles = (n) => Number(n || 0).toLocaleString('es-CO');
const aPesos = (usd) => usd * U.precios.dolar;
const conDecimal = (n) => '$' + Number(n).toLocaleString('es-CO', { maximumFractionDigits: n < 10 ? 1 : 0 });
const mesDe = (f, d = {}) => new Date(f + 'T12:00:00Z').toLocaleDateString('es-CO', { timeZone: 'UTC', month: 'long', ...d });
const primeroQueViene = () => { const f = new Date(U.mes + 'T12:00:00Z'); f.setUTCMonth(f.getUTCMonth() + 1); return '1 de ' + mesDe(f.toISOString().slice(0, 10)); };
const topePara = () => U.al_tope === 'persona' ? U.limite - 50 : U.maximo;
const botParado = () => topePara() != null && U.enviados >= topePara();
const costoPl = (tipo) => aPesos(tipo === 'MARKETING' ? U.precios.meta_marketing_usd : U.precios.meta_utilidad_usd);

async function cargarUso() {
  const { data, error } = await cliente.rpc('mi_uso');
  usoMal = !!error || !data; if (usoMal) { console.error(error); return pintarPlan(); }
  const cambio = JSON.stringify(data) !== JSON.stringify(U); U = data;
  if (U.admin && !$('[data-sec=negocios]')) {
    $('#secciones .grupo:last-of-type')?.insertAdjacentHTML('afterend', '<div class="grupo"><h2>Administrar</h2><a href="configuracion.html#negocios" data-sec="negocios">Negocios<span></span></a></div>');
    if (location.hash === '#negocios') marcarMenu('negocios');
  }
  if (!cambio) return;
  pintarPlan();
  if (typeof E !== 'undefined' && E.agente && ['inicio', 'chats'].includes(E.sec) && !E.ocupado && !ventana.open) pintar();
}
function barraUso() {
  const p = Math.min(100, U.enviados / U.limite * 100), nivel = U.enviados >= U.limite - 50 ? 'lleno' : U.enviados >= U.limite * 0.8 ? 'cerca' : '';
  return `<p class="cuenta-uso"><b>${enMiles(U.enviados)}</b> de ${enMiles(U.limite)}</p><div class="barra ${nivel}" role="progressbar" aria-label="Mensajes usados" aria-valuemin="0" aria-valuemax="${U.limite}" aria-valuenow="${Math.min(U.enviados, U.limite)}"><i style="width:${p}%"></i></div>`;
}
function estadoUso() {
  const quedan = Math.max(0, U.limite - U.enviados);
  if (botParado()) return `<b class="rojo">El bot ya no contesta hasta el ${primeroQueViene()}.</b> Atiende los chats desde tu WhatsApp, allá es gratis.`;
  if (U.enviados >= U.limite) return `<b class="ocre">Pasaste los ${enMiles(U.limite)} gratis de Meta.</b> Cada mensaje cuesta cerca de ${conDecimal(aPesos(U.precios.meta_servicio_usd))}, y Meta lo cobra a tu tarjeta.`;
  return `Te quedan ${enMiles(quedan)}. La cuenta vuelve a cero el ${primeroQueViene()}.`;
}
// En Inicio.
const tarjetaUso = () => !U ? '' : `<a class="tarjeta uso-inicio" href="configuracion.html#plan"><h2>Mensajes de ${mesDe(U.mes)}</h2>${barraUso()}<p class="sub">${estadoUso()}</p></a>`;
// En el chat, junto al botón de enviar.
const notaEnvio = () => !U ? '' : U.enviados >= U.limite - 50
  ? `<p class="nota-envio"><b class="ocre">Ya van ${enMiles(U.enviados)} mensajes este mes.</b> Contéstale desde tu WhatsApp: es gratis y no cuenta.</p>`
  : '<p class="nota-envio">Este mensaje cuenta en tu plan. Si contestas desde tu WhatsApp, es gratis.</p>';
const notaPlantilla = (tipo) => !U ? 'Meta puede cobrarte este mensaje.' : `Meta te cobra cerca de <b>${conDecimal(costoPl(tipo))}</b> por esta plantilla. No gasta tus ${enMiles(U.limite)} mensajes.`;

// ---------- Pantalla «Mi plan» ----------
const enlaceTarjeta = () => pagoMeta?.portafolio ? `https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=${pagoMeta.cuenta}&business_id=${pagoMeta.portafolio}&placement=whatsapp_ads` : 'https://business.facebook.com/latest/billing_hub/accounts/';
function zonaTarjeta() {
  if (!U.conectado) return '<p>Primero <a href="#conexion">conecta tu WhatsApp</a>. La tarjeta se pone en la cuenta de Meta de tu número.</p>';
  if (!pagoMeta) return '<p class="sub">Buscando tu cuenta en Meta…</p>';
  return `${pagoMeta.tarjeta ? '<p class="bien-timbre">Meta ya tiene un medio de pago en tu cuenta</p>' : ''}<a class="boton" target="_blank" rel="noopener" href="${escapar(enlaceTarjeta())}">${pagoMeta.tarjeta ? 'Ver mi tarjeta en Meta' : 'Poner mi tarjeta en Meta'}</a>
    <p class="sub" style="margin-top:10px">Ábrelo con el mismo Facebook con el que conectaste tu número. La tarjeta la guarda Meta; nosotros no la vemos.</p>
    ${pagoMeta.portafolio ? '' : `<ol><li>Escoge el portafolio${pagoMeta.portafolio_nombre ? ` <b>${escapar(pagoMeta.portafolio_nombre)}</b>` : ' de tu negocio'}.</li><li>Entra a <b>Cuentas</b> y escoge tu cuenta de WhatsApp${pagoMeta.cuenta ? `, la que termina en <b>${escapar(pagoMeta.cuenta.slice(-4))}</b>` : ''}.</li><li>Toca <b>Agregar un método de pago</b>.</li></ol>`}`;
}
function zonaPlantillas() {
  const m = U.pl_marketing, u = U.pl_utilidad, fila = (t, n, tipo) => `<tr><th scope="row">${t}<small>${conDecimal(costoPl(tipo))} cada una, más o menos</small></th><td class="der">${enMiles(n)}</td><td class="der">${conDecimal(n * costoPl(tipo))}</td></tr>`;
  return `<p>Las plantillas <b>no gastan tus ${enMiles(U.limite)} mensajes</b>. Meta las cobra aparte, desde la primera, a la tarjeta que tengas allá.</p>
    <table class="tabla-uso"><thead><tr><th>Tipo</th><th class="der">Enviadas</th><th class="der">Costo</th></tr></thead><tbody>${fila('Marketing', m, 'MARKETING')}${fila('Utilidad', u, 'UTILITY')}</tbody><tfoot><tr><th scope="row">Total</th><td class="der">${enMiles(m + u)}</td><td class="der">${conDecimal(m * costoPl('MARKETING') + u * costoPl('UTILITY'))}</td></tr></tfoot></table>
    ${m + u ? '<details class="guia" id="cualesPl"><summary>¿Cuáles envié?</summary><div id="listaPl"><p class="sub">Cargando…</p></div></details>' : ''}
    <p class="sub">El valor es aproximado: depende del dólar y Meta solo cobra las que entrega. La cuenta exacta está en Meta.</p>`;
}
function pintarPlan() {
  const z = $('#zonaPlan'); if (!z) return;
  if (!U) { z.innerHTML = `<div class="tarjeta"><p class="${usoMal ? 'error' : 'sub'}">${usoMal ? 'No se pudo cargar tu plan. Revisa tu internet y recarga la página.' : 'Cargando…'}</p></div>`; return; }
  const op = (v, t, d) => `<label class="opcion"><input type="radio" name="alTope" value="${v}"${U.al_tope === v ? ' checked' : ''}><span><b>${t}</b><span class="sub">${d}</span></span></label>`;
  const lim = enMiles(U.limite);
  z.innerHTML = `<div class="tarjeta"><h2>Mensajes de ${mesDe(U.mes)}</h2>${barraUso()}<p>${estadoUso()}</p>
      <table class="tabla-uso"><tbody><tr><th scope="row">Respuestas del bot</th><td class="der">${enMiles(U.bot)}</td></tr><tr><th scope="row">Escritos por ti desde este panel</th><td class="der">${enMiles(U.panel)}</td></tr><tr><th scope="row">Escritos por ti desde tu WhatsApp</th><td class="der">Gratis</td></tr></tbody></table>
      <p class="sub">Los mensajes que te mandan los clientes no cuentan. Te avisamos cuando lleves ${enMiles(U.limite * 0.8)} y ${enMiles(U.limite - 50)}.</p></div>
    <div class="tarjeta"><form id="formTope"><fieldset style="margin:0"><legend><h2>Cuando se acaben los ${lim}</h2></legend>
      ${op('persona', 'Pasar los chats a una persona', `A los ${enMiles(U.limite - 50)} el bot le dice a cada cliente, una sola vez, que ya lo atiende alguien, y suena el timbre. Tú sigues desde tu WhatsApp. No pagas nada extra.`)}
      ${op('seguir', 'Seguir contestando con mi tarjeta', `Meta te cobra cerca de ${conDecimal(aPesos(U.precios.meta_servicio_usd))} por mensaje desde el ${enMiles(U.limite + 1)}. Unos ${pesos(aPesos(U.precios.meta_servicio_usd) * 500)} por 500 mensajes.${U.maximo ? ` El bot para a los ${enMiles(U.maximo)}.` : ''} Sin tarjeta, Meta no entrega los mensajes.`)}
      </fieldset><button type="submit">Guardar</button></form><div id="mensajeTope" class="mensaje" role="status"></div></div>
    <div class="tarjeta" id="tarjetaMeta"><h2>Tarjeta en Meta</h2><div id="zonaTarjeta">${zonaTarjeta()}</div></div>
    <div class="tarjeta"><h2>Plantillas de ${mesDe(U.mes)}</h2>${zonaPlantillas()}</div>`;
  if (location.hash === '#plan') buscarPago();
}
let buscandoPago = false;
async function buscarPago() {
  if (pagoMeta || buscandoPago || !U?.conectado) return; buscandoPago = true;
  // Si Meta no contesta, queda el camino general con sus pasos.
  try { pagoMeta = await pedirServidor({ accion: 'pago' }); } catch (e) { console.error(e); pagoMeta = {}; }
  buscandoPago = false; const z = $('#zonaTarjeta'); if (z) z.innerHTML = zonaTarjeta();
}
async function listarPl() {
  const z = $('#listaPl'); if (!z) return;
  const { data, error } = await cliente.from('mensajes').select('id,texto,origen,enviado_en,conversaciones!inner(agente_id,clientes(nombre,telefono))').eq('conversaciones.agente_id', agente.id).in('origen', ['plantilla_marketing', 'plantilla_utilidad']).gte('enviado_en', U.mes + 'T00:00:00-05:00').order('enviado_en', { ascending: false }).limit(100);
  if (error) { console.error(error); z.innerHTML = '<p class="error">No se pudieron cargar. Inténtalo otra vez.</p>'; return; }
  z.innerHTML = data.map((m) => { const c = m.conversaciones?.clientes || {}; return `<div class="prod"><b>${escapar(c.nombre || telBonito(c.telefono))}</b><p class="sub">${m.origen === 'plantilla_marketing' ? 'Marketing' : 'Utilidad'}, ${cuando(m.enviado_en)}</p><p class="corta">${escapar(m.texto.replace(/^\[foto\]\s*/, '').replace(/\s+/g, ' '))}</p></div>`; }).join('') + (data.length === 100 ? '<p class="sub">Se muestran las últimas 100.</p>' : '');
}
document.addEventListener('toggle', (e) => { if (e.target.id === 'cualesPl' && e.target.open) listarPl(); }, true);
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'formTope') return;
  e.preventDefault();
  const v = e.target.alTope.value, b = e.target.querySelector('[type=submit]'); b.disabled = true;
  const { data, error } = await cliente.from('agentes').update({ al_tope: v }).eq('id', agente.id).select('id');
  if (error || !data?.length) { console.error(error); b.disabled = false; return mostrar('mensajeTope', 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.', 'error'); }
  await cargarUso(); b.disabled = false;
  if ($('#formTope [type=submit]')) $('#formTope [type=submit]').disabled = false;
  mostrar('mensajeTope', v === 'seguir' && !pagoMeta?.tarjeta ? 'Guardado. Revisa abajo que tengas tarjeta en Meta.' : 'Guardado.', 'ok');
});

// ---------- Negocios: solo la ve el administrador ----------
async function cargarNegocios() {
  const z = $('#zonaNegocios'); if (!z) return;
  const { data, error } = await cliente.rpc('uso_negocios', mesNeg ? { p_mes: mesNeg } : {});
  if (error) { console.error(error); z.innerHTML = '<div class="tarjeta"><p class="error">No se pudo cargar.</p></div>'; return; }
  NEG = data; const d = NEG.dolar, ns = NEG.negocios, suma = (k) => ns.reduce((s, n) => s + Number(n[k]), 0);
  const modo = (n) => !n.numero ? 'Sin WhatsApp conectado' : n.modo === 'todos' ? 'Atiende a todos' : n.modo === 'prueba' ? 'En prueba' : 'Bot apagado';
  z.innerHTML = `<div class="tarjeta"><label for="mesNegocios" style="margin-top:0">Mes</label><select id="mesNegocios">${[...new Set([NEG.mes, ...NEG.meses])].sort().reverse().map((m) => `<option value="${m}"${m === NEG.mes ? ' selected' : ''}>${mesDe(m, { year: 'numeric' })}</option>`).join('')}</select>
      <div class="sumas" style="margin-top:16px"><p><b>${ns.length}</b> negocios</p><p><b>${enMiles(suma('enviados'))}</b> mensajes</p><p><b>${pesos(suma('ia_usd') * d)}</b> de IA</p></div><p class="sub" style="margin-top:8px">El costo de la IA lo pagas tú. Incluye el chat de prueba y no incluye pasar audios a texto. Dólar a ${pesos(d)}. Se empezó a medir el 27 de diciembre de 2026.</p></div>
    ${ns.map((n) => { const r = n.ia_respuestas + n.ia_pruebas; return `<div class="tarjeta"><h2>${escapar(n.negocio)}</h2><p class="sub">${escapar(n.correo || 'Sin correo')}</p><p class="sub">${n.numero ? telBonito(n.numero) + ', ' : ''}${modo(n)}</p>
      <table class="tabla-uso"><tbody><tr><th scope="row">Mensajes<small>${enMiles(n.bot)} del bot, ${enMiles(n.panel)} del panel</small></th><td class="der">${enMiles(n.enviados)} de ${enMiles(n.limite)}</td></tr><tr><th scope="row">Al acabarse</th><td class="der">${n.al_tope === 'persona' ? 'Pasa a una persona' : 'Sigue con tarjeta'}</td></tr><tr><th scope="row">Plantillas</th><td class="der">${enMiles(n.pl_marketing)} marketing, ${enMiles(n.pl_utilidad)} utilidad</td></tr><tr><th scope="row">Audios</th><td class="der">${enMiles(n.audios)}</td></tr><tr><th scope="row">Costo de la IA<small>${r ? `${conDecimal(n.ia_usd * d / r)} por respuesta, en ${enMiles(r)}` : 'Todavía sin respuestas medidas'}</small></th><td class="der"><b>${pesos(n.ia_usd * d)}</b></td></tr></tbody></table></div>`; }).join('')}`;
}
document.addEventListener('change', (e) => { if (e.target.id === 'mesNegocios') { mesNeg = e.target.value; cargarNegocios(); } });

function empezarUso() { cargarUso(); setInterval(() => { if (!document.hidden) cargarUso(); }, 60000); }
