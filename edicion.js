// Ventanas para editar productos y memorias en Mi agente.
const huella = (p) => [p.nombre, p.presentacion].map((t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')).join('|');
const soloNombre = (t) => huella({ nombre: t }).split('|')[0];
// Acepta 18600, 18.600, $18.600 y 18.600,50. Devuelve null si no se entiende.
function leerPrecio(t) {
  let x = String(t ?? '').replace(/[$\s]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(x)) x = x.replace(/\./g, '').replace(',', '.');
  else if (/^\d+([.,]\d{1,2})?$/.test(x)) x = x.replace(',', '.');
  else return null;
  const n = Number(x);
  return n > 0 && n < 1e9 ? n : null;
}
const verPrecio = (n) => Number(n).toLocaleString('es-CO', { maximumFractionDigits: 2 });
let ed = null; // lo que se está editando

const dlg = () => document.getElementById('ventana');
const errorEn = (t) => { const e = dlg().querySelector('.mensaje'); e.textContent = t; e.className = 'mensaje error'; };
const revisar = (r, esperadas) => { if (r.error) throw r.error; if (r.data.length !== esperadas) throw new Error('cambió otra cantidad de filas'); };

// Pregunta dentro de la misma ventana y devuelve la opción elegida (null = volver).
function preguntar(titulo, texto, opciones) {
  return new Promise((ok) => {
    const f = dlg().querySelector('form'), q = document.createElement('div');
    q.className = 'pregunta'; q.setAttribute('role', 'alertdialog'); q.setAttribute('aria-label', titulo);
    q.innerHTML = `<h2>${escapar(titulo)}</h2><p>${escapar(texto)}</p>${opciones.map(([v, t, c]) => `<button type="button" class="${c || ''}" data-v="${v}">${escapar(t)}</button>`).join('')}<button type="button" class="texto" data-v="">Volver</button>`;
    f.hidden = true; f.after(q); q.querySelector('button').focus();
    const fin = (v) => { dlg().removeEventListener('close', cerro); q.remove(); f.hidden = false; ok(v || null); };
    const cerro = () => fin('');
    dlg().addEventListener('close', cerro);
    q.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) fin(b.dataset.v); });
  });
}

// Con «Llevar inventario» se escribe la cantidad; sin él, solo si hay o no.
const disponibleDe = (p, i) => agente.lleva_inventario
  ? `<div class="cantidad"><label for="can${i}">Cantidad</label><span><button type="button" class="claro" data-sumar="-1" aria-label="Una menos">−</button><input id="can${i}" data-c="cantidad" inputmode="numeric" maxlength="7" value="${p.cantidad ?? ''}" placeholder="—"><button type="button" class="claro" data-sumar="1" aria-label="Una más">+</button></span><input type="checkbox" data-c="disponible" ${p.disponible ? 'checked' : ''} hidden></div>`
  : `<label class="marca-disp"><input type="checkbox" data-c="disponible" ${p.disponible ? 'checked' : ''}> Disponible</label>`;
const renglon = (p, i) => `<div class="renglon" data-i="${i}">${cuadroFoto(i, p.foto)}<div><label for="sab${i}">Sabor, color o talla</label><input id="sab${i}" data-c="presentacion" maxlength="80" value="${escapar(p.presentacion)}" placeholder="Ejemplo: Café"></div><div><label for="pre${i}">Precio</label><input id="pre${i}" data-c="precio" inputmode="decimal" value="${p.precio == null ? '' : escapar(verPrecio(p.precio))}" placeholder="18.600"></div>${disponibleDe(p, i)}<button type="button" class="texto rojo" data-quitar="${i}">Borrar</button></div>`;

