// Mesas: las cuentas abiertas de cada mesa, sus pedidos, cobro y llamados al mesero.
// La base solo entrega lo del dueño. Cobrar y cancelar las valida la base con el dueño logueado.
const M = { cuentas: [], pedidos: [], llamados: [], mesas: 0, local: null };

async function cargarMesas() {
  const hace = new Date(Date.now() - 864e5).toISOString();
  const [c, p, l, m, a, z, d] = await Promise.all([
    cliente.from('cuentas').select('id,codigo,abierta_en,mesa_id,mesas(numero)').eq('estado', 'abierta').order('abierta_en'),
    cliente.from('cotizaciones').select('id,numero,estado,items,total,cuenta_id,creado_en').eq('canal', 'mesa').in('estado', ['abierta', 'confirmada']).gte('creado_en', hace).order('numero'),
    cliente.from('llamados_mesa').select('id,creado_en,mesas(numero)').is('atendido_en', null).order('creado_en'),
    cliente.from('mesas').select('id', { count: 'exact', head: true }).eq('activa', true),
    cliente.from('agentes').select('latitud,longitud,radio_mesa').eq('id', E.agente.id).limit(1),
    cliente.from('zonas_domicilio').select('id,nombre,tipo,precio,activa,forma,centro_latitud,centro_longitud,radio_metros').order('nombre'),
    cliente.from('cotizaciones').select('id,numero,estado,items,total,subtotal,domicilio,direccion,indicaciones,telefono,zona_id,revision_motivo,latitud,longitud,tipo_entrega,creado_en').eq('canal', 'domicilio').in('estado', ['revision', 'abierta', 'confirmada']).gte('creado_en', hace).order('numero'),
  ]);
  for (const r of [c, p, l, m, a, z, d]) if (r.error) throw r.error;
  M.local = a.data?.[0] || null;
  M.cuentas = c.data || []; M.pedidos = p.data || []; M.llamados = l.data || []; M.mesas = m.count || 0;
  M.zonas = z.data || []; M.domicilios = d.data || [];
}

// Domicilio: zonas con precio (círculo) y pedidos que el servidor dejó en revisión.
const MOTIVO_REVISION = { zona_distinta: 'El GPS está en otra zona', fuera_de_zonas: 'La ubicación está fuera de las zonas' };

function bloqueZonas() {
  if (EMP) return '';
  const filas = M.zonas.map((z) => `<div class="linea"><span><b>${escapar(z.nombre)}</b> · ${z.tipo === 'vereda' ? 'vereda' : 'barrio'}${z.forma === 'circulo' ? ` · radio ${z.radio_metros} m` : ' · polígono'}${z.activa ? '' : ' · <i>desactivada</i>'}</span>
    <span>${pesos(z.precio)} <button type="button" class="texto" data-zona-activar="${z.id}" data-activa="${z.activa}">${z.activa ? 'Desactivar' : 'Activar'}</button></span></div>`).join('');
  return `<div class="tarjeta" style="padding:14px;margin-bottom:12px">
    <h2 style="margin:0 0 6px">Zonas de domicilio</h2>
    ${filas || '<p class="sub" style="margin:0 0 10px">Todavía no hay zonas. Sin zonas los pedidos a domicilio no se pueden cobrar.</p>'}
    <div style="display:grid;gap:8px;margin-top:10px">
      <input data-zona-nombre placeholder="Nombre (ej. San José)" maxlength="60">
      <select data-zona-tipo><option value="barrio">Barrio</option><option value="vereda">Vereda</option></select>
      <input data-zona-precio type="number" min="0" step="100" placeholder="Precio del domicilio en pesos">
      <input data-zona-lat type="number" step="0.00001" placeholder="Centro: latitud">
      <input data-zona-lng type="number" step="0.00001" placeholder="Centro: longitud">
      <input data-zona-radio type="number" min="50" step="50" placeholder="Radio en metros (ej. 1500)">
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="texto" data-zona-centro>Usar mi ubicación como centro</button>
        <button type="button" class="claro" data-zona-nueva>Guardar zona</button>
      </div>
    </div>
  </div>`;
}

