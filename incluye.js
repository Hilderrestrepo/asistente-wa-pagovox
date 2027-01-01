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
// Cómo se le cuenta al público cada función con interruptor. Una función nueva sin frase sale con su nombre.
const FRASES = {
  saludo: 'Saludo con el nombre del cliente', citas: 'Agenda de citas', menu: 'Menú con enlace y QR', resumen: 'Resumen de cada día',
  botones: 'Botones y listas para que el cliente escoja sin escribir', pagovox: 'Confirma solo los comprobantes cuando la plata entra',
  avisos: 'Le avisa al cliente: alistado, enviado o entregado', empleados: 'Varios empleados, cada uno con su código',
  manana: 'Cada mañana te muestra quiénes escribieron mientras estabas cerrado, para que los atiendas', conector: 'Conexión con tu Claude o ChatGPT',
};
const frase = (f) => FRASES[f.clave] || f.nombre;
// En Pro, lo que ya trae el Básico va resumido en una sola línea.
function frasesDe(planes, plan) {
  const l = planes[plan] || [], basico = planes.basico || [], tiene = new Set(l.map((f) => f.clave));
  if (plan !== 'pro' || !basico.length || !basico.every((f) => tiene.has(f.clave))) return l.map(frase);
  const ya = new Set(basico.map((f) => f.clave));
  return [`Todo lo del Básico: ${basico.map((f) => f.nombre.charAt(0).toLowerCase() + f.nombre.slice(1)).join(', ')}`, ...l.filter((f) => !ya.has(f.clave)).map(frase)];
}
