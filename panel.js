// Chats, Pagos y Pedidos. Los permisos los pone la base: cada dueño solo recibe lo suyo.
const E = { sec: 'inicio', chats: [], pagos: [], pedidos: [], chat: null, msgs: [], pedido: null, busca: '', agente: null, borrador: {}, ocupado: false,
  f: { chats: '', pagos: '', pedidos: '', plantillas: '' }, fecha: { pagos: '', pedidos: '' }, q: { pagos: '', pedidos: '' } };
const TOPE = 500;
const vista = $('#vista'), ventana = $('#ventana');
const fallo = (r) => { if (r.error) throw r.error; return r.data; };
const enHumano = (c) => c.estado === 'humano' && (!c.pausa_hasta || new Date(c.pausa_hasta) > new Date());
const urge = (c) => !!c.alerta || (enHumano(c) && c.autor === 'cliente');
const nombreDe = (c) => c?.nombre || telBonito(c?.telefono) || 'Cliente';
const iniciales = (c) => c.nombre ? c.nombre.trim().split(/\s+/).slice(0, 2).map((x) => [...x][0]).join('').toUpperCase() : (c.telefono || '').slice(-2);
const etiqueta = (p) => 'Pedido ' + p.numero;
const vencio = (c) => !c.ultimo_cliente || Date.now() - new Date(c.ultimo_cliente) > 864e5;

async function traer() {
  const [c, p, q, a] = await Promise.all([
    cliente.rpc('panel_chats'),
    cliente.from('pagos').select('*, cotizaciones(numero,total), conversaciones(clientes(nombre,telefono))').order('creado_en', { ascending: false }).limit(TOPE),
    cliente.from('cotizaciones').select('*, pagos(*), conversaciones(clientes(nombre,telefono))').in('estado', ['abierta', 'confirmada', 'pagada']).order('creado_en', { ascending: false }).limit(TOPE),
    EMP ? cliente.rpc('mi_puesto').then((r) => ({ ...r, data: r.data && [r.data] })) : cliente.from('agentes').select('modo_bot,modo_antes,apagado_hasta,phone_number_id').eq('id', E.agente.id).limit(1),
  ]);
  if (EMP) { // si lo quitaron o cambió su permiso, se nota aquí
    const x = fallo(a)?.[0]; if (!x || x.cerrado) { await salirEmpleado(x ? 'cerrado' : 'quitado'); throw new Error('sin acceso'); }
    if (!!x.empleado.plantillas !== !!EMP.plantillas) return location.reload(); // le dieron o le quitaron las plantillas
    EMP = x.empleado; F.mias = [{ clave: 'avisos', incluida: true, prendida: EMP.avisos }];
  }
  if (fallo(a)[0]) { Object.assign(E.agente, a.data[0]); pintarBot(E.agente); }
  E.chats = fallo(c); E.pagos = fallo(p); E.pedidos = fallo(q);
  if (EMP) { if (E.chat) await traerMensajes(); return; }
  await cargarFunciones();
  if (E.sec === 'citas' && prendida('citas')) await cargarCitas();
  if (E.sec === 'carta' && prendida('menu')) await cargarCarta();
  if (E.sec === 'mesas' || E.sec === 'domicilio') await cargarMesas();
  await pintarNavMesas();
  if (prendida('resumen')) { const r = await cliente.rpc('mi_resumen'); if (r.error) console.error(r.error); else E.resumen = r.data; } else E.resumen = null;
  if (E.chat) await traerMensajes();
}
let pedida = 0, puesta = 0;
async function traerMensajes() {
  const id = E.chat, mia = ++pedida;
  const m = fallo(await cliente.from('mensajes').select('id,autor,texto,adjuntos,enviado_en,leyendo,origen,empleado,entrega').eq('conversacion_id', id).order('enviado_en', { ascending: false }).limit(150));
  if (id !== E.chat || mia < puesta) return; // ya llegó una respuesta más nueva
  puesta = mia; E.msgs = m.reverse(); recogerEnviados(id, E.msgs);
}

const grupoDe = (p) => p.entregado_en ? 4 : p.enviado_en ? 2 : p.cobrado_en ? 0 : (p.estado !== 'abierta' || p.pagos.length) ? 1 : 3;
const GRUPOS = [['Listos para enviar', 'verde'], ['Por cobrar', 'ocre'], ['En camino', ''], ['Cotizando', ''], ['Entregados', '']];

