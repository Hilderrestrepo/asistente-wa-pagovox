// Enviar una plantilla a varios clientes: se escogen, se confirma y salen uno por uno.
const VA = { plantilla: null, sel: new Set(), contactos: [], q: '', valores: {}, enviando: false, parar: false };
const TOPE_VARIOS = 200;
const conContactos = 'contacts' in navigator && typeof navigator.contacts?.select === 'function'; // solo celulares Android
const celularDe = (t) => { const n = String(t || '').replace(/\D/g, '').replace(/^00/, ''); return /^3\d{9}$/.test(n) ? '57' + n : n; };
const vaPlantilla = () => P.lista.find((p) => p.id === VA.plantilla);
const vaUtiles = () => (P.lista || []).filter((p) => p.estado === 'APPROVED' && p.enviable);

// Todos los que se pueden escoger, sin los que no deben recibirla.
function vaGente() {
  const promo = vaPlantilla()?.tipo === 'MARKETING';
  const todos = [...VA.contactos, ...(N.clientes || [])], vistos = new Set(), si = [];
  let fuera = 0;
  for (const c of todos) {
    if (!c.telefono || vistos.has(c.telefono)) continue;
    vistos.add(c.telefono);
    const guardado = (N.clientes || []).find((x) => x.telefono === c.telefono) || c;
    if (N.ignorados?.has(c.telefono) || (promo && guardado.sin_ofertas_en)) { fuera++; VA.sel.delete(c.telefono); continue; }
    si.push(guardado);
  }
  if (promo) si.sort((a, b) => !!b.acepta_ofertas_en - !!a.acepta_ofertas_en); // los que aceptaron, primero
  return { si, fuera };
}
const vaVisibles = () => vaGente().si.filter((c) => coincide(VA.q, [c.nombre], c.telefono));
const vaEscogidos = () => vaGente().si.filter((c) => VA.sel.has(c.telefono));
// [nombre] se cambia por el nombre de cada cliente.
const vaAceptaron = () => (vaPlantilla()?.tipo === 'MARKETING' ? vaGente().si.filter((c) => c.acepta_ofertas_en) : []);
const vaValores = (c) => Object.fromEntries(Object.entries(VA.valores).map(([k, t]) => [k, t.replace(/\[nombre\]/gi, (c?.nombre || '').trim().split(/\s+/)[0] || 'cliente')]));

