const CACHE = 'asistente-wa-v123';
const ARCHIVOS = [
  './',
  './registro.html',
  './panel.html',
  './configuracion.html',
  './estilo.css',
  './comun.js',
  './navidad.js',
  './panel.js',
  './audios.js',
  './voz.js', './adjuntar.js', './envio.js', './compartir.js',
  './voz-admin.js', './voz-frases.js', './voz-saludos.js',
  './funciones.js', './incluye.js',
  './citas.js',
  './cita.html',
  './menu.html',
  './carta.js',
  './mesas.js',
  './qr.js',
  './edicion.js',
  './conexion.js',
  './plantillas.js',
  './inicio.js',
  './varios.js',
  './negocios.js',
  './probar.js',
  './ayuda.js',
  './timbre.js',
  './avisos.js',
  './plan.js',
  './cobro.js',
  './ignorados.js',
  './archivos.js',
  './planilla.js',
  './fotos.js',
  './conector.js', './empleados.js', './aprendido.js', './presencia.js',
  './permiso.html',
  './clave.html',
  './manifest.json',
  './logo-192.png',
  './logo-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((claves) =>
      Promise.all(claves.filter((k) => k !== CACHE && k !== 'compartido').map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Páginas y archivos propios: primero red, si no hay conexión usa la copia guardada.
// Las llamadas a Supabase siempre van a la red; nunca se guardan en caché.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/compartir')) return event.respondWith(guardarCompartido(event.request));
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.mp4')) return; // los videos se piden por partes y no se guardan
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        const copia = resp.clone();
        if (!url.search) caches.open(CACHE).then((c) => c.put(event.request, copia));
        return resp;
      })
      .catch(() => caches.match(event.request))
  );
});

// Lo que llega de la ventana «Compartir» del aparato: se guarda aquí mismo y el panel pregunta a quién enviarlo.
// Para saber por qué no llega un archivo: solo qué campos llegaron, de qué tipo y tamaño. Nunca el nombre ni el contenido.
const forma = (x) => (/^[a-z]:\\/i.test(x) ? '.ruta' : /^file:/i.test(x) ? '.ruta-file' : /^https?:/i.test(x) ? '.enlace' : '') + (/\.([a-z0-9]{1,5})$/i.test(x.trim()) ? '.termina-' + x.trim().split('.').pop().toLowerCase() : '.sin-terminacion') + (/\\Packages\\/i.test(x) ? '.de-paquete' : /\\Temp\\/i.test(x) ? '.temporal' : /\\Downloads\\/i.test(x) ? '.descargas' : ''); // qué clase de texto es, sin decir qué dice
function avisarQueLlego(todo) {
  const que = todo.map(([k, x]) => k + '.' + (typeof x === 'string' ? 'texto.' + x.length + forma(x) : (x.type || 'sin-tipo') + '.' + x.size)).join('_') || 'vacio';
  fetch('https://loolmnaqyvyxkfjlvvja.supabase.co/functions/v1/panel?compartir=' + encodeURIComponent(que.slice(0, 300)) + '&nav=' + (/Edg\//.test(navigator.userAgent) ? 'edge' : 'otro'), { mode: 'no-cors' }).catch(() => {});
}
async function guardarCompartido(pedido) {
  try {
    const f = await pedido.formData(), hora = String(Date.now());
    await caches.delete('compartido'); const caja = await caches.open('compartido');
    const todo = [...f.entries()];
    avisarQueLlego(todo);
    const files = todo.map((x) => x[1]).filter((x) => typeof x !== 'string' && x.size).slice(0, 10); // en cualquier campo que venga
    // Si no llegó ningún archivo, se anota qué llegó (sin el contenido) para poder saber por qué.
    const detalle = files.length ? '' : todo.map(([k, x]) => `${k}: ${typeof x === 'string' ? 'texto de ' + x.length + ' letras' : `${x.type || 'sin tipo'}, ${x.size} bytes`}`).join('; ') || 'vacío';
    for (const [i, x] of files.entries()) await caja.put('compartido/' + i, new Response(x, { headers: { 'content-type': x.type || 'application/octet-stream', 'x-nombre': encodeURIComponent(x.name), 'x-hora': hora } }));
    const texto = [...new Set([f.get('texto'), f.get('enlace'), f.get('archivos')].filter((x) => x && typeof x === 'string'))].join('\n').trim();
    if (texto || detalle) await caja.put('compartido/texto', new Response(texto, { headers: { 'x-texto': '1', 'x-hora': hora, 'x-detalle': encodeURIComponent(detalle) } }));
  } catch (e) { console.error(e); }
  return Response.redirect(new URL('panel.html?compartido=1#chats', self.registration.scope).href, 303);
}

// Timbre: llega aunque el panel esté cerrado.
self.addEventListener('push', (event) => {
  let d = {}; try { d = event.data.json(); } catch (_) { /* sin datos */ }
  event.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    ventanas.forEach((v) => v.postMessage('timbre'));
    const abierto = !d.prueba && ventanas.some((v) => v.visibilityState === 'visible'); // ya está sonando en pantalla
    await self.registration.showNotification(d.titulo || 'Un cliente te necesita', {
      body: d.texto || 'Abre el panel para atenderlo.', icon: 'logo-192.png', tag: d.prueba ? 'timbre-prueba' : d.plan ? 'plan' : d.sistema ? 'sistema' : 'timbre-' + (d.chat || ''), renotify: true, requireInteraction: !d.prueba,
      data: { chat: d.chat || '', plan: !!d.plan, sistema: !!d.sistema, resumen: d.titulo === 'Resumen de hoy' }, ...(abierto ? { silent: true } : { vibrate: [400, 150, 400, 150, 400] })
    });
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { chat, plan, sistema, resumen } = event.notification.data || {}, url = new URL(resumen ? 'panel.html#inicio' : chat ? 'panel.html#chat-' + chat : 'configuracion.html#' + (plan ? 'plan' : sistema ? 'negocios' : 'timbre'), self.registration.scope).href;
  event.waitUntil((async () => {
    const v = (await self.clients.matchAll({ type: 'window' }))[0];
    if (v) { try { await v.focus(); if (await v.navigate(url)) return; } catch (_) { /* se abre otra */ } }
    await self.clients.openWindow(url);
  })());
});
