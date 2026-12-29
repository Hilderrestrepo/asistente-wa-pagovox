// Carga de productos desde la planilla de Excel o un CSV. Lee el archivo aquí mismo y muestra un resumen antes de guardar.
const COLUMNAS = { nombre: 'nombre', producto: 'nombre', precio: 'precio', valor: 'precio', categoria: 'categoria', sabor: 'sabor', presentacion: 'sabor', disponible: 'disponible', inventario: 'inventario', cantidad: 'inventario', stock: 'inventario', foto: 'foto', imagen: 'foto', foto_general: 'general', 'foto general': 'general', codigo: 'codigo' };
const MAX_PLANILLA = 5 * 1048576;
class ErrorPlanilla extends Error {}

// Un .xlsx es un zip con hojas en XML.
async function abrirZip(buf) {
  const v = new DataView(buf), partes = new Map();
  let f = buf.byteLength - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw new ErrorPlanilla('Ese archivo no es una planilla de Excel. Descarga la planilla y llénala.');
  for (let i = v.getUint16(f + 10, true), p = v.getUint32(f + 16, true); i > 0; i--) {
    const largo = v.getUint16(p + 28, true), nombre = new TextDecoder().decode(new Uint8Array(buf, p + 46, largo));
    partes.set(nombre.replace(/^\//, ''), { metodo: v.getUint16(p + 10, true), peso: v.getUint32(p + 20, true), real: v.getUint32(p + 24, true), en: v.getUint32(p + 42, true) });
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async (nombre) => {
    const x = partes.get(nombre); if (!x) return null;
    if (x.real > 60 * 1048576) throw new ErrorPlanilla('La planilla es demasiado grande. Pártela en dos.');
    const en = x.en + 30 + v.getUint16(x.en + 26, true) + v.getUint16(x.en + 28, true), datos = new Blob([new Uint8Array(buf, en, x.peso)]);
    const t = await new Response(x.metodo ? datos.stream().pipeThrough(new DecompressionStream('deflate-raw')) : datos).text();
    return new DOMParser().parseFromString(t, 'application/xml');
  };
}
const etiquetas = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const textoDe = (n) => etiquetas(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
async function leerXlsx(buf) {
  const leer = await abrirZip(buf), libro = await leer('xl/workbook.xml'), rel = await leer('xl/_rels/workbook.xml.rels');
  if (!libro || !rel) throw new ErrorPlanilla('Ese archivo no es una planilla de Excel. Descarga la planilla y llénala.');
  const hojas = etiquetas(libro, 'sheet'), hoja = hojas.find((h) => /producto/i.test(h.getAttribute('name'))) || hojas[0];
  const id = [...hoja.attributes].find((a) => a.localName === 'id' && a.name.includes(':')).value;
  const ruta = etiquetas(rel, 'Relationship').find((r) => r.getAttribute('Id') === id).getAttribute('Target');
  const compartidos = await leer('xl/sharedStrings.xml'), frases = compartidos ? etiquetas(compartidos, 'si').map(textoDe) : [];
  const xml = await leer(ruta.startsWith('/') ? ruta.slice(1) : 'xl/' + ruta), filas = [];
  etiquetas(xml, 'row').forEach((r, i) => {
    const fila = []; let sig = 0;
    for (const c of etiquetas(r, 'c')) {
      const letras = /^[A-Z]+/.exec(c.getAttribute('r') || '')?.[0], col = letras ? [...letras].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : sig;
      const t = c.getAttribute('t'), val = etiquetas(c, 'v')[0]?.textContent ?? '';
      sig = col + 1; if (col > 50) continue;
      fila[col] = t === 's' ? frases[val] ?? '' : t === 'inlineStr' ? textoDe(c) : t === 'b' ? (val === '1' ? 'si' : 'no') : t === 'str' || t === 'e' ? val : val === '' ? '' : Number(val);
    }
    filas.push({ n: Number(r.getAttribute('r')) || i + 1, c: fila });
  });
  return filas;
}
// Excel en español separa con punto y coma y guarda las tildes a su manera.
function leerCsv(buf) {
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
  const primera = t.split(/\r?\n/).find((l) => l.trim()) || '', sep = [';', '\t', ','].sort((a, b) => primera.split(b).length - primera.split(a).length)[0];
  const filas = []; let fila = [], x = '', dentro = false, n = 1, ini = 1;
  const fin = () => { fila.push(x); if (fila.some((c) => c.trim())) filas.push({ n: ini, c: fila }); fila = []; x = ''; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i]; if (c === '\n') n++;
    if (dentro) { if (c === '"') { if (t[i + 1] === '"') { x += c; i++; } else dentro = false; } else x += c; }
    else if (c === '"' && !x.trim()) { dentro = true; x = ''; }
    else if (c === sep) { fila.push(x); x = ''; }
    else if (c === '\n') { fin(); ini = n; }
    else if (c !== '\r') x += c;
  }
  fin(); return filas;
}

// Compara la planilla con lo que ya hay. No guarda nada.
function planear(filas) {
  const pos = filas.slice(0, 10).findIndex((f) => { const t = Array.from(f.c, (x) => COLUMNAS[plano(x).trim()]); return t.includes('nombre') && t.includes('precio'); });
  if (pos < 0) throw new ErrorPlanilla('No encontré las columnas. La primera fila debe decir nombre, precio, categoria, sabor, disponible y foto. Descarga la planilla y copia ahí tus productos.');
  const cab = Array.from(filas[pos].c, (x) => COLUMNAS[plano(x).trim()]);
  const r = { nuevos: [], cambios: [], iguales: 0, errores: [], fotos: [] }, ya = new Map(), nombres = new Map(), vistas = new Map(), porId = new Map(), generales = new Map();
  for (const g of grupos) {
    for (const t of [g.clave, g.nombre]) nombres.set(soloNombre(t), g.clave);
    for (const p of g.ps) porId.set(p.id, { p, g });
    for (const p of g.ps) for (const t of [g.clave, g.nombre]) { const h = huella({ nombre: t, presentacion: p.presentacion }); ya.set(h, (ya.get(h) || new Set()).add(p)); }
  }
  // La foto general es una sola para todos los sabores del producto.
  const sumarGeneral = (nombre, url, p, nuevo) => {
    const k = soloNombre(nombre); if (!generales.has(k)) generales.set(k, { rotulo: nombre, general: true, url, ids: [], nuevos: [] });
    const x = generales.get(k); if (p) x.ids.push(p.id); if (nuevo) x.nuevos.push(nuevo);
  };
  for (const f of filas.slice(pos + 1)) {
    const v = {}; cab.forEach((k, i) => { if (k && (v[k] === undefined || v[k] === '')) v[k] = typeof f.c[i] === 'number' ? f.c[i] : String(f.c[i] ?? '').trim(); });
    const nombre = String(v.nombre ?? '').replace(/\s+/g, ' '), sabor = String(v.sabor ?? '').replace(/\s+/g, ' ') || null;
    if (!Object.values(v).some((x) => x !== '') || /^ejemplo\b/i.test(nombre)) continue;
    const mal = (t) => r.errores.push(`Fila ${f.n}${nombre ? ` (${nombre}${sabor ? ' ' + sabor : ''})` : ''}: ${t}`);
    if (!soloNombre(nombre)) { mal('falta el nombre.'); continue; }
    if (nombre.length > 160 || (sabor || '').length > 80) { mal('el nombre o el sabor es muy largo.'); continue; }
    const vacio = v.precio === undefined || v.precio === '', precio = vacio ? null : typeof v.precio === 'number' ? (v.precio > 0 && v.precio < 1e9 ? Math.round(v.precio * 100) / 100 : null) : leerPrecio(v.precio);
    if (!vacio && precio === null) { mal(`no entiendo el precio «${v.precio}». Escríbelo así: 15000.`); continue; }
    if (precio !== null && precio < 100 && !Number.isInteger(precio)) { mal(`el precio quedó en ${verPrecio(precio)}. Escríbelo sin puntos: ${Math.round((typeof v.precio === 'number' ? v.precio : precio) * 1000)}.`); continue; }
    const d = plano(v.disponible ?? '').trim(), disponible = ['si', 's', 'x', '1', 'true', 'verdadero', 'disponible'].includes(d) ? true : ['no', 'n', '0', 'false', 'falso', 'agotado'].includes(d) ? false : d ? null : undefined;
    if (disponible === null) { mal(`en disponible escribe si o no, no «${v.disponible}».`); continue; }
    const q = String(v.inventario ?? '').trim();
    if (q && !/^\d{1,6}$/.test(q)) { mal(`en inventario escribe solo la cantidad en números, no «${v.inventario}».`); continue; }
    const cantidad = q ? Number(q) : undefined;
    let foto = String(v.foto ?? '').replace(/^http:/i, 'https:');
    if (foto && !/^https:\/\/\S+\.\S+$/i.test(foto)) { mal('el enlace de la foto debe empezar por https://.'); foto = ''; }
    let general = String(v.general ?? '').replace(/^http:/i, 'https:');
    if (general && !/^https:\/\/\S+\.\S+$/i.test(general)) { mal('el enlace de la foto general debe empezar por https://.'); general = ''; }
    const suyo = porId.get(String(v.codigo ?? '')), igual = huella({ nombre, presentacion: sabor }), h = suyo ? suyo.p.id : igual;
    if (vistas.has(h)) { mal(`está repetida; ya venía en la fila ${vistas.get(h)}.`); continue; }
    vistas.set(h, f.n);
    const categoria = String(v.categoria ?? '').slice(0, 80) || null, rotulo = nombre + (sabor ? ' ' + sabor : ''), ps = suyo ? [suyo.p] : [...(ya.get(h) || [])];
    if (ps.length) {
      const c = {};
      if (suyo) {
        if (nombre !== suyo.g.nombre && nombre !== suyo.g.clave.replace(/\s+/g, ' ').trim()) c.nombre = nombre;
        if (sabor && sabor !== suyo.p.presentacion) c.sabor = sabor;
        if ((c.nombre || c.sabor) && [...(ya.get(igual) || [])].some((p) => p.id !== suyo.p.id)) { mal('ya tienes otro producto con ese nombre y sabor.'); continue; }
      }
      if (precio !== null && ps.some((p) => Number(p.precio) !== precio)) c.precio = precio;
      if (disponible !== undefined && ps.some((p) => p.disponible !== disponible)) c.disponible = disponible;
      if (cantidad !== undefined && ps.some((p) => p.cantidad !== cantidad)) { c.cantidad = cantidad; c.tenia = ps[0].cantidad; }
      if (categoria && ps.some((p) => p.categoria_oficial !== categoria)) c.categoria = categoria;
      if (Object.keys(c).length) r.cambios.push({ rotulo, ids: ps.map((p) => p.id), antes: Number(ps[0].precio), ...c }); else r.iguales++;
      if (foto && !ps.every((p) => foto === fotoUrl(p.foto))) r.fotos.push({ rotulo, ids: ps.map((p) => p.id), url: foto });
      if (general && !ps.every((p) => general === fotoUrl(p.foto_general))) sumarGeneral(c.nombre || ps[0].nombre, general, ps[0], null);
    } else {
      if (precio === null) { mal('falta el precio.'); continue; }
      const k = soloNombre(nombre); if (!nombres.has(k)) nombres.set(k, nombre);
      const nuevo = { agente_id: agente.id, nombre: nombres.get(k), precio, categoria_oficial: categoria, presentacion: sabor, disponible: disponible ?? true, cantidad: cantidad ?? null };
      r.nuevos.push(nuevo); if (foto || (general && !sabor)) r.fotos.push({ rotulo, nuevos: [nuevo], url: foto || general });
      if (general && sabor) sumarGeneral(nuevo.nombre, general, null, nuevo);
    }
  }
  r.fotos.push(...generales.values());
  return r;
}

// Arma un .xlsx con todos los productos, listo para cambiarlo y volverlo a subir.
const xmlSeguro = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function crearZip(partes) {
  const cod = new TextEncoder(), tabla = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const trozos = [], indice = []; let en = 0;
  for (const [nombre, texto] of partes) {
    const n = cod.encode(nombre), d = cod.encode(texto); let crc = -1; for (const b of d) crc = tabla[(crc ^ b) & 255] ^ (crc >>> 8); crc = (crc ^ -1) >>> 0;
    const cab = (firma, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const u2 = (x) => { v.setUint16(p, x, true); p += 2; }, u4 = (x) => { v.setUint32(p, x, true); p += 4; }; u4(firma); if (extra) u2(20); u2(20); u2(0x0800); u2(0); u2(0); u2(0x5c21); u4(crc); u4(d.length); u4(d.length); u2(n.length); u2(0); if (extra) { u2(0); u2(0); u2(0); u4(0); u4(en); } return v; };
    indice.push(cab(0x02014b50, true), n); const c = cab(0x04034b50, false); trozos.push(c, n, d); en += 30 + n.length + d.length;
  }
  const peso = indice.reduce((t, x) => t + x.byteLength, 0), f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, partes.length, true); f.setUint16(10, partes.length, true); f.setUint32(12, peso, true); f.setUint32(16, en, true);
  return new Blob([...trozos, ...indice, f], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function planillaDe(gs) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', D = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  const cols = [['nombre', 44], ['precio', 12], ['categoria', 20], ['sabor', 20], ['disponible', 12], ['inventario', 12], ['foto', 40], ['foto_general', 40], ['codigo', 38]];
  const celda = (v, i, n, s) => v === null || v === '' || v === undefined ? '' : typeof v === 'number' ? `<c r="${'ABCDEFGHI'[i]}${n}" s="${s}"><v>${v}</v></c>` : `<c r="${'ABCDEFGHI'[i]}${n}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlSeguro(v)}</t></is></c>`;
  const filas = gs.flatMap((g) => g.ps).map((p) => [p.nombre, Number(p.precio), p.categoria_oficial, p.presentacion, p.disponible ? 'si' : 'no', p.cantidad, p.foto && fotoUrl(p.foto), p.foto_general && fotoUrl(p.foto_general), p.id]);
  const hoja = `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map(([, a], i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${cols.map(([t], i) => celda(t, i, 1, 1)).join('')}</row>${filas.map((f, r) => `<row r="${r + 2}">${f.map((v, i) => celda(v, i, r + 2, i === 1 ? 2 : i === 7 ? 3 : 0)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:H${filas.length + 1}"/><dataValidations count="1"><dataValidation type="list" allowBlank="1" sqref="E2:E${filas.length + 500}"><formula1>"si,no"</formula1></dataValidation></dataValidations></worksheet>`;
  const estilos = `${X}<styleSheet xmlns="${M}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="9"/><color rgb="FF8A90A5"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3FB5"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4">${[[0, 0, 0], [0, 1, 2], [3, 0, 0], [0, 2, 0]].map(([n, f, r]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return crearZip([
    ['[Content_Types].xml', `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${D}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${M}" xmlns:r="${D}"><sheets><sheet name="Productos" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${D}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${D}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', estilos], ['xl/worksheets/sheet1.xml', hoja],
  ]);
}
function descargarProductos() {
  if (!grupos.length) return mostrar('mensajeCatalogo', 'Todavía no tienes productos para descargar.', 'error');
  const a = document.createElement('a'), hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  a.href = URL.createObjectURL(planillaDe(grupos)); a.download = `productos-${hoy}.xlsx`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  mostrar('mensajeCatalogo', `Descargaste ${cuantos(totalProductos, 'fila', 'filas')}. Cambia lo que quieras y sube la misma planilla.`, 'ok');
}

// El servidor solo publica páginas, imágenes y .json: la planilla vacía viaja dentro de planilla-vacia.json
// (se arma de planilla-productos.xlsx; si cambias una, vuelve a armar la otra).
async function descargarVacia() {
  try {
    const r = await fetch('planilla-vacia.json', { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
    const bytes = Uint8Array.from(atob((await r.json()).b64), (c) => c.charCodeAt(0)), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = 'planilla-productos.xlsx';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (e) { console.error(e); mostrar('mensajeCatalogo', 'No se pudo descargar la planilla. Revisa tu internet e inténtalo otra vez.', 'error'); }
}

let plan = null, guardandoPlanilla = false;
const cuantos = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`;
const listaCorta = (xs, max = 8) => `<ul>${xs.slice(0, max).map((x) => `<li>${escapar(x)}</li>`).join('')}</ul>${xs.length > max ? `<p class="sub">Y ${(xs.length - max).toLocaleString('es-CO')} más.</p>` : ''}`;
function mostrarPlan() {
  const { nuevos, cambios, iguales, errores, fotos } = plan, precios = cambios.filter((c) => c.precio), raros = precios.filter((c) => c.precio > c.antes * 2 || c.precio < c.antes / 2);
  const caben = Math.max(0, agente.tope_productos - totalProductos), no = nuevos.length > caben, hay = nuevos.length || cambios.length || fotos.length;
  const cants = cambios.filter((c) => c.cantidad !== undefined), otros = cambios.filter((c) => !c.precio && c.cantidad === undefined).length;
  const conCantidad = cants.length || nuevos.some((n) => n.cantidad !== null);
  dialogoBot(`<h2>${hay ? 'Revisa antes de guardar' : 'No hay nada para guardar'}</h2><div class="resumen-plan">
    ${nuevos.length ? `<p><b>${cuantos(nuevos.length, 'producto o sabor nuevo', 'productos o sabores nuevos')}</b></p>` : ''}
    ${precios.length ? `<p><b>${cuantos(precios.length, 'cambia de precio', 'cambian de precio')}</b></p>${listaCorta([...raros, ...precios.filter((c) => !raros.includes(c))].map((c) => `${c.rotulo}: de ${pesos(c.antes)} a ${pesos(c.precio)}`))}` : ''}
    ${raros.length ? `<p class="nota"><b>Ojo:</b> ${cuantos(raros.length, 'precio cambia', 'precios cambian')} a más del doble o a menos de la mitad. ${raros.length === 1 ? 'Es el primero' : 'Son los primeros'} de la lista.</p>` : ''}
    ${cants.length ? `<p><b>${cuantos(cants.length, 'cambia de cantidad', 'cambian de cantidad')}</b></p>${listaCorta(cants.map((c) => `${c.rotulo}: ${c.tenia == null ? 'sin cantidad' : c.tenia} → ${c.cantidad}`))}` : ''}
    ${conCantidad && !agente.lleva_inventario ? '<p class="nota">Las cantidades se guardan, pero solo cuentan cuando enciendas «Llevar inventario» en Productos.</p>' : ''}
    ${otros ? `<p><b>${cuantos(otros, 'cambia', 'cambian')} de disponibilidad, categoría o nombre</b></p>` : ''}
    ${fotos.length ? `<p><b>${cuantos(fotos.length, 'foto', 'fotos')} por traer</b></p>` : ''}
    ${iguales ? `<p class="sub">${cuantos(iguales, 'fila ya está igual', 'filas ya están iguales')}.</p>` : ''}
    ${errores.length ? `<p class="rojo"><b>${cuantos(errores.length, 'fila con error', 'filas con error')}</b></p>${listaCorta(errores)}<p class="sub">Esas filas no se guardan. Corrígelas y sube la planilla otra vez.</p>` : ''}
    ${no ? `<p class="nota">Solo caben ${caben.toLocaleString('es-CO')} productos más. Tu plan permite ${agente.tope_productos.toLocaleString('es-CO')}, contando cada sabor. Quita ${(nuevos.length - caben).toLocaleString('es-CO')} de la planilla.</p>` : ''}</div>
    <p class="mensaje" role="status"></p><div class="botones">${hay && !no ? '<button type="button" id="siPlanilla">Guardar</button>' : ''}<button type="button" class="claro" data-bot="cerrar">${hay && !no ? 'Cancelar' : 'Cerrar'}</button></div>`);
}
// Trae las fotos de los enlaces, de 10 en 10. Devuelve las que no se pudieron.
async function traerFotos(fotos, avance) {
  const grupo = new Map(); for (const f of fotos) { const k = f.url + (f.general ? '|g' : ''); if (!grupo.has(k)) grupo.set(k, { ...f, ids: [], rotulos: [] }); const g = grupo.get(k); g.ids.push(...f.ids); g.rotulos.push(f.rotulo); }
  const cola = [...grupo.values()].flatMap((g) => { const p = []; for (let i = 0; i < g.ids.length; i += 100) p.push({ ...g, ids: g.ids.slice(i, i + 100) }); return p; }), malas = [], total = cola.length; let listas = 0;
  const lote = async (xs) => {
    const { data, error } = await cliente.functions.invoke('fotos-productos', { body: { fotos: xs.map(({ ids, url, general }) => ({ ids, url, general })) } });
    if (error) console.error(error);
    xs.forEach((x, i) => { const f = error ? 'no se pudo traer' : data.fallas[i]; if (f) malas.push(`${x.rotulos[0]}: ${f}`); });
    listas += xs.length; avance(listas, total);
  };
  avance(0, total);
  await Promise.all([0, 1].map(async () => { while (cola.length) await lote(cola.splice(0, 10)); }));
  return malas;
}
async function guardarPlan() {
  const d = $('#dlgBot'), est = d.querySelector('.mensaje'), decir = (t, mal) => { est.textContent = t; est.className = 'mensaje' + (mal ? ' error' : ''); };
  d.querySelectorAll('button').forEach((b) => { b.disabled = true; }); guardandoPlanilla = true;
  let hechos = 0, malas = [];
  try {
    decir('Guardando productos…');
    for (let i = 0; i < plan.nuevos.length; i += 500) {
      const xs = plan.nuevos.slice(i, i + 500), { data, error } = await cliente.from('productos').insert(xs).select('id,nombre,presentacion'); if (error) throw error;
      const m = new Map(data.map((p) => [huella(p), p.id])); xs.forEach((x) => { x.nuevoId = m.get(huella(x)); }); hechos += xs.length;
    }
    const cs = plan.cambios.flatMap((c) => c.ids.map((id) => ({ id, precio: c.precio, disponible: c.disponible, cantidad: c.cantidad, categoria: c.categoria, nombre: c.nombre, sabor: c.sabor })));
    for (let i = 0; i < cs.length; i += 500) { const { error } = await cliente.rpc('actualizar_productos', { p_filas: cs.slice(i, i + 500) }); if (error) throw error; hechos += Math.min(500, cs.length - i); }
    const fs = plan.fotos.map((f) => ({ ...f, ids: [...(f.ids || []), ...(f.nuevos || []).map((n) => n.nuevoId)] }));
    if (fs.length) malas = await traerFotos(fs, (a, b) => decir(`Trayendo fotos: ${a} de ${b}. No cierres esta página.`));
    guardandoPlanilla = false; await cargarProductos();
    dialogoBot(`<h2>Listo</h2><p style="margin:10px 0">${[plan.nuevos.length && cuantos(plan.nuevos.length, 'agregado', 'agregados'), plan.cambios.length && cuantos(plan.cambios.length, 'actualizado', 'actualizados'), fs.length && cuantos(fs.length - malas.length, 'foto guardada', 'fotos guardadas')].filter(Boolean).join(', ')}.</p>${malas.length ? `<p class="rojo"><b>${cuantos(malas.length, 'foto no se pudo traer', 'fotos no se pudieron traer')}</b></p>${listaCorta(malas, 15)}` : ''}<div class="botones"><button type="button" data-bot="cerrar">Cerrar</button></div>`);
    $('#archivoCatalogo').value = ''; plan = null;
  } catch (e) {
    console.error(e); guardandoPlanilla = false; await cargarProductos();
    decir((porTope(e, agente) || 'Se cortó antes de terminar.') + (hechos ? ` Alcanzaron a guardarse ${hechos.toLocaleString('es-CO')}. Sube la misma planilla otra vez: lo que ya quedó no se repite.` : ' No se guardó nada. Revisa tu internet e inténtalo otra vez.'), true);
    d.querySelector('[data-bot=cerrar]').disabled = false;
  }
}
addEventListener('beforeunload', (e) => { if (guardandoPlanilla) e.preventDefault(); });
document.addEventListener('cancel', (e) => { if (guardandoPlanilla) e.preventDefault(); }, true);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('#botonSubirCatalogo,#siPlanilla,#descargarProductos,#planillaVacia'); if (!b) return;
  if (b.id === 'descargarProductos') return descargarProductos();
  if (b.id === 'planillaVacia') return descargarVacia();
  if (b.id === 'siPlanilla') return guardarPlan();
  const f = $('#archivoCatalogo').files[0];
  if (!f) return mostrar('mensajeCatalogo', 'Elige primero la planilla.', 'error');
  if (f.size > MAX_PLANILLA) return mostrar('mensajeCatalogo', 'La planilla pesa mucho. Máximo 5 MB. No pegues las fotos adentro: pon sus enlaces.', 'error');
  b.disabled = true; mostrar('mensajeCatalogo', 'Leyendo la planilla…', '');
  try {
    if (/\.xls$/i.test(f.name)) throw new ErrorPlanilla('Ese Excel es de un formato viejo. Ábrelo y guárdalo como «Libro de Excel (.xlsx)».');
    const buf = await f.arrayBuffer(), zip = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    plan = planear(zip[0] === 0x50 && zip[1] === 0x4b ? await leerXlsx(buf) : leerCsv(buf));
    mostrar('mensajeCatalogo', '', ''); mostrarPlan();
  } catch (x) { if (!(x instanceof ErrorPlanilla)) console.error(x); mostrar('mensajeCatalogo', x instanceof ErrorPlanilla ? x.message : 'No se pudo leer el archivo. Descarga la planilla, copia ahí tus productos e inténtalo otra vez.', 'error'); }
  b.disabled = false;
});