// Filtros de fecha y texto que comparten Pagos y Pedidos.
const enFecha = (f, v) => !v || (v === 'hoy' ? dia(f) === dia(Date.now()) : dia(f) >= dia(Date.now() - 6 * 864e5));
const coincide = (q, datos, tel) => {
  const x = plano(q).trim(), n = x.replace(/[$.\s]/g, '');
  return !x || datos.some((d) => plano(d).includes(x)) || (/^\d+$/.test(n) && [...datos, tel].some((d) => String(d ?? '').replace(/\D/g, '').includes(n)));
};
const barra = (sec, texto) => `<div class="filtros"><div class="ancho"><label for="q-${sec}">Buscar</label><input id="q-${sec}" type="search" data-q="${sec}" placeholder="${texto}" value="${escapar(E.q[sec])}"></div><div><label for="fecha-${sec}">Fecha</label><select id="fecha-${sec}" data-fecha="${sec}">${[['', 'Todas'], ['hoy', 'Hoy'], ['semana', 'Últimos 7 días']].map(([v, t]) => `<option value="${v}"${v === E.fecha[sec] ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>`;
const tope = (l) => l.length >= TOPE ? `<p class="sub">Se muestran los últimos ${TOPE}.</p>` : '';

function numeros() {
  const n = { chats: E.chats.filter(urge).length, pagos: E.pagos.filter((p) => p.estado === 'por_revisar').length, pedidos: E.pedidos.filter((p) => grupoDe(p) === 0).length };
  for (const k in n) { const s = $(`[data-sec=${k}] span`); if (s) s.textContent = n[k] || ''; }
}

function verChats() {
  const q = E.busca.toLowerCase(), qn = q.replace(/\D/g, '');
  let l = E.chats.filter((c) => !q || (c.nombre || '').toLowerCase().includes(q) || (qn && c.telefono.includes(qn)));
  const sin = (c) => c.autor === 'cliente', nSin = l.filter(sin).length;
  const nBot = l.filter((c) => c.solo_bot).length, soloBot = E.f.chats === 'bot';
  if (E.f.chats) l = l.filter(soloBot ? (c) => c.solo_bot : sin);
  const g = soloBot ? [['Los atendió solo el bot', l, '', '']] : [[EMP ? 'Necesitan una persona' : 'Te necesitan a ti', l.filter(urge), 'rojo', 'urge'], [EMP ? 'Los atiende una persona' : 'Los atiendes tú', l.filter((c) => !urge(c) && enHumano(c)), '', ''], ['Los atiende el bot', l.filter((c) => !urge(c) && !enHumano(c)), '', '']];
  const filas = g.filter((x) => x[1].length).map(([t, cs, col, cl]) => `<h2 class="g ${col}">${t}</h2>` + cs.map((c) => `<button type="button" class="fila ${cl}" data-chat="${c.id}" aria-pressed="${c.id === E.chat}"><span class="ini" aria-hidden="true">${escapar(iniciales(c))}</span><span class="cuerpo"><span class="linea1"><span class="corta">${escapar(nombreDe(c))}</span><time>${cuando(c.enviado_en || c.ultima_actividad, true)}</time></span><span class="sub corta">${c.autor === 'bot' ? 'Bot: ' : c.autor === 'persona' ? escapar(quienDe(c.empleado)) + ': ' : ''}${escapar(resumenMensaje(c.texto))}</span>${c.alerta ? `<span class="fuerte rojo">${escapar(c.alerta)}</span>` : ''}</span></button>`).join('')).join('');
  const vacio = E.chats.length ? `<p class="vacio">${soloBot && !E.busca ? '<b>No hay chats por revisar</b>Aquí salen los clientes de los últimos 3 días que atendió el bot sin que nadie de tu equipo escribiera.' : E.f.chats && !E.busca ? 'No hay chats sin responder.' : 'Nadie coincide con esos filtros.'}</p>` : `<p class="vacio"><b>Todavía no hay chats</b>${EMP || E.agente.phone_number_id ? 'Cuando un cliente escriba, aparece aquí.' : 'Tu WhatsApp aún no está conectado. Conéctalo en <a href="configuracion.html">Mi agente</a>.'}</p>`;
  return `<section class="lista" aria-label="Lista de chats"><h1>Chats</h1><div class="busca"><label for="busca">Buscar</label><input id="busca" type="search" placeholder="Nombre o celular" value="${escapar(E.busca)}">${E.chats.length ? fichas('chats', E.f.chats, [['', 'Todos'], ['sin', 'Sin responder', nSin], ['bot', 'Solo el bot', nBot]], 'Filtro de chats') : ''}</div><div id="filas">${filas || vacio}</div></section>${verChat()}`;
}
// El bot se calla solo cuando el dueño escribe, y vuelve a los minutos que tenga puestos el negocio.
const minutosPausa = () => { const n = E.agente.pausa_minutos ?? 15; return n === 1 ? '1 minuto' : n + ' minutos'; };
const notaPausa = (c, h) => E.agente.modo_bot === 'apagado' ? '' : `<p class="sub nota-pausa">${!h ? `Al enviar, el bot se calla ${minutosPausa()} en este chat.` : c.pausa_hasta ? `El bot vuelve a las ${horaDe(c.pausa_hasta)} Si escribes otra vez, espera ${minutosPausa()} más.` : 'El bot no contesta aquí hasta que toques «Devolver al bot».'}</p>`;
// Etiqueta para saber de un vistazo si escribió el bot o el dueño, y por dónde.
// Cada empleado queda con su nombre. Sin nombre fue el dueño, o alguien desde el celular del negocio.
const quienDe = (n) => EMP ? (n === EMP.nombre ? 'Tú' : n || 'El negocio') : n || 'Tú';
function quienEscribio(m) {
  if (m.autor === 'cliente') return '';
  if (m.autor === 'bot') return '<span class="quien">🤖 Bot</span>';
  const por = m.origen === 'whatsapp' ? (EMP ? ' · desde el WhatsApp' : ' · desde tu WhatsApp') : m.origen === 'panel' ? ' · desde el panel' : /^plantilla_/.test(m.origen || '') ? ' · plantilla' : '';
  return `<span class="quien">👤 ${escapar(quienDe(m.empleado))}${por}</span>`;
}
function verChat() {
  const c = E.chats.find((x) => x.id === E.chat);
  if (!c) return '<section class="det"><p class="vacio"><b>Elige un chat</b>Aquí verás la conversación.</p></section>';
  const h = enHumano(c), ped = E.pedidos.find((p) => p.conversacion_id === c.id);
  const estado = !h ? 'Lo atiende el bot' : c.pausa_hasta ? 'Bot en pausa hasta las ' + horaDe(c.pausa_hasta) : EMP ? 'Lo atiende una persona. El bot está en pausa.' : 'Lo atiendes tú. El bot está en pausa.';
  const ms = E.msgs.map((m) => {
    return `<div class="m ${m.autor}"><div>${quienEscribio(m)}${dentroDelMensaje(m)}${puedeEnsenar(m) ? `<button type="button" class="texto ensenar-bot" data-ensenar="${escapar(m.id)}">🎓 Enseñarle al bot</button>` : ''}<small>${m.autor === 'cliente' ? 'Cliente, ' : ''}${cuando(m.enviado_en)}${marcaEntrega(m)}</small></div></div>`;
  }).join('') + verSalida(c.id);
  const pie = vencio(c) ? '<p class="sub">Pasaron más de 24 horas desde su último mensaje. WhatsApp no permite escribirle hasta que él escriba, salvo con una plantilla aprobada.</p>' + (!puedePl() ? '' : `<button type="button" class="claro" data-plchat="${c.id}" style="margin-top:8px">Enviar una plantilla</button>`)
    : `${compositor(c)}${notaPausa(c, h)}${notaEnvio()}`;
  return `<section class="det" aria-label="Conversación"><header class="cab"><div class="quien"><button type="button" class="texto volver flecha" data-volver aria-label="Volver a los chats">←</button><h2>${escapar(nombreDe(c))}</h2><span class="sub">${telBonito(c.telefono)} · ${estado}${ped ? ` <a href="#pedidos" data-irpedido="${ped.id}">${etiqueta(ped)}, ${pesos(ped.total)}</a>` : ''}</span></div>
    <div>${EMP ? '' : `<button type="button" class="texto" data-ignorar="${escapar(c.telefono)}" data-nombre="${escapar(c.nombre)}">No contestarle nunca</button> `}${c.solo_bot ? `<button type="button" class="claro" data-revisado="${c.id}">Ya lo revisé</button> ` : ''}${c.alerta && !h ? `<button type="button" class="texto" data-atendido="${c.id}">Ya está resuelto</button> ` : ''}<button type="button" class="claro" data-${h ? 'devolver' : 'tomar'}="${c.id}">${h ? 'Devolver al bot' : 'Pausar el bot'}</button></div></header>
    <div class="msgs" id="msgs">${ms || '<p class="sub">Sin mensajes.</p>'}</div><div class="escribe">${pie}</div></section>`;
}

const fotoDe = (p, chica) => p.foto ? `<button type="button" class="foto ${chica ? 'chica' : ''}" data-foto="${escapar(p.foto)}" aria-label="Ver el comprobante en grande"><span>Ver foto</span></button>` : `<div class="foto ${chica ? 'chica' : ''}" style="display:grid;place-items:center;text-align:center">Sin foto</div>`;
function avisoPago(p) {
  if (!p.cotizaciones) return ['Pagó sin tener un pedido abierto', 'ocre'];
  const ped = E.pedidos.find((x) => x.id === p.cotizacion_id);
  const suma = (ped?.pagos || []).filter((x) => x.estado !== 'rechazado').reduce((s, x) => s + Number(x.monto), 0);
  const falta = Number(p.cotizaciones.total) - suma;
  return !ped ? ['', ''] : falta > 0 ? ['Es un abono: faltan ' + pesos(falta), 'ocre'] : falta < 0 ? ['Sobran ' + pesos(-falta), 'ocre'] : ['Cubre todo el pedido', 'verde'];
}
// Lo que dijo PagoVox de este comprobante.
function dichoPagoVox(p) {
  const b = p.banco_dice, det = b ? [b.banco, b.hora ? cuando(b.hora) : '', b.nombre].filter(Boolean).map(escapar).join(', ') : '';
  const t = { buscando: ['sub', 'PagoVox lo está buscando'], llego: ['sello', 'Pago verificado con PagoVox'], no_aparece: ['fuerte ocre', 'No ha aparecido en PagoVox'], usado: ['fuerte rojo', 'PagoVox: ese pago ya se había usado'], dudoso: ['fuerte ocre', 'PagoVox encontró un pago parecido. Revisa que sea este'] }[p.verificacion];
  return !t || (p.verificacion === 'llego' && p.estado !== 'confirmado') ? '' : `<div class="${t[0]}">${t[1]}</div>${det ? `<div class="sub">En el banco: ${det}</div>` : ''}`;
}
const puedePagos = () => !EMP || EMP.pagos;
function verPagos() {
  const quien = (p) => escapar(nombreDe(p.conversaciones?.clientes)) + (p.cotizaciones ? ', pedido ' + p.cotizaciones.numero : '');
  const cl = (p) => p.conversaciones?.clientes || {};
  const base = E.pagos.filter((p) => enFecha(p.creado_en, E.fecha.pagos) && coincide(E.q.pagos, [cl(p).nombre, p.referencia, p.banco, Math.round(p.monto), p.cotizaciones?.numero], cl(p).telefono));
  const de = (e) => base.filter((p) => p.estado === e), suma = (l) => pesos(l.reduce((s, p) => s + Number(p.monto), 0));
  const f = E.f.pagos, filtrado = f || E.fecha.pagos || E.q.pagos.trim();
  const pend = !f || f === 'por_revisar' ? de('por_revisar') : [], rev = f === 'por_revisar' ? [] : f ? de(f) : base.filter((p) => p.estado !== 'por_revisar');
  const datos = (p) => [p.banco, p.fecha_comprobante, p.referencia ? 'Ref. ' + p.referencia : ''].filter(Boolean).map(escapar).join(', ');
  const lista = pend.map((p) => { const [t, col] = avisoPago(p); return `<article class="pago">${fotoDe(p)}<div class="datos"><div class="valor">${pesos(p.monto)}</div><div style="font-weight:600">${quien(p)}</div><div class="sub">${datos(p) || 'Sin datos del banco'}</div><div class="sub">Llegó al chat ${cuando(p.creado_en)}</div><div class="fuerte ${col}">${t}</div>${dichoPagoVox(p)}</div>
    ${puedePagos() ? `<div class="acc"><button type="button" class="si" data-pago="${p.id}" data-a="confirmado">Sí llegó</button><button type="button" class="no" data-pago="${p.id}" data-a="rechazado">No llegó</button><button type="button" class="texto" data-mover="${p.id}">Es de otro pedido</button></div>` : '<div class="acc"><span class="sub">Lo confirma el dueño</span></div>'}</article>`; }).join('');
  const hechos = rev.map((p) => `<article class="pago">${fotoDe(p, true)}<div class="datos"><div style="font-size:18px;font-weight:800">${pesos(p.monto)}</div><div>${quien(p)}</div><div class="fuerte ${p.estado === 'confirmado' ? 'verde' : 'rojo'}">${p.estado === 'confirmado' ? 'Sí llegó' : 'No llegó'}${p.revisado_en ? ', ' + cuando(p.revisado_en) : ''}</div>${dichoPagoVox(p)}</div>${puedePagos() ? `<button type="button" class="texto" data-pago="${p.id}" data-a="por_revisar">Deshacer</button>` : ''}</article>`).join('');
  return `<div class="hoja pila"><header><h1>¿Llegó la plata?</h1><p class="sub" style="margin-top:6px">${puedePagos() ? 'Revisa tu banco y marca cada comprobante. El cliente no recibe ningún mensaje al marcarlo.' : 'Aquí ves si el dueño ya confirmó cada pago. No entregues hasta que diga «Sí llegó».'}</p></header>
    ${E.pagos.length ? `<section class="pila" style="gap:12px" aria-label="Filtros">${barra('pagos', 'Cliente, valor o referencia')}${fichas('pagos', f, [['', 'Todos', base.length], ['por_revisar', 'Por revisar', de('por_revisar').length], ['confirmado', 'Sí llegó', de('confirmado').length], ['rechazado', 'No llegó', de('rechazado').length]], 'Estado del pago')}<p class="sumas"><span>Sí llegó <b class="verde">${suma(de('confirmado'))}</b></span><span>Por revisar <b class="ocre">${suma(de('por_revisar'))}</b></span></p>${tope(E.pagos)}</section>` : ''}
    ${f && f !== 'por_revisar' ? '' : `<section class="tarjeta" aria-label="Por revisar">${lista || (filtrado ? '<p class="vacio">No hay pagos por revisar con esos filtros.</p>' : '<p class="vacio"><b>No hay pagos por revisar</b>Cuando un cliente mande un comprobante, aparece aquí.</p>')}</section>`}
    ${f && f !== 'por_revisar' && !rev.length ? '<section class="tarjeta"><p class="vacio">No hay pagos con esos filtros.</p></section>' : ''}
    ${rev.length ? `<section class="pila" style="gap:12px"><h2>Ya revisados</h2><div class="tarjeta">${hechos}</div></section>` : ''}</div>`;
}

// «Alistado» solo sale cuando el negocio usa los avisos del pedido.
const pasosPedido = () => [['cobrado_en', 'Cobrado'], ...(prendida('avisos') ? [['alistado_en', 'Alistado']] : []), ['enviado_en', 'Enviado'], ['entregado_en', 'Entregado']];
function verPedidos() {
  const cl = (p) => p.conversaciones?.clientes || {};
  const base = E.pedidos.filter((p) => enFecha(p.creado_en, E.fecha.pedidos) && coincide(E.q.pedidos, [cl(p).nombre, p.numero, Math.round(p.total), ...(p.items || []).map((x) => x.nombre)], cl(p).telefono));
  const f = E.f.pedidos, filtrado = f || E.fecha.pedidos || E.q.pedidos.trim();
  const cuantos = GRUPOS.map((_, i) => base.filter((p) => grupoDe(p) === i).length);
  const filas = GRUPOS.map(([t, col], i) => { const ps = f && f !== String(i) ? [] : base.filter((p) => grupoDe(p) === i).slice(0, i === 4 && !filtrado ? 30 : TOPE); return ps.length ? `<h2 class="g ${col}">${t}</h2>` + ps.map((p) => `<button type="button" class="fila" data-pedido="${p.id}" aria-pressed="${p.id === E.pedido}"><span class="cuerpo"><span class="linea1"><span class="corta">${escapar(nombreDe(p.conversaciones?.clientes))}</span><span>${pesos(p.total)}</span></span><span class="sub">${etiqueta(p)}, ${cuando(p.creado_en)}</span></span></button>`).join('') : ''; }).join('');
  return `<section class="lista" aria-label="Lista de pedidos"><h1>Pedidos</h1>${E.pedidos.length ? `<div class="busca">${barra('pedidos', 'Cliente, número o producto')}${fichas('pedidos', f, [['', 'Todos', base.length], ...GRUPOS.map(([t], i) => [String(i), t, cuantos[i]])], 'Estado del pedido')}${tope(E.pedidos)}</div>` : ''}${filas || (filtrado ? '<p class="vacio">Ningún pedido coincide con esos filtros.</p>' : '<p class="vacio"><b>Todavía no hay pedidos</b>Cuando el bot haga una cotización, aparece aquí.</p>')}</section>${verPedido()}`;
}
function verPedido() {
  const p = E.pedidos.find((x) => x.id === E.pedido);
  if (!p) return '<section class="det"><p class="vacio"><b>Elige un pedido</b>Aquí verás los productos y los pagos.</p></section>';
  const cl = p.conversaciones?.clientes, campos = pasosPedido();
  const nivel = campos.reduce((n, [k], i) => p[k] ? i + 1 : n, 0);
  const pasos = campos.map(([, t], i) => `<button type="button" class="${nivel > i ? 'hecho' : nivel === i ? 'sigue' : ''}" aria-pressed="${nivel > i}" data-paso="${i}" ${i > nivel || (!i && !puedePagos()) ? 'disabled' : ''}>${t}<small>${nivel > i ? (p[campos[i][0]] ? cuando(p[campos[i][0]]) : 'Listo') : nivel === i ? (!i && !puedePagos() ? 'Lo marca el dueño' : 'Pulsa para marcar') : 'Pendiente'}</small></button>`).join('');
  const buenos = p.pagos.filter((x) => x.estado !== 'rechazado'), falta = Number(p.total) - buenos.reduce((s, x) => s + Number(x.monto), 0);
  const e = { por_revisar: ['Por revisar', 'ocre'], confirmado: ['Sí llegó', 'verde'], rechazado: ['No llegó', 'rojo'] };
  return `<section class="det" style="overflow-y:auto" aria-label="Detalle del pedido"><div class="hoja pila"><button type="button" class="texto volver" data-volver style="align-self:flex-start">← Volver a los pedidos</button>
    <header style="display:flex;flex-wrap:wrap;gap:8px 20px;justify-content:space-between;align-items:center"><div><h1>${escapar(nombreDe(cl))}</h1><p class="sub">${etiqueta(p)}, ${cuando(p.creado_en)} · ${telBonito(cl?.telefono)}</p></div><a href="#chats" data-irchat="${p.conversacion_id}">Abrir el chat</a></header>
    <div class="pasos" role="group" aria-label="Estado del pedido">${pasos}</div>
    <div class="partes"><div class="tarjeta"><table><thead><tr><th scope="col">Cant.</th><th scope="col">Producto</th><th scope="col" class="der">Valor</th></tr></thead><tbody>${(p.items || []).map((i) => `<tr><td><b>${escapar(i.cantidad)}</b></td><th scope="row">${escapar(i.nombre)}</th><td class="der">${pesos(i.precio * i.cantidad)}</td></tr>`).join('')}</tbody><tfoot><tr><td></td><th scope="row">Total</th><td class="der">${pesos(p.total)}</td></tr></tfoot></table></div>
    <div><h3>Pagos de este pedido</h3>${p.pagos.map((x) => `<div class="tarjeta recibo">${fotoDe(x, true)}<div><div style="font-size:18px;font-weight:800">${pesos(x.monto)}</div><div class="sub">${escapar(x.banco || 'Sin banco')}</div><div class="fuerte ${e[x.estado][1]}">${e[x.estado][0]}</div>${dichoPagoVox(x)}</div></div>`).join('') || '<p class="sub" style="margin-top:8px">No hay comprobantes guardados.</p>'}
    ${p.pagos.length ? `<p style="margin-top:12px;font-weight:700">${falta > 0 ? 'Faltan ' + pesos(falta) : falta < 0 ? 'Sobran ' + pesos(-falta) : 'Los comprobantes cubren el total'}</p>` : ''}</div></div></div></section>`;
}

// Al abrirse el teclado la pantalla se encoge: si estaba en el último mensaje, se queda ahí.
let alFondoChat = true;
document.addEventListener('scroll', (e) => { const m = e.target; if (m.id === 'msgs' && innerHeight === altoVisto) alFondoChat = m.scrollHeight - m.scrollTop - m.clientHeight < 60; }, true);
let altoVisto = innerHeight;
addEventListener('resize', () => { altoVisto = innerHeight; const m = $('#msgs'); if (m && alFondoChat) m.scrollTop = m.scrollHeight; if ($('#texto')) bajarTexto(); });

// La casilla muestra 3 renglones completos: si se escribe al final, siempre se ve el último.
function bajarTexto() { const t = $('#texto'); t.scrollTop = t.selectionEnd === t.value.length ? t.scrollHeight : Math.round(t.scrollTop / 22) * 22; }
let ultimo = '';
// En el celular, abrir un chat o un pedido cuenta como un paso: el botón atrás devuelve a la lista sin salirse del panel.
const angosta = matchMedia('(max-width:800px)');
const enDetalle = () => !!history.state?.detalle;
function anotarPaso(dentro) {
  if (dentro && angosta.matches && !enDetalle()) history.pushState({ detalle: true }, '');
  else if (!dentro && enDetalle()) history.replaceState(null, '');
}
const cerrarDetalle = () => { E.sec === 'chats' ? E.chat = null : E.pedido = null; pintar(); };
addEventListener('popstate', () => { if (!enDetalle() && (E.sec === 'chats' ? E.chat : E.sec === 'pedidos' && E.pedido)) cerrarDetalle(); });
function pintar(alFinal) {
  numeros();
  const dentro = E.sec === 'chats' ? E.chat : E.sec === 'pedidos' ? E.pedido : null;
  const html = E.sec === 'timbre' ? '<div class="hoja pila"><header><h1>Timbre</h1><p class="sub" style="margin-top:6px">Suena en este aparato cuando un cliente necesita que lo atienda una persona.</p></header><div class="tarjeta" id="zonaTimbre" style="padding:18px"></div></div>' : E.sec === 'pagos' ? verPagos() : E.sec === 'plantillas' ? verPlantillas() : E.sec === 'inicio' ? verInicio() : E.sec === 'clientes' ? verClientes() : E.sec === 'probar' ? verProbar() : E.sec === 'comenzar' ? verComenzar() : E.sec === 'citas' ? verCitas() : E.sec === 'carta' ? verCarta() : E.sec === 'mesas' ? verMesas() : E.sec === 'domicilio' ? verDomicilio() : `<div class="dos ${dentro ? 'abierto' : ''}">${E.sec === 'chats' ? verChats() : verPedidos()}</div>`;
  document.body.classList.toggle('chat-abierto', E.sec === 'chats' && !!dentro);
  marcarMenu(E.sec);
  anotarPaso(!!dentro);
  if (html === ultimo) return;
  ultimo = html;
  // Se conserva lo que el dueño está escribiendo y hasta dónde había bajado.
  const act = document.activeElement, foco = act?.id, sel = [act?.selectionStart, act?.selectionEnd];
  const m0 = $('#msgs'), abajo = !m0 || m0.scrollHeight - m0.scrollTop - m0.clientHeight < 60, y = m0?.scrollTop, yl = $('.lista')?.scrollTop, yd = $('.det')?.scrollTop, yt = $('#texto')?.scrollTop, de = $('#texto')?.value;
  vista.innerHTML = html;
  const m1 = $('#msgs'); if (m1) { m1.scrollTop = alFinal || abajo ? m1.scrollHeight : y; alFondoChat = !!(alFinal || abajo); }
  if (yl && $('.lista')) $('.lista').scrollTop = yl;
  if (yd && !alFinal && $('.det')) $('.det').scrollTop = yd;
  const t1 = $('#texto'), mismo = t1 && t1.value === de;
  if (foco && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName)) { const n = $('#' + foco); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(...sel); } catch (_) { /* no aplica */ } } }
  if (mismo) { t1.scrollTop = yt; if (foco === 'texto') bajarTexto(); else if (t1.value) t1.scrollTop = t1.scrollHeight; }
  miniaturas(); pintarAudios(); if (E.sec === 'timbre') pintarAjusteTimbre();
}
const enlaces = {};
async function enlaceFoto(ruta) {
  if (enlaces[ruta] && enlaces[ruta].hasta > Date.now()) return enlaces[ruta].url;
  const { data } = await cliente.storage.from('fotos').createSignedUrl(ruta, 3600);
  if (!data?.signedUrl) return null;
  enlaces[ruta] = { url: data.signedUrl, hasta: Date.now() + 3e6 };
  return data.signedUrl;
}
function miniaturas() {
  document.querySelectorAll('button.foto').forEach(async (b) => {
    const u = await enlaceFoto(b.dataset.foto);
    if (!u) { if (b.classList.contains('en-chat')) b.textContent = 'La foto no está guardada'; return; }
    const i = new Image(); i.alt = ''; i.onload = () => { const m = $('#msgs'); b.replaceChildren(i); if (m && alFondoChat && m.contains(b)) m.scrollTop = m.scrollHeight; }; i.src = u;
  });
}

async function hacer(boton, tarea, bien) {
  if (E.ocupado) return;
  E.ocupado = true; if (boton) boton.disabled = true;
  try { await tarea(); if (bien) avisar(bien); }
  catch (e) { console.error(e); avisar(e.amable || 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.', true); }
  try { await traer(); } catch (e) { console.error(e); }
  E.ocupado = false; ultimo = ''; pintar();
}
// Si la base no cambió ninguna fila, no se da por hecho.
const cambio = (r) => { if (!fallo(r).length) throw new Error('sin cambios'); };
const chatPoner = (id, d) => cliente.from('conversaciones').update(d).eq('id', id).select('id');
const atender = async (id) => fallo(await cliente.from('alertas').update({ atendida: true }).eq('conversacion_id', id).eq('atendida', false).select('id'));

async function abrirChat(id) { E.chat = id; E.msgs = []; pintar(); try { await traerMensajes(); pintar(true); } catch (e) { console.error(e); avisar('No se pudo abrir el chat.', true); } }
const SECCIONES = ['inicio', 'chats', 'pagos', 'pedidos', 'clientes', 'plantillas', 'probar', 'comenzar', 'citas', 'carta', 'mesas', 'domicilio'];
const DEL_EMPLEADO = ['chats', 'pagos', 'pedidos', 'clientes', 'timbre', 'mesas', 'domicilio'];
const seccionDe = (s) => { const l = EMP ? [...DEL_EMPLEADO, ...(EMP.plantillas ? ['plantillas'] : [])] : SECCIONES; return l.includes(s) ? s : l[0]; };
function irA(sec) { if (sec.startsWith('chat-')) { E.sec = 'chats'; history.replaceState(null, '', '#chats'); return abrirChat(sec.slice(5)); } if (E.sec === 'chats' && sec !== 'chats') E.chat = null; // al volver a Chats sale la lista
  E.sec = seccionDe(sec); entrar(); pintar(true); }
function entrar() { if (E.sec === 'inicio') cargarPasos(); if (E.sec === 'clientes') cargarClientes(); if (E.sec === 'probar') cargarProbar(); if (E.sec === 'citas') refrescarCitas(); if (E.sec === 'carta') cargarCarta().then(() => pintar()); if (E.sec === 'mesas' || E.sec === 'domicilio') cargarMesas().then(() => pintar()).catch((e) => avisar('No se pudieron cargar: ' + (e.message || e), true)); }
// Un negocio nuevo empieza por contarnos qué vende.
const esNuevo = () => !E.agente.prompt?.trim();
window.addEventListener('hashchange', () => { irA(location.hash.slice(1)); refrescar(); });
// Trae lo último cada 8 segundos y también al pasar de una pantalla a otra o al volver al panel.
let trayendo = false, otraVez = false;
async function refrescar() {
  if (trayendo) { otraVez = true; return; }
  if (!E.agente || document.hidden || E.ocupado || ventana.open || ['probar', 'comenzar'].includes(E.sec)) return;
  trayendo = true;
  try { await traer(); if (!E.ocupado && !ventana.open) pintar(); } catch (e) { console.error(e); }
  trayendo = false;
  if (otraVez) { otraVez = false; pronto(); }
}
// La base avisa apenas algo cambia: el chat abierto se pone al día de una vez y lo demás, máximo cada 2 segundos.
let espera = 0, ultimaVez = 0;
function pronto() {
  if (espera) return;
  espera = setTimeout(() => { espera = 0; ultimaVez = Date.now(); refrescar(); }, Math.max(250, ultimaVez + 2000 - Date.now()));
}
async function escuchar() {
  try {
    await cliente.realtime.setAuth();
    cliente.channel('negocio:' + E.agente.id, { config: { private: true } }).on('broadcast', { event: 'cambio' }, ({ payload: p }) => {
      if (p.que === 'alerta' && typeof revisarTimbre === 'function') revisarTimbre();
      if (document.hidden) return; // al volver se pone al día
      if (p.chat === E.chat && ['mensaje', 'entrega'].includes(p.que)) mirarEntrega(p.chat);
      if (p.que !== 'entrega') pronto();
    }).subscribe((estado, e) => { E.enVivo = estado === 'SUBSCRIBED'; if (e) console.error(e); if (E.enVivo) pronto(); });
  } catch (e) { console.error(e); } // sin esto sigue la consulta de cada 8 segundos
}
document.addEventListener('visibilitychange', refrescar);
// Lo que quedó escrito sin enviar no se pierde si la página cambia o se recarga.
try { Object.assign(E.borrador, JSON.parse(sessionStorage.getItem('borradores'))); } catch (_) { /* nada guardado */ }
addEventListener('pagehide', () => { try { sessionStorage.setItem('borradores', JSON.stringify(E.borrador)); } catch (_) { /* no aplica */ } });

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button,a'); if (!b) return;
  const d = b.dataset;
  if (d.sec && d.sec === E.sec) { E.chat = E.pedido = null; pintar(); }
  else if (d.filtro) { E.f[d.filtro] = d.valor; pintar(); document.querySelector(`[data-filtro=${d.filtro}][data-valor="${d.valor}"]`)?.focus({ preventScroll: true }); }
  else if (d.chat) abrirChat(d.chat);
  else if (d.irchat) abrirChat(d.irchat);
  else if (d.pedido || d.irpedido) { E.pedido = d.pedido || d.irpedido; if (d.pedido) pintar(true); }
  else if ('volver' in d) enDetalle() ? history.back() : cerrarDetalle();
  else if (d.tomar) hacer(b, async () => { cambio(await chatPoner(d.tomar, { estado: 'humano', pausa_hasta: null })); await atender(d.tomar); }, 'El bot no contesta este chat hasta que se lo devuelvas.');
  else if (d.revisado) hacer(b, async () => cambio(await chatPoner(d.revisado, { revisado_en: new Date().toISOString() })), 'Listo. Vuelve a salir si el cliente escribe y el bot le contesta.');
  else if (d.devolver) hacer(b, async () => { cambio(await chatPoner(d.devolver, { estado: 'bot', pausa_hasta: null })); await atender(d.devolver); }, 'El bot vuelve a responder este chat.');
  else if (d.atendido) hacer(b, () => atender(d.atendido), 'Listo.');
  else if (d.pago) hacer(b, async () => cambio(await cliente.from('pagos').update({ estado: d.a, revisado_en: d.a === 'por_revisar' ? null : new Date().toISOString() }).eq('id', d.pago).select('id')), { confirmado: 'Pago confirmado.', rechazado: 'Marcado como no recibido.', por_revisar: 'Volvió a pagos por revisar.' }[d.a]);
  else if (d.mover) elegirPedido(d.mover);
  else if (d.destino !== undefined) { ventana.close(); hacer(null, async () => cambio(await cliente.from('pagos').update({ cotizacion_id: d.destino || null }).eq('id', d.de).select('id')), 'Pago movido.'); }
  else if ('cerrar' in d) ventana.close();
  else if (d.paso) {
    const p = E.pedidos.find((x) => x.id === E.pedido), i = Number(d.paso), c = pasosPedido().map((x) => x[0]), quitar = !!p[c[i]] || c.slice(i + 1).some((k) => p[k]);
    // Quitar un paso también quita los que siguen.
    hacer(b, async () => {
      cambio(await cliente.from('cotizaciones').update(quitar ? Object.fromEntries(c.slice(i).map((k) => [k, null])) : { [c[i]]: new Date().toISOString() }).eq('id', p.id).select('id'));
      const paso = c[i].replace('_en', '');
      if (!quitar && paso !== 'cobrado' && prendida('avisos')) await avisarAlCliente(paso, p.id);
    });
  }
  else if (d.foto) {
    const u = await enlaceFoto(d.foto);
    ventana.innerHTML = (u ? `<img src="${escapar(u)}" alt="Foto enviada por el cliente">` : '<p style="margin-bottom:14px">Esta foto no quedó guardada. Puedes verla en WhatsApp.</p>') + '<button type="button" class="claro" data-cerrar>Cerrar</button>';
    ventana.showModal();
  }
});
function elegirPedido(id) {
  const pago = E.pagos.find((p) => p.id === id);
  const op = E.pedidos.filter((p) => p.id !== pago.cotizacion_id && !p.entregado_en).sort((a, b) => (b.conversacion_id === pago.conversacion_id) - (a.conversacion_id === pago.conversacion_id)).slice(0, 40);
  ventana.innerHTML = `<h2>¿De qué pedido es el pago de ${pesos(pago.monto)}?</h2><div style="max-height:55vh;overflow:auto;margin:14px 0">${op.map((p) => `<button type="button" class="fila" data-de="${id}" data-destino="${p.id}"><span class="cuerpo"><span class="linea1"><span>${escapar(nombreDe(p.conversaciones?.clientes))}</span><span>${pesos(p.total)}</span></span><span class="sub">${etiqueta(p)}, ${cuando(p.creado_en)}</span></span></button>`).join('') || '<p class="sub">No hay otros pedidos abiertos.</p>'}</div>${pago.cotizacion_id ? `<button type="button" class="texto" data-de="${id}" data-destino="">Dejarlo sin pedido</button> ` : ''}<button type="button" class="claro" data-cerrar>Cancelar</button>`;
  ventana.showModal();
}
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'busca') { E.busca = ev.target.value; pintar(); }
  if (ev.target.dataset.q) { E.q[ev.target.dataset.q] = ev.target.value; pintar(); }
  if (ev.target.dataset.fecha) { E.fecha[ev.target.dataset.fecha] = ev.target.value; pintar(); }
  if (ev.target.id === 'texto') { E.borrador[E.chat] = ev.target.value; bajarTexto(); }
});
document.addEventListener('submit', (ev) => {
  if (ev.target.id !== 'envio') return;
  ev.preventDefault();
  const id = E.chat, texto = (E.borrador[id] || '').trim();
  if (!texto) return;
  E.borrador[id] = ''; $('#texto').value = '';
  enviarAlChat(id, [{ texto }]);
  $('#texto')?.focus({ preventScroll: true }); // en el celular el teclado se queda abierto
});

(async () => {
  if (document.readyState === 'loading') await new Promise((ok) => document.addEventListener('DOMContentLoaded', ok)); // espera a los demás archivos
  const directo = /^#chat-(.+)/.exec(location.hash)?.[1]; if (directo) history.replaceState(null, '', '#chats');
  E.sec = location.hash.slice(1);
  const pedida = E.sec; E.sec = seccionDe(E.sec);
  pintarMenu(E.sec);
  try {
    const s = await abrirSesion(); if (!s) return;
    E.agente = s.agente; E.sec = seccionDe(pedida); alCambiarBot = (a) => { E.agente = a; pintar(); }; alIgnorar = async (tel) => { if (E.chats.find((x) => x.id === E.chat)?.telefono === tel) E.chat = null; try { await traer(); } catch (e) { console.error(e); } if (N.clientes) await cargarClientes(); pintar(); }; await traer(); if (esNuevo()) { E.sec = 'comenzar'; history.replaceState(null, '', '#comenzar'); } entrar(); pintar(); if (directo && E.sec === 'chats') abrirChat(directo);
  } catch (e) { console.error(e); vista.innerHTML = `<p class="vacio"><b>No se pudo cargar tu panel</b>${escapar(cliente ? 'Revisa tu internet y recarga la página.' : e.message)}</p>`; return; }
  setInterval(refrescar, 8000); escuchar();
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  recibirCompartido().catch((e) => console.error(e));
})();
