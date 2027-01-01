// Inicio (resumen y primeros pasos) y Clientes.
const N = { pasos: null, clientes: null, q: '', orden: 'reciente', cargando: false };

async function cargarPasos() {
  if (N.cargando) return;
  N.cargando = true;
  try {
    const una = (t) => cliente.from(t).select('id').eq('agente_id', E.agente.id).limit(1);
    const [c, p, m, a, ej, ig] = await Promise.all([cliente.from('conexiones_whatsapp').select('estado').eq('agente_id', E.agente.id).limit(1), una('productos'), cliente.from('memorias').select('contenido').eq('agente_id', E.agente.id).limit(1000), cliente.from('agentes').select('*').eq('id', E.agente.id).limit(1), una('productos').eq('categoria_oficial', EJEMPLO), cliente.from('ignorados').select('telefono').eq('agente_id', E.agente.id).limit(1)]);
    const ag = fallo(a)[0]; if (ag) E.agente = ag;
    if (!U) await cargarUso();
    const conectado = fallo(c)[0]?.estado === 'activa', pr = U?.cuenta?.preparacion; // solo viene mientras no ha empezado su prueba
    const temas = fallo(m), faltan = temas.filter((x) => faltantes(x.contenido)).length, ejemplos = fallo(ej).length > 0;
    let probo = E.agente.phone_number_id; try { probo ||= localStorage['probo_' + E.agente.id]; } catch (_) { /* sin guardado local */ }
    if (pr) probo = pr.probo;
    N.pasos = [
      ['Prepara tu asistente', 'Escoge tu tipo de negocio y queda casi listo.', '#comenzar', !esNuevo()],
      ['Pon tus productos y precios', ejemplos ? 'Hoy tienes productos de ejemplo. Cámbialos por los tuyos.' : 'El bot cotiza con esta lista.', 'configuracion.html#productos', fallo(p).length > 0 && !ejemplos],
      ['Completa los datos de tu negocio', faltan ? `Te ${faltan === 1 ? 'falta 1 tema' : `faltan ${faltan} temas`}: envíos, pagos, dirección.` : 'Envíos, pagos, dirección.', 'configuracion.html#memorias', temas.length > 0 && !faltan],
      ['Guarda tu horario', 'Para que el bot sepa cuándo están abiertos.', 'configuracion.html#horario', !pr || pr.horario],
      ['Prueba el bot', 'Escríbele como si fueras un cliente.', '#probar', !!probo],
      ['Conecta tu WhatsApp', E.agente.phone_number_id && !conectado ? 'Hoy usas el número de prueba de Meta.' : 'Sigues usándolo en tu celular como siempre.', 'configuracion.html#conexion', conectado],
      ['Escoge a quiénes no les contesta', 'Tu familia, tus empleados y tus proveedores.', 'configuracion.html#ignorados', !!fallo(ig).length],
      ['Ponlo a atender a todos', pr ? 'Aquí empiezan tus 8 días de prueba.' : 'Primero lo pruebas con uno o dos celulares.', 'configuracion.html#conexion', conectado && E.agente.modo_bot === 'todos'],
    ];
  } catch (e) { console.error(e); }
  N.cargando = false;
  if (E.sec === 'inicio' && !ventana.open) pintar();
}
function verInicio() {
  const hoy = (f) => f && dia(f) === dia(Date.now());
  const urgen = E.chats.filter(urge), rev = E.pagos.filter((p) => p.estado === 'por_revisar'), listos = E.pedidos.filter((p) => grupoDe(p) === 0);
  const llego = E.pagos.filter((p) => p.estado === 'confirmado' && hoy(p.revisado_en || p.creado_en)).reduce((s, p) => s + Number(p.monto), 0);
  const caja = (n, t, d, h, col) => `<a class="tarjeta dato ${n && n !== '$0' ? col : ''}" href="${h}"><b>${n}</b><span>${t}</span><small>${d}</small></a>`;
  const faltan = (N.pasos || []).filter((p) => !p[3]).length, sigue = (N.pasos || []).findIndex((p) => !p[3]);
  return `<div class="hoja pila"><header><h1>Hoy en ${escapar(E.agente.negocio)}</h1><p class="sub" style="margin-top:6px">${escapar(new Date().toLocaleDateString('es-CO', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' }))}</p></header>
    ${tarjetaCuenta()}${tarjetaBot(E.agente)}${tarjetaTimbre(E.agente)}${tarjetaUso()}${tarjetaResumen(E.resumen)}
    <div class="datos-dia">${caja(urgen.length, urgen.length === 1 ? 'chat te necesita' : 'chats te necesitan', 'Piden ayuda o esperan respuesta', '#chats', 'rojo')}${caja(rev.length, rev.length === 1 ? 'pago por revisar' : 'pagos por revisar', 'Mira si llegó la plata', '#pagos', 'ocre')}${caja(listos.length, listos.length === 1 ? 'pedido por enviar' : 'pedidos por enviar', 'Ya están cobrados', '#pedidos', 'verde')}${caja(pesos(llego), 'llegó hoy', 'Pagos que confirmaste', '#pagos', '')}</div>
    ${N.pasos && faltan ? `<section class="tarjeta pasos-inicio"><header><h2>Primeros pasos</h2><p class="sub">${faltan === 1 ? 'Te falta uno.' : `Te faltan ${faltan}.`}</p></header><ol>${N.pasos.map(([t, d, h, ok], i) => `<li class="${ok ? 'listo' : i === sigue ? 'sigue' : ''}"><a href="${h}"><span><b>${t}</b><small>${d}</small></span><em>${ok ? 'Listo' : 'Hacerlo'}</em></a></li>`).join('')}</ol></section>` : ''}
    ${urgen.length ? `<section class="pila" style="gap:12px"><h2>Te necesitan a ti</h2><div class="tarjeta">${urgen.slice(0, 5).map((c) => `<a class="fila-cliente" href="#chats" data-irchat="${c.id}"><span class="ini" aria-hidden="true">${escapar(iniciales(c))}</span><span class="cuerpo"><b>${escapar(nombreDe(c))}</b><span class="sub corta">${escapar(c.alerta || c.texto)}</span></span><time class="sub">${cuando(c.enviado_en || c.ultima_actividad, true)}</time></a>`).join('')}</div></section>` : ''}</div>`;
}

