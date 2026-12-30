// «Enseñarle al bot»: qué producto es lo que escribe un cliente. Sale en el chat y en Mi agente, «Lo que aprendió».
const EN = { dudas: [], otras: [], hechas: new Set(), frase: '', id: '', elegido: '', q: '', pista: '', ocupado: false, prods: null, cargado: 0, datos: null, busca: '' };
const claveFrase = (t) => plano(t).replace(/[^a-z0-9]+/g, ' ').trim();
const nombreProd = (p) => p.presentacion ? `${p.nombre.replace(/\s*\([^)]*\)/g, '')} ${p.presentacion}` : p.nombre;
const puedeEnsenar = (m) => !EMP && m.autor === 'bot' && /🧾|Pendientes por confirmar/.test(m.texto || '');
const fallaEnsenar = (e) => { const t = String(e?.message || ''); return /tope_aprendido/.test(t) ? 'Ya le enseñaste 200 cosas, que es el máximo. Borra las que no uses en «Lo que aprendió».' : /frase/.test(t) ? 'Escribe lo que dijo el cliente, de 2 a 80 letras.' : 'No se pudo guardar. Revisa tu internet e inténtalo otra vez.'; };

async function productosEnsenar(agenteId) {
  if (EN.prods && Date.now() - EN.cargado < 120000) return;
  const l = [];
  for (;;) {
    const { data, error } = await cliente.from('productos').select('id,nombre,presentacion,precio,disponible').eq('agente_id', agenteId).order('nombre').order('id').range(l.length, l.length + 999);
    if (error) throw error;
    l.push(...data); if (data.length < 1000) break;
  }
  EN.prods = l.map((p) => ({ ...p, n: nombreProd(p), k: claveFrase(nombreProd(p)) })); EN.cargado = Date.now();
}
// Los que más se parecen a lo que escribió, primero los que el bot nombró al preguntar.
function parecidos() {
  const q = claveFrase(EN.q);
  if (q) { const x = q.split(' '); return EN.prods.filter((p) => x.every((w) => p.k.includes(w))).slice(0, 12); }
  const w = claveFrase(EN.frase).split(' ').filter((x) => x.length > 1), pista = claveFrase(EN.pista).replace(/ /g, '');
  if (!w.length) return [];
  return EN.prods.map((p) => {
    const trozos = p.k.split(' '), base = w.reduce((s, x) => s + (trozos.includes(x) ? 3 : p.k.includes(x) ? 2 : x.length > 4 && p.k.includes(x.slice(0, -1)) ? 1.5 : x.length > 5 && p.k.includes(x.slice(0, 4)) ? 1 : 0), 0);
    return [p, base + (pista.includes(p.k.replace(/ /g, '')) ? 10 : 0)];
  }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || a[0].n.length - b[0].n.length).slice(0, 8).map((x) => x[0]);
}
function pintarEnsenar(error = '', bien = '') {
  const chips = (l, duda) => l.map((d, i) => `<button type="button" data-enfrase="${duda ? 'd' : 'o'}${i}" aria-pressed="${d.t === EN.frase}">${EN.hechas.has(claveFrase(d.t)) ? '✓ ' : duda ? '⚠️ ' : ''}${escapar(d.t)}</button>`).join('');
  const foco = document.activeElement?.id, sel = document.activeElement?.selectionStart, alto = $('.ens-lista')?.scrollTop || 0;
  dialogoBot(`<div class="ensenar"><h2>${EN.id ? 'Cambiar lo que aprendió' : 'Enseñarle al bot'}</h2>${bien ? `<p class="mensaje ok" role="status">${bien}</p>` : ''}
    ${EN.dudas.length || EN.otras.length ? `<p class="sub">${EN.dudas.length ? 'Con ⚠️ sale lo que el bot tuvo que preguntar.' : 'Escoge lo que el bot entendió mal.'}</p><div class="fichas">${chips(EN.dudas, true)}${chips(EN.otras, false)}</div>` : ''}
    <label for="enFrase">Cuando el cliente escriba</label><input id="enFrase" maxlength="80" autocomplete="off" placeholder="plátano maduro" value="${escapar(EN.frase)}">
    <label for="enBuscar">es este producto</label><input id="enBuscar" type="search" autocomplete="off" placeholder="Buscar en mis productos" value="${escapar(EN.q)}">
    <div class="ens-lista" role="radiogroup" aria-label="Producto"></div>
    <p class="mensaje error" role="alert">${escapar(error)}</p>
    <div class="botones"><button type="button" data-enguardar${EN.elegido && EN.frase.trim().length > 1 ? '' : ' disabled'}>Guardar</button><button type="button" class="claro" data-bot="cerrar">${EN.hechas.size ? 'Terminar' : 'Cancelar'}</button></div>
    <p class="sub">Vale para todos los clientes. El precio sale siempre de tu catálogo. Si el cliente agrega otro tamaño, como «familiar», el bot busca ese.</p></div>`);
  listaEnsenar(); $('.ens-lista').scrollTop = alto;
  if (['enFrase', 'enBuscar'].includes(foco)) { const n = $('#' + foco); n.focus(); try { n.setSelectionRange(sel, sel); } catch (_) { /* no aplica */ } }
}
function listaEnsenar() {
  const l = parecidos(), e = EN.elegido && EN.elegido !== 'preguntar' && !l.some((p) => p.id === EN.elegido) ? EN.prods.find((p) => p.id === EN.elegido) : null;
  if (e) l.unshift(e);
  const op = (v, t, s) => `<label><input type="radio" name="enProd" value="${v}"${EN.elegido === v ? ' checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`;
  $('.ens-lista').innerHTML = (l.map((p) => op(p.id, escapar(p.n), pesos(p.precio) + (p.disponible ? '' : ', agotado'))).join('') || `<p class="sub">${EN.q ? 'Ningún producto coincide.' : 'Escribe arriba el nombre del producto para buscarlo.'}</p>`) + op('preguntar', 'Ninguno: que siempre pregunte cuál', 'Úsalo cuando cada cliente quiera uno distinto');
}
const botonEnsenar = () => { const b = $('[data-enguardar]'); if (b) b.disabled = !(EN.elegido && EN.frase.trim().length > 1); };
function escogerFrase(d) {
  const ya = EN.datos?.lista.find((a) => claveFrase(a.frase) === claveFrase(d.t));
  Object.assign(EN, { frase: d.t, pista: d.pista || '', q: '', elegido: ya ? ya.producto_id || 'preguntar' : '' });
}
async function abrirEnsenar(o) {
  Object.assign(EN, { dudas: [], otras: [], hechas: new Set(), frase: '', id: '', elegido: '', q: '', pista: '', ...o });
  dialogoBot('<p>Cargando tus productos…</p>');
  try {
    const [, r] = await Promise.all([productosEnsenar(BOT.id), cliente.rpc('lo_aprendido')]);
    if (r.error) throw r.error; EN.datos = r.data;
    const primera = EN.dudas[0] || null; if (primera && !EN.id) escogerFrase(primera);
    pintarEnsenar();
  } catch (e) { console.error(e); dialogoBot('<p class="error">No se pudo abrir. Revisa tu internet.</p><div class="botones"><button type="button" class="claro" data-bot="cerrar">Cerrar</button></div>'); }
}
// Del mensaje del bot sale lo que preguntó; de lo que escribió el cliente antes, lo demás que pidió.
function delMensaje(id) {
  const i = E.msgs.findIndex((m) => String(m.id) === id), m = E.msgs[i]; if (!m) return null;
  const parte = (m.texto.split(/Pendientes por confirmar:?\*?/)[1] || '').split(/\n\s*\n/)[0], unicas = new Set();
  const limpia = (t) => t.replace(/\[(audio|foto)\]/g, '').replace(/^[\s•*-]*(\d+|un|una)?\s*(paquetes?|pq|cajas?|cj|unidades?|und|x)?\s+(de\s+)?/i, (x) => /\d|•|\b(un|una)\b/i.test(x) ? '' : x).replace(/\s*\(\d[^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim();
  const nueva = (t) => { const k = claveFrase(t); if (k.length < 2 || t.length > 80 || unicas.has(k)) return false; unicas.add(k); return true; };
  const dudas = parte.split(/\n(?=\s*•)/).map((l) => /^\s*•\s*(.+?)\s*→\s*([\s\S]+)$/.exec(l)).filter(Boolean).map((x) => ({ t: limpia('• ' + x[1]), pista: x[2] })).filter((d) => nueva(d.t));
  let j = i - 1; while (j >= 0 && E.msgs[j].autor !== 'cliente') j--;
  const del = []; for (; j >= 0 && E.msgs[j].autor === 'cliente'; j--) del.unshift(E.msgs[j].texto || '');
  const otras = del.join('\n').split(/\n|,|;|\s+y\s+(?=\d)/).filter((l) => /\p{L}{2}/u.test(l)).map((l) => ({ t: limpia(l) })).filter((d) => d.t.split(' ').length <= 8 && nueva(d.t)).slice(0, 20);
  return { dudas, otras };
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-ensenar],[data-enfrase],[data-enguardar],[data-ennuevo],[data-eneditar],[data-enolvidar],[data-ensi],[data-enno]'); if (!b) return;
  const d = b.dataset;
  if (d.ensenar) return abrirEnsenar(delMensaje(d.ensenar) || {});
  if ('ennuevo' in d) return abrirEnsenar({});
  if (d.enfrase) { escogerFrase((d.enfrase[0] === 'd' ? EN.dudas : EN.otras)[Number(d.enfrase.slice(1))]); return pintarEnsenar(); }
  if (d.eneditar) { const a = EN.datos.lista.find((x) => x.id === d.eneditar); return abrirEnsenar({ id: a.id, frase: a.frase, elegido: a.producto_id || (a.producto ? '' : 'preguntar') }); }
  if (EN.ocupado) return;
  if (d.enolvidar && !d.seguro) { d.seguro = '1'; b.textContent = 'Sí, olvidar'; setTimeout(() => { if (b.isConnected && !b.disabled) { delete d.seguro; b.textContent = 'Olvidar'; } }, 5000); return; }
  EN.ocupado = true; b.disabled = true;
  try {
    const s = d.ensi ?? d.enno, sug = s != null ? EN.datos.sugerencias[Number(s)] : null;
    const r = d.enolvidar ? await cliente.rpc('olvidar', { p_id: d.enolvidar }) : sug ? await cliente.rpc('ensenar', { p_frase: sug.frase, p_producto: sug.producto_id, p_no: d.enno != null })
      : await cliente.rpc('ensenar', { p_frase: EN.frase, p_producto: EN.elegido === 'preguntar' ? null : EN.elegido, ...(EN.id ? { p_id: EN.id } : {}) });
    if (r.error) throw r.error;
    if ('enguardar' in d) {
      EN.hechas.add(claveFrase(EN.frase));
      const falta = EN.dudas.find((x) => !EN.hechas.has(claveFrase(x.t))), dicho = `El bot ya sabe qué es «${escapar(EN.frase)}».`;
      if (falta) { escogerFrase(falta); pintarEnsenar('', dicho + ' Sigue con el otro:'); } else { $('#dlgBot').close(); avisar(`El bot ya sabe qué es «${EN.frase}».`); }
    } else avisar(d.enolvidar ? 'Listo, lo olvidó.' : d.enno != null ? 'No lo volveré a sugerir.' : 'Listo, el bot ya lo sabe.');
    await cargarAprendido();
  } catch (e) { console.error(e); if ('enguardar' in d) pintarEnsenar(fallaEnsenar(e)); else { avisar(fallaEnsenar(e), true); b.disabled = false; } }
  EN.ocupado = false;
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'enFrase') { EN.frase = ev.target.value; if (!EN.q) listaEnsenar(); botonEnsenar(); }
  if (ev.target.id === 'enBuscar') { EN.q = ev.target.value; listaEnsenar(); }
  if (ev.target.id === 'buscaAprendido') { EN.busca = ev.target.value; pintarAprendido(); }
});
document.addEventListener('change', (ev) => { if (ev.target.name === 'enProd') { EN.elegido = ev.target.value; botonEnsenar(); } });