async function enviarVarios(id) {
  if (!P.lista) await cargarPlantillas();
  if (!P.lista) return avisar(P.error, true);
  if (!vaUtiles().length) return abrirPl('<h2>No tienes plantillas listas</h2><p style="margin-top:10px">Cuando Meta apruebe una plantilla la puedes enviar.</p><div class="botones"><button type="button" class="claro" data-cerrar>Cerrar</button></div>');
  if (!N.clientes) await cargarClientes();
  if (!N.clientes) return avisar(N.error, true);
  Object.assign(VA, { plantilla: id || vaUtiles()[0].id, sel: new Set(), contactos: [], q: '', valores: {}, parar: false });
  abrirPl(`<form id="formVarios" action="javascript:void(0)"><div class="crear"><div><h2>Enviar a varios clientes</h2>
    <label for="vaCual">Plantilla</label><select id="vaCual">${vaUtiles().map((p) => `<option value="${escapar(p.id)}"${p.id === VA.plantilla ? ' selected' : ''}>${escapar(tituloPl(p.nombre))}</option>`).join('')}</select>
    <div id="vaDatos"></div>
    <label for="vaQ">¿A quiénes?</label><input id="vaQ" type="search" placeholder="Buscar por nombre o celular" autocomplete="off">
    <div class="botones"><button type="button" class="claro" data-va="aceptaron" hidden>Marcar los que aceptaron</button><button type="button" class="claro" data-va="todos">Marcar todos</button><button type="button" class="texto" data-va="ninguno">Quitar marcas</button>${conContactos ? '<button type="button" class="claro" data-va="contactos">Contactos del celular</button>' : ''}</div>
    <div id="vaLista" class="va-lista"></div><p class="sub" id="vaFuera"></p></div>
    <aside><h3>Así le llega al cliente</h3><div id="vaVista"></div></aside></div>
    <p class="sub" style="margin-top:14px">Escríbeles solo a clientes que te dieron permiso. <span id="vaCosto"></span></p><p id="errorPl" class="mensaje error" role="alert"></p>
    <div class="botones fijos"><button type="submit" id="vaEnviar">Enviar</button><button type="button" class="claro" data-cerrar>Cancelar</button></div></form>`, true);
  vaDatos();
}
function vaDatos() {
  const p = vaPlantilla();
  VA.valores = Object.fromEntries(p.variables.map((v) => [v, '']));
  // En una oferta salen marcados los que aceptaron: es una sugerencia, se puede cambiar.
  if (!VA.sel.size) vaAceptaron().slice(0, TOPE_VARIOS).forEach((c) => VA.sel.add(c.telefono));
  $('#vaDatos').innerHTML = p.variables.map((v) => `<label for="va_${escapar(v)}">${/^\d+$/.test(v) ? 'Dato ' + v : escapar(tituloPl(v))}</label><input id="va_${escapar(v)}" data-vadato="${escapar(v)}" maxlength="300" autocomplete="off">`).join('')
    + (p.variables.length ? '<p class="sub">Si escribes <b>[nombre]</b>, cada cliente recibe su nombre.</p>' : '');
  vaLista();
}
function vaLista() {
  const l = vaVisibles(), { fuera } = vaGente();
  $('#vaLista').innerHTML = l.slice(0, 300).map((c) => `<label class="va-fila"><input type="checkbox" data-vatel="${escapar(c.telefono)}"${VA.sel.has(c.telefono) ? ' checked' : ''}><span><b>${escapar(c.nombre || 'Sin nombre')}</b><small>${telBonito(c.telefono)}${c.acepta_ofertas_en ? ' · Aceptó ofertas' : ''}</small></span></label>`).join('')
    || '<p class="sub">No hay clientes con esa búsqueda.</p>';
  if (l.length > 300) $('#vaLista').insertAdjacentHTML('beforeend', `<p class="sub">Se ven 300 de ${l.length}. Busca por nombre para ver los demás.</p>`);
  $('#vaFuera').textContent = !fuera ? '' : fuera === 1 ? '1 no sale porque el bot no le contesta o pidió no recibir ofertas.' : `${fuera} no salen porque el bot no les contesta o pidieron no recibir ofertas.`;
  const n = vaAceptaron().length, b = document.querySelector('[data-va="aceptaron"]');
  if (b) { b.hidden = !n; b.textContent = `Marcar los que aceptaron (${n})`; }
  vaPie();
}
function vaPie() {
  const p = vaPlantilla(), n = VA.sel.size, b = $('#vaEnviar');
  if (b) { delete b.dataset.seguro; b.textContent = n ? `Enviar a ${n}` : 'Enviar'; }
  const uno = U?.precios ? costoPl(p.tipo) : 0;
  $('#vaCosto').innerHTML = !n ? '' : uno ? `Meta te cobra cerca de <b>${enCop(uno * n)}</b> por ${n === 1 ? 'este envío' : 'estos ' + n + ' envíos'}.` : 'Meta cobra cada envío.';
  $('#vaVista').innerHTML = celular(p, vaValores(vaEscogidos()[0]));
}
async function vaContactos() {
  let r;
  try { r = await navigator.contacts.select(['name', 'tel'], { multiple: true }); } catch (e) { console.error(e); return errorPl('No se pudieron abrir los contactos.'); }
  let malos = 0;
  for (const x of r || []) {
    const telefono = celularDe(x.tel?.[0]);
    if (!/^\d{8,15}$/.test(telefono)) { malos++; continue; }
    if (!(N.clientes || []).some((c) => c.telefono === telefono) && !VA.contactos.some((c) => c.telefono === telefono)) VA.contactos.push({ telefono, nombre: (x.name?.[0] || '').slice(0, 80) });
    VA.sel.add(telefono);
  }
  vaLista();
  if (malos) errorPl(malos === 1 ? 'Un contacto no tiene un celular válido.' : `${malos} contactos no tienen un celular válido.`);
}
async function vaMandar() {
  const p = vaPlantilla(), gente = vaEscogidos(), mal = [];
  let bien = 0, hechos = 0, seguidos = 0, ultimoError = '', corte = '';
  VA.enviando = true; VA.parar = false;
  ventana.innerHTML = `<h2>Enviando…</h2><p style="margin-top:10px" id="vaVan" role="status"></p><p class="sub">No cierres el panel hasta que termine.</p><div class="botones"><button type="button" class="claro" data-va="parar">Detener</button></div>`;
  const van = () => { const m = $('#vaVan'); if (m) m.textContent = `${hechos} de ${gente.length}`; };
  for (const c of gente) {
    if (VA.parar) break;
    van();
    try {
      await servidorPl({ accion: 'enviar', varios: true, nombre: p.nombre, idioma: p.idioma, valores: vaValores(c), ...(c.id ? { cliente_id: c.id } : { telefono: c.telefono, cliente: c.nombre }) });
      bien++; seguidos = 0;
    } catch (e) {
      console.error(e);
      const motivo = e.amable || 'No hubo respuesta. Revisa su chat antes de repetir.';
      mal.push([c, motivo]);
      seguidos = motivo === ultimoError ? seguidos + 1 : 1; ultimoError = motivo;
    }
    hechos++; van();
    // Si fallan tres seguidos por lo mismo, el problema no es del cliente: no se sigue.
    if (seguidos >= 3 && hechos < gente.length) { corte = `Se detuvo porque tres seguidos fallaron: ${ultimoError}`; break; }
  }
  VA.enviando = false;
  const faltan = gente.length - hechos;
  ventana.innerHTML = `<h2>${bien === 1 ? 'Se envió a 1 cliente' : `Se envió a ${bien} clientes`}</h2>${corte ? `<p class="error" style="margin-top:10px">${escapar(corte)}</p>` : ''}${faltan ? `<p style="margin-top:10px">Quedaron sin enviar ${faltan}.</p>` : ''}
    ${mal.length ? `<p style="margin-top:10px">No salieron:</p><div class="va-lista">${mal.map(([c, m]) => `<p><b>${escapar(c.nombre || telBonito(c.telefono))}</b><br><small class="sub">${escapar(m)}</small></p>`).join('')}</div>` : ''}
    <div class="botones"><button type="button" data-cerrar>Cerrar</button></div>`;
  cargarUso(); try { await traer(); await cargarClientes(); } catch (e) { console.error(e); }
}

