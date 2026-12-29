// Fotos de los productos: una por sabor y una general.
const fotoUrl = (ruta) => `${cliente.supabaseUrl || SUPABASE_URL}/storage/v1/object/public/productos/${ruta}`;
const fotoGeneral = (g) => g.ps.find((p) => p.foto_general)?.foto_general || null;
const fotoDeGrupo = (g) => fotoGeneral(g) || g.ps.find((p) => p.foto)?.foto || null;
const sinFoto = (g) => !fotoGeneral(g) && g.ps.some((p) => !p.foto);
const miniatura = (ruta, alt = '') => ruta ? `<img class="mini" src="${escapar(fotoUrl(ruta))}" alt="${escapar(alt)}" loading="lazy">` : '<span class="mini vacia" aria-hidden="true"></span>';
// Cuadro para poner, cambiar o quitar una foto dentro de la ventana de editar. k: número del renglón, o «g» para la general.
const cuadroFoto = (k, ruta) => `<div class="cuadro-foto" data-foto-de="${k}">${miniatura(ruta)}<span><label class="texto" tabindex="0">${ruta ? 'Cambiar foto' : 'Poner foto'}<input type="file" accept="image/*" data-elegirfoto="${k}" hidden></label><button type="button" class="texto" data-buscarfoto="${k}">Buscar foto</button>${ruta ? `<button type="button" class="texto rojo" data-quitarfoto="${k}">Quitar foto</button>` : ''}</span></div>`;

// La deja en JPG y liviana, para que WhatsApp la reciba siempre.
async function achicarFoto(f) {
  let b; try { b = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw new Error('foto_formato'); }
  const x = Math.min(1, 1000 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(b.width * x)); c.height = Math.max(1, Math.round(b.height * x));
  const t = c.getContext('2d'); t.fillStyle = '#fff'; t.fillRect(0, 0, c.width, c.height); t.drawImage(b, 0, 0, c.width, c.height); b.close();
  return await new Promise((ok, mal) => c.toBlob((r) => r ? ok(r) : mal(new Error('foto_formato')), 'image/jpeg', 0.85));
}
async function subirFoto(blob) {
  const ruta = `${agente.id}/${crypto.randomUUID()}.jpg`, { error } = await cliente.storage.from('productos').upload(ruta, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return ruta;
}
// Borra las que ya no usa nadie. Se llama después de recargar la lista.
async function limpiarFotos(rutas) {
  const usan = new Set(grupos.flatMap((g) => g.ps.flatMap((p) => [p.foto, p.foto_general]))), xs = [...new Set(rutas)].filter((r) => r && r.startsWith(`${agente.id}/`) && !usan.has(r));
  if (!xs.length) return;
  const { error } = await cliente.storage.from('productos').remove(xs); if (error) console.error(error);
}
document.addEventListener('change', async (e) => {
  const k = e.target.dataset?.elegirfoto; if (k === undefined) return;
  const f = e.target.files[0]; if (!f) return;
  errorEn('');
  try {
    const b = await achicarFoto(f); ed.fotos[k] = b; ponerElegida(k, URL.createObjectURL(b));
  } catch (x) { console.error(x); errorEn('Esa foto no se pudo abrir. Usa una JPG o PNG.'); }
});
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.cuadro-foto label')) { e.preventDefault(); e.target.querySelector('input').click(); } });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-quitarfoto]'); if (!b) return;
  const k = b.dataset.quitarfoto; ed.fotos[k] = null; b.closest('.cuadro-foto').outerHTML = cuadroFoto(k, null);
});