function bloqueRevision() {
  if (EMP) return '';
  const rev = M.domicilios.filter((d) => d.estado === 'revision');
  if (!rev.length) return '';
  const opciones = M.zonas.filter((z) => z.activa).map((z) => `<option value="${z.id}">${escapar(z.nombre)} · ${pesos(z.precio)}</option>`).join('');
  const filas = rev.map((d) => `<div class="tarjeta" style="padding:12px;margin-bottom:10px;border:2px solid #b45309">
    <b>Pedido ${d.numero}</b> · ${MOTIVO_REVISION[d.revision_motivo] || 'Revisar'}<br>
    <span class="sub">${(d.items || []).map((i) => i.cantidad + ' x ' + escapar(i.nombre)).join(', ')} · Subtotal ${pesos(d.subtotal)}</span><br>
    <span class="sub">Dirección: ${escapar(d.direccion || '')}${d.indicaciones ? ' (' + escapar(d.indicaciones) + ')' : ''}</span><br>
    <span class="sub">Teléfono: ${escapar(d.telefono || '')}${d.latitud != null ? ' · <a href="https://maps.google.com/?q=' + d.latitud + ',' + d.longitud + '" target="_blank" rel="noopener">Ver en el mapa</a>' : ''}</span>
    <div style="display:grid;gap:8px;margin-top:8px">
      <select data-revision-zona="${d.id}"><option value="">Elige la zona</option>${opciones}</select>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="claro" data-revision-aceptar="${d.id}">Aceptar con esa zona</button>
        <button type="button" class="texto" data-revision-descartar="${d.id}">Descartar</button>
      </div>
    </div></div>`).join('');
  return `<div style="margin-bottom:12px"><h2 style="margin:0 0 8px">Domicilios en revisión</h2>${filas}</div>`;
}

const ESTADO_PEDIDO = { abierta: 'Sin confirmar', confirmada: 'Confirmado' };

function tarjetaCuenta(c) {
  const pedidos = M.pedidos.filter((p) => p.cuenta_id === c.id);
  const total = pedidos.filter((p) => p.estado === 'confirmada').reduce((t, p) => t + Number(p.total), 0);
  const filas = pedidos.map((p) => `
    <div class="linea"><span><b>Pedido ${p.numero}</b> · ${ESTADO_PEDIDO[p.estado] || p.estado}<br><span class="sub">${(p.items || []).map((i) => i.cantidad + ' x ' + escapar(i.nombre)).join(', ')}</span></span>
    <span>${pesos(p.total)}${EMP ? '' : ` <button type="button" class="texto" data-cancelar="${p.id}">Cancelar</button>`}</span></div>`).join('');
  return `<article class="tarjeta" style="padding:14px;margin-bottom:12px">
    <header style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 style="margin:0">Mesa ${c.mesas?.numero ?? '?'}</h2><span class="sub">Código <b>${escapar(c.codigo)}</b></span></header>
    ${filas || '<p class="sub">Sin pedidos todavía.</p>'}
    <p style="margin:10px 0 0;display:flex;justify-content:space-between"><b>Total</b><b>${pesos(total)}</b></p>
    ${EMP ? '' : `<button type="button" class="claro" data-cobrar="${c.id}" style="margin-top:10px;width:100%">Cobrar mesa</button>`}
  </article>`;
}

// Ubicación del local: la pone el dueño desde aquí. El celular del cliente nunca se guarda.
function bloqueUbicacion() {
  if (EMP) return '';
  const tiene = M.local && M.local.latitud != null && M.local.longitud != null;
  const radio = M.local?.radio_mesa || 80;
  return `<div class="tarjeta" style="padding:14px;margin-bottom:12px">
    <h2 style="margin:0 0 6px">Ubicación del local</h2>
    <p class="sub" style="margin:0 0 10px">${tiene ? 'Guardada. Los pedidos de mesa solo se aceptan dentro de ' + radio + ' metros.' : 'Todavía no está guardada. Sin ella no se pueden recibir pedidos de mesa.'}</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <button type="button" class="claro" data-guardar-ubicacion>Usar la ubicación de este celular</button>
      <label class="sub">Radio <select data-radio-mesa>${[50, 80, 100].map((r) => `<option value="${r}"${r === radio ? ' selected' : ''}>${r} m</option>`).join('')}</select></label>
    </div>
    <p class="sub" style="margin:8px 0 0">Ponla desde el celular que está en el local, parado en la entrada.</p>
  </div>`;
}