function abrirProducto(g) {
  const ps = g ? g.ps.map((p) => ({ ...p })) : [{ presentacion: '', precio: null, disponible: true }];
  ed = { g, ps, sig: ps.length, fotos: {} };
  const varios = ps.length > 1 || ps.some((p) => p.presentacion);
  const cats = [...new Set(grupos.flatMap((x) => x.ps.map((p) => p.categoria_oficial)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  dlg().innerHTML = `<form method="dialog" id="formProducto" novalidate><h2>${g ? 'Editar producto' : 'Agregar producto'}</h2>
    <label for="edNombre">Nombre</label><input id="edNombre" maxlength="160" value="${escapar(g?.nombre)}">
    <label for="edCat">Categoría</label><input id="edCat" list="cats" maxlength="80" value="${escapar(ps[0].categoria_oficial)}"><datalist id="cats">${cats.map((c) => `<option value="${escapar(c)}">`).join('')}</datalist>
    <div id="edGeneral"${varios ? '' : ' hidden'}><p class="rotulo-foto">Foto principal (la que sale cuando preguntan por el producto). La de cada color va en su renglón.</p>${cuadroFoto('g', g ? fotoGeneral(g) : null)}</div>
    <div id="renglones">${ps.map(renglon).join('')}</div>
    <button type="button" class="texto" data-otro>Agregar sabor, color o talla</button>
    <div class="mensaje" role="alert"></div>
    <div class="botones"><button type="submit">Guardar</button><button type="button" class="claro" data-cerrar>Cancelar</button>${g ? '<button type="button" class="texto rojo" data-borrartodo>Borrar producto</button>' : ''}</div></form>`;
  dlg().showModal();
}

async function guardarProducto() {
  const { g } = ed, nombre = $('#edNombre').value.trim(), cat = $('#edCat').value.trim() || null;
  if (!nombre) return errorEn('Escribe el nombre del producto.');
  const filas = [...dlg().querySelectorAll('.renglon')].map((d) => {
    const v = (c) => d.querySelector(`[data-c=${c}]`);
    return { i: d.dataset.i, id: ed.ps[d.dataset.i]?.id, antes: ed.ps[d.dataset.i], presentacion: v('presentacion').value.trim() || null, precio: leerPrecio(v('precio').value), disponible: v('disponible').checked, cantidad: v('cantidad') ? v('cantidad').value.trim() : undefined };
  });
  if (!filas.length) return borrarTodo();
  if (filas.some((f) => f.precio === null)) return errorEn('Revisa el precio. Escríbelo así: 18600 o 18.600.');
  if (filas.some((f) => f.cantidad && !/^\d{1,6}$/.test(f.cantidad))) return errorEn('La cantidad va en números enteros, por ejemplo 3. Déjala vacía si no la quieres contar.');
  if (filas.length > 1 && filas.some((f) => !f.presentacion)) return errorEn('Cuando hay varios sabores, cada uno necesita su nombre.');
  const vistos = new Set();
  for (const f of filas) { const h = huella({ nombre: '', presentacion: f.presentacion }); if (vistos.has(h)) return errorEn(`El sabor «${f.presentacion}» está dos veces.`); vistos.add(h); }
  const cambiaNombre = !g || nombre !== g.nombre;
  const igual = cambiaNombre && grupos.find((x) => x !== g && (soloNombre(x.nombre) === soloNombre(nombre) || soloNombre(x.clave) === soloNombre(nombre)));
  if (igual) return errorEn(`Ya existe «${igual.nombre}». Búscalo en la lista y agrega ahí el sabor.`);

  // Precio nuevo en un solo sabor: ¿es para ese o para todos?
  const distintos = filas.filter((f) => f.id && f.precio !== Number(f.antes.precio));
  if (distintos.length === 1 && filas.length > 1) {
    const f = distintos[0], otros = filas.filter((x) => x !== f && x.precio !== f.precio);
    if (otros.length) {
      const r = await preguntar('¿Ese precio es para todos?', `${f.presentacion} pasa de ${pesos(f.antes.precio)} a ${pesos(f.precio)}.`, [['uno', `Solo ${f.presentacion}`], ['todos', 'Todas las opciones', 'claro']]);
      if (!r) return;
      if (r === 'todos') filas.forEach((x) => { x.precio = f.precio; });
    }
  }
  const raro = filas.find((f) => f.id && (f.precio > f.antes.precio * 2 || f.precio < f.antes.precio / 2));
  if (raro && !(await preguntar('El precio cambia mucho', `${raro.presentacion || nombre} pasa de ${pesos(raro.antes.precio)} a ${pesos(raro.precio)}. ¿Está bien?`, [['si', 'Sí, está bien']]))) return;
  const quedan = new Set(filas.map((f) => f.id)), borrar = g ? g.ps.filter((p) => !quedan.has(p.id)) : [];
  if (borrar.length && !(await preguntar(borrar.length === 1 ? '¿Borrar este sabor?' : `¿Borrar ${borrar.length} sabores?`, `${borrar.map((p) => p.presentacion || g.nombre).join(', ')}. No se puede recuperar. Si solo se acabó, mejor márcalo agotado.`, [['si', 'Sí, borrar', 'no']]))) return;

  const viejas = [...borrar.map((p) => p.foto), ...borrar.map((p) => p.foto_general)];
  await conGuardado(async () => {
    const rutas = {};
    for (const [k, b] of Object.entries(ed.fotos)) {
      if (k !== 'g' && !filas.some((f) => f.i === k)) continue;
      viejas.push(rutas[k] = b ? b.ruta || await subirFoto(b) : null, k === 'g' ? g && fotoGeneral(g) : ed.ps[k]?.foto);
    }
    const catAntes = ed.ps[0].categoria_oficial || null;
    for (const f of filas) {
      const d = {};
      if (cambiaNombre) d.nombre = nombre;
      if (!f.id || cat !== catAntes) d.categoria_oficial = cat;
      for (const c of ['presentacion', 'disponible']) if (!f.id || f[c] !== (f.antes[c] || (c === 'disponible' ? false : null))) d[c] = f[c];
      if (!f.id || f.precio !== Number(f.antes.precio)) d.precio = f.precio;
      if (f.i in rutas) d.foto = rutas[f.i];
      // Solo se escribe si el dueño la cambió: así no se borra un descuento que llegó mientras editaba.
      if (f.cantidad !== undefined && f.cantidad !== String(f.antes?.cantidad ?? '')) d.cantidad = f.cantidad === '' ? null : Number(f.cantidad);
      if (!f.id) revisar(await cliente.from('productos').insert({ ...d, nombre: cambiaNombre ? nombre : g.clave, agente_id: agente.id }).select('id'), 1);
      else if (Object.keys(d).length) revisar(await cliente.from('productos').update(d).eq('id', f.id).select('id'), 1);
    }
    if (borrar.length) revisar(await cliente.from('productos').delete().in('id', borrar.map((p) => p.id)).select('id'), borrar.length);
    if ('g' in rutas && !$('#edGeneral').hidden) { const { error } = await cliente.from('productos').update({ foto_general: rutas.g }).eq('agente_id', agente.id).eq('nombre', cambiaNombre ? nombre : g.clave); if (error) throw error; }
  }, async () => { await cargarProductos(); await limpiarFotos(viejas); }, 'Producto guardado.');
}
async function borrarTodo() {
  const { g } = ed;
  if (!g) return errorEn('Agrega al menos un precio.');
  if (!(await preguntar('¿Borrar este producto?', `Se borra «${g.nombre}»${g.ps.length > 1 ? ` con sus ${g.ps.length} sabores` : ''}. No se puede recuperar. Si solo se acabó, mejor márcalo agotado.`, [['si', 'Sí, borrar', 'no']]))) return;
  await conGuardado(async () => revisar(await cliente.from('productos').delete().in('id', g.ps.map((p) => p.id)).select('id'), g.ps.length), async () => { await cargarProductos(); await limpiarFotos(g.ps.flatMap((p) => [p.foto, p.foto_general])); }, 'Producto borrado.');
}

async function conGuardado(tarea, recargar, bien) {
  const bs = [...dlg().querySelectorAll('button')]; bs.forEach((b) => { b.disabled = true; });
  try { await tarea(); dlg().close(); avisar(bien); await recargar(); }
  catch (e) {
    console.error(e); await recargar();
    dlg().close(); avisar(porTope(e, agente) || 'No se guardó todo. Revisa la lista y tu internet, e inténtalo otra vez.', true);
  }
}

function abrirMemoria(m) {
  ed = { m };
  dlg().innerHTML = `<form method="dialog" id="formMemoria" novalidate><h2>Editar memoria</h2><label for="edTitulo">Título</label><input id="edTitulo" maxlength="200" value="${escapar(m.titulo)}"><label for="edContenido">Contenido</label>${faltantes(m.contenido) ? '<p class="nota" style="margin-bottom:8px">Cambia cada [texto entre corchetes] por tu dato. Si algo no aplica, borra esa línea.</p>' : ''}<textarea id="edContenido">${escapar(m.contenido)}</textarea><div class="mensaje" role="alert"></div><div class="botones"><button type="submit">Guardar</button><button type="button" class="claro" data-cerrar>Cancelar</button><button type="button" class="texto rojo" data-borrarmemoria>Borrar memoria</button></div></form>`;
  dlg().showModal();
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (b.id === 'nuevoProducto') abrirProducto(null);
  else if (d.editar) abrirProducto(grupos.find((g) => g.ps.some((p) => p.id === d.editar)));
  else if (d.memoria) abrirMemoria(memorias.find((m) => m.id === d.memoria));
  else if ('cerrar' in d) dlg().close();
  else if ('otro' in d) {
    const i = ed.sig++, ult = dlg().querySelector('.renglon:last-child [data-c=precio]');
    $('#renglones').insertAdjacentHTML('beforeend', renglon({ presentacion: '', precio: leerPrecio(ult?.value), disponible: true }, i)); $('#edGeneral').hidden = false;
    $('#sab' + i).focus();
  }
  else if ('quitar' in d) b.closest('.renglon').remove();
  else if (d.sumar) { const c = b.parentElement.querySelector('input'); c.value = Math.max(0, (parseInt(c.value, 10) || 0) + Number(d.sumar)); }
  else if ('borrartodo' in d) borrarTodo();
  else if ('borrarmemoria' in d) {
    if (await preguntar('¿Borrar esta memoria?', `El asistente deja de saber «${ed.m.titulo}». No se puede recuperar.`, [['si', 'Sí, borrar', 'no']])) conGuardado(async () => revisar(await cliente.from('memorias').delete().eq('id', ed.m.id).select('id'), 1), cargarMemorias, 'Memoria borrada.');
  }
  else if (d.cambiar) {
    const g = grupos.find((x) => x.ps.some((p) => p.id === d.cambiar)), p = g.ps.find((x) => x.id === d.cambiar);
    b.disabled = true;
    try {
      revisar(await cliente.from('productos').update({ disponible: !p.disponible }).eq('id', p.id).select('id'), 1);
      p.disponible = !p.disponible;
      avisar(`${g.nombre}${p.presentacion ? ' ' + p.presentacion : ''}: ${p.disponible ? 'disponible' : 'agotado'}.`);
    } catch (e) { console.error(e); avisar('No se pudo cambiar. Revisa tu internet e inténtalo otra vez.', true); }
    pintarProductos();
    document.querySelector(`[data-cambiar="${p.id}"]`)?.focus({ preventScroll: true });
  }
});
document.addEventListener('submit', (ev) => {
  if (ev.target.id === 'formProducto') { ev.preventDefault(); guardarProducto(); }
  if (ev.target.id === 'formMemoria') {
    ev.preventDefault();
    const titulo = $('#edTitulo').value.trim(), contenido = $('#edContenido').value.trim();
    if (!titulo || !contenido) return errorEn('Escribe título y contenido.');
    conGuardado(async () => revisar(await cliente.from('memorias').update({ titulo, contenido }).eq('id', ed.m.id).select('id'), 1), cargarMemorias, 'Memoria guardada.');
  }
});