// Varias fotos a la vez: el nombre del archivo dice de qué producto son.
async function subirVarias(files) {
  const porNombre = new Map(); // huella → { ids, general, rotulo }
  for (const g of grupos) {
    const sabores = g.ps.some((p) => p.presentacion);
    for (const t of [g.clave, g.nombre]) {
      const k = soloNombre(t); if (!porNombre.has(k)) porNombre.set(k, { ids: g.ps.map((p) => p.id), general: sabores, rotulo: g.nombre });
      if (sabores) for (const p of g.ps) if (p.presentacion) porNombre.set(soloNombre(`${t} ${p.presentacion}`), { ids: [p.id], general: false, rotulo: `${g.nombre} ${p.presentacion}` });
    }
  }
  const van = [], sobran = []; for (const f of files) { const x = porNombre.get(soloNombre(f.name.replace(/\.[^.]+$/, ''))); if (x) van.push({ f, ...x }); else sobran.push(f.name); }
  const viejas = [], malas = []; let n = 0; guardandoPlanilla = true;
  for (const x of van) {
    mostrar('mensajeCatalogo', `Subiendo fotos: ${n} de ${van.length}. No cierres esta página.`, '');
    try {
      const campo = x.general ? 'foto_general' : 'foto', ruta = await subirFoto(await achicarFoto(x.f));
      const r = await cliente.from('productos').update({ [campo]: ruta }).in('id', x.ids).select('id'); if (r.error) throw r.error;
      viejas.push(...grupos.flatMap((g) => g.ps).filter((p) => x.ids.includes(p.id)).map((p) => p[campo])); n++;
    } catch (e) { console.error(e); malas.push(`${x.f.name}: ${e.message === 'foto_formato' ? 'no se pudo abrir' : 'no se pudo subir'}`); }
  }
  guardandoPlanilla = false; mostrar('mensajeCatalogo', '', ''); await cargarProductos(); await limpiarFotos(viejas);
  dialogoBot(`<h2>${n ? 'Listo' : 'No se subió ninguna'}</h2><p style="margin:10px 0">${cuantos(n, 'foto guardada', 'fotos guardadas')}.</p>${malas.length ? `<p class="rojo"><b>No se pudieron subir</b></p>${listaCorta(malas)}` : ''}${sobran.length ? `<p><b>${cuantos(sobran.length, 'foto no coincide', 'fotos no coinciden')} con ningún producto</b></p>${listaCorta(sobran)}<p class="sub">Ponle a cada archivo el mismo nombre del producto. Si es de un sabor, agrégalo al final: «Wafer x10 Fresa».</p>` : ''}<div class="botones"><button type="button" data-bot="cerrar">Cerrar</button></div>`);
}
document.addEventListener('change', async (e) => { if (e.target.id !== 'variasFotos' || !e.target.files.length) return; const fs = [...e.target.files]; e.target.disabled = true; await subirVarias(fs); e.target.value = ''; e.target.disabled = false; });

// Deja en el cuadro la foto escogida y el botón para quitarla.
function ponerElegida(k, src) {
  const d = dlg().querySelector(`[data-foto-de="${k}"]`); if (!d) return;
  d.outerHTML = cuadroFoto(k, null).replace('Poner foto', 'Cambiar foto');
  const n = dlg().querySelector(`[data-foto-de="${k}"]`); n.querySelector('.mini').outerHTML = `<img class="mini" src="${escapar(src)}" alt="">`;
  n.querySelector('span:last-child').insertAdjacentHTML('beforeend', `<button type="button" class="texto rojo" data-quitarfoto="${k}">Quitar foto</button>`);
}
// Buscar una foto ya guardada por el nombre del producto. Se usa la misma imagen, sin copiarla.
function buscarFoto(k) {
  const f = dlg().querySelector('form'), q = document.createElement('div');
  const sabor = k === 'g' ? '' : dlg().querySelector(`.renglon[data-i="${k}"] [data-c=presentacion]`)?.value || '';
  q.className = 'pregunta'; q.setAttribute('role', 'group'); q.setAttribute('aria-label', 'Buscar foto');
  q.innerHTML = `<h2>Buscar foto</h2><input type="search" aria-label="Nombre del producto" maxlength="160" value="${escapar(`${$('#edNombre').value} ${sabor}`.trim())}" placeholder="Palomitas caramelo"><p class="sub" aria-live="polite"></p><div class="rejilla-fotos"></div><button type="button" class="texto" data-volver>Volver</button>`;
  f.hidden = true; f.after(q);
  const caja = q.querySelector('input'), dice = q.querySelector('p'), lista = q.querySelector('.rejilla-fotos');
  let turno = 0, espera;
  const fin = () => { turno++; clearTimeout(espera); dlg().removeEventListener('close', fin); q.remove(); f.hidden = false; };
  const buscar = async () => {
    const t = caja.value.trim(), m = ++turno; lista.innerHTML = '';
    if (t.length < 3) { dice.textContent = 'Escribe el nombre del producto.'; return; }
    dice.textContent = 'Buscando…';
    const { data, error } = await cliente.rpc('buscar_fotos', { p_agente: agente.id, p_texto: t });
    if (m !== turno) return;
    if (error) { console.error(error); dice.textContent = 'No se pudo buscar. Revisa tu internet e inténtalo otra vez.'; return; }
    dice.textContent = data.length ? 'Toca la foto que sea. Fíjate que sea el mismo sabor y tamaño.' : 'No hay fotos con ese nombre. Prueba con menos palabras o sube la tuya.';
    lista.innerHTML = data.map((x) => `<button type="button" data-ruta="${escapar(x.ruta)}"><img src="${escapar(fotoUrl(x.ruta))}" alt="" loading="lazy"><span>${escapar(x.nombre)}</span></button>`).join('');
  };
  dlg().addEventListener('close', fin);
  caja.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(buscar, 400); });
  caja.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(espera); buscar(); } });
  q.addEventListener('click', (e) => {
    if (e.target.closest('[data-volver]')) return fin();
    const b = e.target.closest('[data-ruta]'); if (!b) return;
    ed.fotos[k] = { ruta: b.dataset.ruta }; fin(); ponerElegida(k, fotoUrl(b.dataset.ruta));
  });
  buscar();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-buscarfoto]'); if (b) buscarFoto(b.dataset.buscarfoto); });