function verMesas() {
  const llamados = M.llamados.length ? `<div class="tarjeta" style="padding:14px;margin-bottom:12px;border:2px solid #b42318">
    <h2 style="margin:0 0 6px">Llaman al mesero</h2>
    ${M.llamados.map((l) => `<div class="linea"><span>Mesa ${l.mesas?.numero ?? '?'} · ${cuando(l.creado_en)}</span><button type="button" class="claro" data-atender="${l.id}">Atendido</button></div>`).join('')}
  </div>` : '';
  const libres = Math.max(M.mesas - new Set(M.cuentas.map((c) => c.mesa_id)).size, 0);
  const cuentas = M.cuentas.map(tarjetaCuenta).join('');
  return `<div class="hoja pila"><header><h1>Mesas</h1><p class="sub" style="margin-top:6px">${M.cuentas.length} cuenta(s) abierta(s) · ${libres} mesa(s) libre(s)</p></header>
    ${bloqueUbicacion()}${llamados}${cuentas || '<p class="vacio"><b>No hay cuentas abiertas</b>Cuando un grupo escanee el QR de su mesa, aparece aquí.</p>'}
    ${bloqueRevision()}${bloqueZonas()}</div>`;
}

// Acciones de la sección. Una sola vez, al cargar el archivo.
async function guardarUbicacion(radio) {
  const pos = await new Promise((ok, no) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(ok, () => no(new Error('Acepta el permiso de ubicación del navegador.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
    : no(new Error('Este navegador no da la ubicación.')));
  if (pos.coords.accuracy > 100) throw new Error('El GPS todavía no es preciso (' + Math.round(pos.coords.accuracy) + ' m). Espera unos segundos y vuelve a intentar.');
  const r = await cliente.from('agentes').update({ latitud: pos.coords.latitude, longitud: pos.coords.longitude, radio_mesa: radio }).eq('id', E.agente.id).select('id');
  if (r.error) throw r.error;
  if (!r.data?.length) throw new Error('No se pudo guardar la ubicación.');
}

document.addEventListener('change', async (ev) => {
  if (!ev.target.matches('select[data-radio-mesa]')) return;
  try {
    const r = await cliente.from('agentes').update({ radio_mesa: Number(ev.target.value) }).eq('id', E.agente.id).select('id');
    if (r.error) throw r.error;
    avisar('Radio cambiado.');
    await cargarMesas(); pintar();
  } catch (e) { avisar('No se pudo cambiar el radio: ' + (e.message || e), true); }
});

// Zonas: círculo por ahora. Se guarda con la base (el dueño es el único que puede escribir).
async function guardarZona(zonaNueva) {
  const r = await cliente.from('zonas_domicilio').insert({ agente_id: E.agente.id, ...zonaNueva }).select('id');
  if (r.error) throw r.error;
}

document.addEventListener('click', async (ev) => {
  const z = ev.target.closest('button[data-zona-nueva],button[data-zona-centro],button[data-zona-activar],button[data-revision-aceptar],button[data-revision-descartar]');
  if (z) {
    const d = z.dataset;
    try {
      if ('zonaCentro' in d) {
        const pos = await new Promise((ok, no) => navigator.geolocation
          ? navigator.geolocation.getCurrentPosition(ok, () => no(new Error('Acepta el permiso de ubicación del navegador.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
          : no(new Error('Este navegador no da la ubicación.')));
        document.querySelector('input[data-zona-lat]').value = pos.coords.latitude.toFixed(5);
        document.querySelector('input[data-zona-lng]').value = pos.coords.longitude.toFixed(5);
        avisar('Centro puesto con tu ubicación (precisión ' + Math.round(pos.coords.accuracy) + ' m).');
        return;
      }
      if ('zonaNueva' in d) {
        const nombre = document.querySelector('input[data-zona-nombre]').value.trim();
        const precio = Number(document.querySelector('input[data-zona-precio]').value);
        const lat = Number(document.querySelector('input[data-zona-lat]').value);
        const lng = Number(document.querySelector('input[data-zona-lng]').value);
        const radio = Number(document.querySelector('input[data-zona-radio]').value);
        const tipo = document.querySelector('select[data-zona-tipo]').value;
        if (nombre.length < 2) throw new Error('Escribe el nombre de la zona.');
        if (!(precio >= 0)) throw new Error('Escribe el precio del domicilio.');
        if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && lat !== 0)) throw new Error('Escribe el centro de la zona (latitud y longitud).');
        if (!(radio >= 50)) throw new Error('El radio debe ser de al menos 50 metros.');
        await guardarZona({ nombre, tipo, precio, forma: 'circulo', centro_latitud: lat, centro_longitud: lng, radio_metros: radio, activa: true });
        avisar('Zona guardada.');
      } else if ('zonaActivar' in d) {
        const r = await cliente.from('zonas_domicilio').update({ activa: d.activa !== 'true' }).eq('id', d.zonaActivar).select('id');
        if (r.error) throw r.error;
      } else if ('revisionAceptar' in d) {
        const zona = document.querySelector(`select[data-revision-zona="${d.revisionAceptar}"]`).value;
        if (!zona) throw new Error('Elige la zona antes de aceptar.');
        const r = await cliente.rpc('resolver_revision_domicilio', { p_agente: E.agente.id, p_cotizacion: d.revisionAceptar, p_aceptar: true, p_zona: zona });
        if (r.error) throw r.error;
        avisar('Pedido aceptado con su zona.');
      } else if ('revisionDescartar' in d) {
        if (!confirm('¿Descartar este pedido? El cliente tendrá que escribirte por otro medio.')) return;
        const r = await cliente.rpc('resolver_revision_domicilio', { p_agente: E.agente.id, p_cotizacion: d.revisionDescartar, p_aceptar: false, p_zona: null });
        if (r.error) throw r.error;
        avisar('Pedido descartado.');
      }
      await cargarMesas(); pintar();
    } catch (e) { avisar('No se pudo: ' + (e.message || e), true); }
    return;
  }

  const b = ev.target.closest('button[data-cobrar],button[data-cancelar],button[data-atender],button[data-guardar-ubicacion]');
  if (!b) return;
  const d = b.dataset;
  try {
    if ('guardarUbicacion' in d) {
      const radio = Number(document.querySelector('select[data-radio-mesa]')?.value || 80);
      await guardarUbicacion(radio);
      avisar('Ubicación del local guardada.');
      await cargarMesas(); pintar();
      return;
    }
    if (d.cobrar) {
      let r = await cliente.rpc('cobrar_cuenta', { p_cuenta: d.cobrar, p_forzar: false });
      if (r.error && String(r.error.message).includes('hay_pedidos_sin_confirmar')) {
        if (!confirm('Hay pedidos sin confirmar en esta mesa. Si cobras, se descartan. ¿Seguir?')) return;
        r = await cliente.rpc('cobrar_cuenta', { p_cuenta: d.cobrar, p_forzar: true });
      }
      if (r.error) throw r.error;
      avisar('Mesa cobrada: ' + pesos(r.data.total));
    } else if (d.cancelar) {
      if (!confirm('¿Cancelar este pedido? Si ya estaba confirmado, se devuelve al inventario.')) return;
      const r = await cliente.rpc('cancelar_pedido_mesa', { p_agente: E.agente.id, p_cotizacion: d.cancelar });
      if (r.error) throw r.error;
      if (r.data !== true) { avisar('Ese pedido ya no se puede cancelar.', true); }
      else avisar('Pedido cancelado.');
    } else if (d.atender) {
      const r = await cliente.from('llamados_mesa').update({ atendido_en: new Date().toISOString() }).eq('id', d.atender).select('id');
      if (r.error) throw r.error;
    }
    await cargarMesas();
    pintar();
  } catch (e) {
    avisar('No se pudo: ' + (e.message || e), true);
  }
});
