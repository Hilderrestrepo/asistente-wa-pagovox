// Lo que traen todos los planes (no lleva interruptor). Lo usan la página pública, el pago, «Mi plan» y la tabla del administrador.
const TODOS_PLANES = [
  'Contesta de día y de noche, con tu horario y vacaciones',
  'Entiende notas de voz',
  'Lee fotos, como la lista del pedido',
  'Hace cotizaciones y suma exacto con tus precios',
  'Lee los comprobantes de pago y te los anota',
  'Envía fotos de productos, videos y PDF',
  'Vuelve a escribir al cliente que cotizó y no contestó',
  'Aprende de tus correcciones',
  'Te suena el aviso cuando piden una persona',
  'Tomas el chat cuando quieras y sigues usando tu WhatsApp',
  'Envía plantillas a varios clientes (Meta las cobra aparte)',
  'Lleva inventario y carga productos desde Excel',
  'Frenos contra otros bots',
  'Chat de prueba antes de conectar',
  'Sirve en celular y computador',
];
// Son frases fijas de arriba, sin nada escrito por usuarios.
const listaTodos = (titulo = 'En todos los planes') => `<div class="todos"><b>${titulo}:</b>${TODOS_PLANES.map((t) => `<span>✓ ${t}</span>`).join('')}</div>`;