async function cargarClientes() {
  try {
    const filas = [];
    for (;;) { // la base entrega máximo 1.000 por consulta
      const x = fallo(await cliente.from('clientes').select('id,nombre,telefono,creado_en,sin_ofertas_en,acepta_ofertas_en').eq('agente_id', E.agente.id).order('creado_en', { ascending: false }).order('id').range(filas.length, filas.length + 999));
      filas.push(...x); if (x.length < 1000) break;
    }
    N.ignorados = new Set(fallo(await cliente.from('ignorados').select('telefono').eq('agente_id', E.agente.id).limit(1000)).map((x) => x.telefono));
    N.clientes = filas; N.error = '';
  } catch (e) { console.error(e); N.error = 'No se pudieron cargar los clientes. Revisa tu internet y recarga la página.'; }
  if (E.sec === 'clientes' && !ventana.open) pintar();
}
function verClientes() {
  const compras = new Map(), chat = new Map(E.chats.map((c) => [c.telefono, c]));
  for (const p of E.pedidos) if (p.cobrado_en || p.estado === 'pagada') { const t = p.conversaciones?.clientes?.telefono, x = compras.get(t) || [0, 0]; compras.set(t, [x[0] + 1, x[1] + Number(p.total)]); }
  const todos = (N.clientes || []).map((c) => ({ ...c, chat: chat.get(c.telefono), n: compras.get(c.telefono)?.[0] || 0, v: compras.get(c.telefono)?.[1] || 0 }));
  const l = todos.filter((c) => coincide(N.q, [c.nombre], c.telefono));
  l.sort((a, b) => N.orden === 'compra' ? b.v - a.v : N.orden === 'nombre' ? nombreDe(a).localeCompare(nombreDe(b), 'es') : new Date(b.chat?.enviado_en || b.creado_en) - new Date(a.chat?.enviado_en || a.creado_en));
  return `<div class="hoja pila"><header class="cabeza"><div><h1>Clientes</h1><p class="sub" style="margin-top:6px">Se guardan solos cuando escriben. ${EMP ? '' : 'También puedes agregarlos tú.'}</p></div><div class="botones">${puedePl() ? '<button type="button" class="claro" data-plvarios="">Enviar plantilla a varios</button>' : ''}${EMP ? '' : '<button type="button" data-clnuevo>Agregar cliente</button>'}</div></header>
    ${N.error ? `<p class="error">${N.error}</p>` : ''}
    ${todos.length ? `<div class="filtros"><div class="ancho"><label for="qClientes">Buscar</label><input id="qClientes" type="search" placeholder="Nombre o celular" value="${escapar(N.q)}"></div><div><label for="ordenClientes">Orden</label><select id="ordenClientes">${[['reciente', 'Más recientes'], ['compra', 'Los que más compran'], ['nombre', 'Por nombre']].map(([v, t]) => `<option value="${v}"${v === N.orden ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div><p class="sub">${l.length.toLocaleString('es-CO')} ${l.length === 1 ? 'cliente' : 'clientes'}</p>` : ''}
    <section class="tarjeta">${l.slice(0, 200).map((c) => `<article class="fila-cliente"><span class="ini" aria-hidden="true">${escapar(iniciales(c))}</span><div class="cuerpo"><b>${escapar(c.nombre || 'Sin nombre')}</b><div class="sub">${telBonito(c.telefono)}${c.n ? `, ${c.n} ${c.n === 1 ? 'compra' : 'compras'} por ${pesos(c.v)}` : ''}${N.ignorados?.has(c.telefono) ? '. <b>El bot no le contesta</b>' : ''}${c.sin_ofertas_en ? '. <b>No quiere ofertas</b>' : c.acepta_ofertas_en ? '. <b>Aceptó ofertas</b>' : ''}</div></div><div class="acciones">${c.chat ? `<a href="#chats" data-irchat="${c.chat.id}">Chat</a>` : ''}${c.sin_ofertas_en && !EMP ? `<button type="button" class="texto" data-clofertas="${c.id}">Volver a enviarle ofertas</button> ` : ''}${!puedePl() ? '' : `<button type="button" class="texto" data-clplantilla="${c.id}">Enviar plantilla</button>${N.ignorados?.has(c.telefono) ? `<button type="button" class="texto" data-clatender="${escapar(c.telefono)}">Volver a contestarle</button>` : `<button type="button" class="texto" data-ignorar="${escapar(c.telefono)}" data-nombre="${escapar(c.nombre)}">No contestarle</button>`}`}<button type="button" class="texto" data-cleditar="${c.id}" aria-label="Editar ${escapar(nombreDe(c))}">Editar</button></div></article>`).join('') || `<p class="vacio">${!N.clientes ? 'Cargando clientes…' : todos.length ? 'Ningún cliente coincide.' : '<b>Todavía no hay clientes</b>Cuando alguien escriba, aparece aquí.'}</p>`}</section>${l.length > 200 ? '<p class="sub">Se muestran 200. Usa el buscador para encontrar los demás.</p>' : ''}</div>`;
}
function abrirCliente(c) {
  abrirPl(`<form id="formCliente" data-id="${c?.id || ''}"><h2>${c ? 'Editar cliente' : 'Agregar cliente'}</h2><label for="clNombre">Nombre</label><input id="clNombre" maxlength="80" autocomplete="off" value="${escapar(c?.nombre)}">
    ${c ? `<p class="sub" style="margin-top:10px">Celular: ${telBonito(c.telefono)}</p>` : '<label for="clTel">Celular</label><input id="clTel" type="tel" autocomplete="off" placeholder="300 123 4567">'}<p id="errorPl" class="mensaje error" role="alert"></p><div class="botones"><button type="submit">Guardar</button><button type="button" class="claro" data-cerrar>Cancelar</button></div></form>`);
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, de = (id) => N.clientes.find((c) => c.id === id);
  if ('clnuevo' in d) abrirCliente(null);
  else if (d.cleditar) abrirCliente(de(d.cleditar));
  else if (d.clatender) { b.disabled = true; quitarIgnorado(d.clatender).then(async (r) => { if (r.error) { console.error(r.error); b.disabled = false; return avisar('No se pudo guardar. Inténtalo otra vez.', true); } avisar('El bot vuelve a contestarle.'); await alIgnorar(''); }); }
  else if (d.clofertas) { b.disabled = true; cliente.from('clientes').update({ sin_ofertas_en: null }).eq('id', d.clofertas).select('id').then(async (r) => { if (r.error || !r.data.length) { b.disabled = false; return avisar('No se pudo guardar. Inténtalo otra vez.', true); } avisar('Vuelve a recibir ofertas.'); await cargarClientes(); }); }
  else if (d.clplantilla) { const c = de(d.clplantilla); plantillaPara(b, E.chats.find((x) => x.telefono === c.telefono)?.id, c); }
});
document.addEventListener('input', (ev) => { if (ev.target.id === 'qClientes') { N.q = ev.target.value; pintar(); } });
document.addEventListener('change', (ev) => { if (ev.target.id === 'ordenClientes') { N.orden = ev.target.value; pintar(); } });
document.addEventListener('submit', (ev) => {
  const f = ev.target; if (f.id !== 'formCliente') return;
  ev.preventDefault();
  const id = f.dataset.id, nombre = $('#clNombre').value.trim();
  if (!nombre) return errorPl('Escribe el nombre.');
  let telefono;
  if (!id) {
    telefono = $('#clTel').value.replace(/\D/g, ''); if (/^3\d{9}$/.test(telefono)) telefono = '57' + telefono;
    if (!/^\d{8,15}$/.test(telefono)) return errorPl('Revisa el celular. Ejemplo: 300 123 4567.');
    if (N.clientes?.some((c) => c.telefono === telefono)) return errorPl('Ese celular ya está en tus clientes.');
  }
  trabajarPl(f.querySelector('[type=submit]'), 'Guardando…', async () => {
    cambio(id ? await cliente.from('clientes').update({ nombre }).eq('id', id).select('id') : await cliente.from('clientes').insert({ agente_id: E.agente.id, nombre, telefono }).select('id'));
    ventana.close(); avisar('Cliente guardado.');
    await cargarClientes(); try { await traer(); pintar(); } catch (e) { console.error(e); }
  });
});