// ---------- Mi agente, «Lo que aprendió» ----------
async function cargarAprendido() {
  if (!$('#zonaAprendido')) return;
  const { data, error } = await cliente.rpc('lo_aprendido');
  if (error || !data) { console.error(error); $('#zonaAprendido').innerHTML = '<p class="error">No se pudo cargar. Revisa tu internet.</p>'; return; }
  EN.datos = data; pintarAprendido();
}
function pintarAprendido() {
  const { lista, sugerencias } = EN.datos, q = claveFrase(EN.busca), l = lista.filter((a) => !q || claveFrase(a.frase + ' ' + (a.producto || '')).includes(q)), malos = lista.filter((a) => a.producto && !a.producto_id).length;
  const foco = document.activeElement?.id === 'buscaAprendido', sel = document.activeElement?.selectionStart;
  $('#zonaAprendido').innerHTML = `${sugerencias.map((s, i) => `<div class="nota sugerencia"><b>¿Le enseño esto al bot?</b><p>${s.veces === s.de ? `${s.veces} clientes` : `${s.veces} de ${s.de} clientes`} que escribieron «${escapar(s.frase)}» querían <b>${escapar(s.producto)}</b>, ${pesos(s.precio)}.</p><div class="botones"><button type="button" data-ensi="${i}">Sí, déjalo así</button><button type="button" class="claro" data-enno="${i}">No</button></div></div>`).join('')}
    ${malos ? `<p class="nota">⚠️ ${malos === 1 ? 'Un producto ya no está' : `${malos} productos ya no están`} en tu catálogo. Mientras escoges otro, el bot vuelve a preguntar.</p>` : ''}
    <button type="button" data-ennuevo style="margin-top:0">Enseñarle algo nuevo</button>
    ${lista.length > 8 ? `<label for="buscaAprendido">Buscar</label><input id="buscaAprendido" type="search" value="${escapar(EN.busca)}">` : ''}
    <div class="aprendidos">${l.map((a) => `<div><div><b>«${escapar(a.frase)}»</b><p class="${a.producto && !a.producto_id ? 'rojo' : 'sub'}">${!a.producto ? 'Siempre pregunta cuál' : !a.producto_id ? `⚠️ ${escapar(a.producto)} ya no está en tu catálogo` : `${escapar(a.producto)}, ${pesos(a.precio)}${a.disponible ? '' : ' (agotado)'}`}</p></div><span><button type="button" class="texto" data-eneditar="${a.id}">Cambiar</button><button type="button" class="texto" data-enolvidar="${a.id}">Olvidar</button></span></div>`).join('') || `<p class="sub">${q ? 'Nada coincide.' : 'Todavía no le has enseñado nada. En un chat, toca «Enseñarle al bot» debajo de una cotización.'}</p>`}</div>
    <details class="guia"><summary>¿Cómo funciona?</summary><ul><li>Le dices qué producto es lo que escriben tus clientes. Desde ahí lo cotiza sin preguntar.</li><li>También sirve para corregirlo cuando cotizó otro producto.</li><li>Si 3 clientes o más escriben lo mismo y casi todos terminan pidiendo el mismo producto, aquí te sale la sugerencia. El bot no aprende nada sin tu permiso.</li><li>Las reglas generales, como los tamaños o las promociones, van en <a href="#instrucciones">Cómo responde</a>.</li></ul></details>`;
  if (foco) { const n = $('#buscaAprendido'); n?.focus(); n?.setSelectionRange(sel, sel); }
}