ventana.addEventListener('cancel', (e) => { if (VA.enviando) e.preventDefault(); });
addEventListener('beforeunload', (e) => { if (VA.enviando) e.preventDefault(); });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if ('plvarios' in b.dataset) return void enviarVarios(b.dataset.plvarios);
  const q = b.dataset.va; if (!q) return;
  if (q === 'todos') { vaVisibles().forEach((c) => VA.sel.add(c.telefono)); vaLista(); }
  if (q === 'aceptaron') { vaAceptaron().forEach((c) => VA.sel.add(c.telefono)); vaLista(); }
  if (q === 'ninguno') { VA.sel.clear(); vaLista(); }
  if (q === 'contactos') vaContactos();
  if (q === 'parar') { VA.parar = true; b.disabled = true; b.textContent = 'Deteniendo…'; }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'vaQ') { VA.q = ev.target.value; vaLista(); }
  if (ev.target.dataset?.vadato) { VA.valores[ev.target.dataset.vadato] = ev.target.value; errorPl(''); $('#vaVista').innerHTML = celular(vaPlantilla(), vaValores(vaEscogidos()[0])); }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'vaCual') { VA.plantilla = ev.target.value; vaDatos(); }
  const tel = ev.target.dataset?.vatel; if (tel) { ev.target.checked ? VA.sel.add(tel) : VA.sel.delete(tel); errorPl(''); vaPie(); }
});
document.addEventListener('submit', (ev) => {
  if (ev.target.id !== 'formVarios') return; ev.preventDefault();
  const b = $('#vaEnviar');
  if (!VA.sel.size) return errorPl('Marca a quiénes se la envías.');
  if (VA.sel.size > TOPE_VARIOS) return errorPl(`Máximo ${TOPE_VARIOS} por envío. Quita ${VA.sel.size - TOPE_VARIOS}.`);
  if (Object.values(VA.valores).some((x) => !x.trim())) return errorPl('Llena todos los datos del mensaje.');
  if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = `Sí, enviar a ${VA.sel.size}`; return; }
  vaMandar();
});
