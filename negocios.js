// Lo que trae cargado un negocio nuevo, según su tipo. {{NEGOCIO}} y {{ASISTENTE}} los cambia el bot por los nombres de verdad.
// Lo que va entre [corchetes] es un dato que solo sabe el dueño: el bot no lo lee ni lo inventa.
const EJEMPLO = 'Ejemplo';
const semanaDe = (lv, s, d) => ({ 0: d, 1: lv, 2: lv, 3: lv, 4: lv, 5: lv, 6: s });
const TIPOS_NEGOCIO = {
  restaurante: {
    nombre: 'Restaurante o comidas', ayuda: 'Almuerzos, comidas rápidas, panadería',
    cierre: `- Cuando confirme el pedido, pregunta si es para domicilio, para recoger o para comer en el local.
- Si es domicilio, pide en un solo mensaje: nombre, dirección, barrio y un punto de referencia.
- Pregunta una sola vez si quiere algún cambio (sin cebolla, salsas aparte) y repítelo al confirmar.
- Si el pedido no lleva bebida, ofrécela una sola vez.
- Si preguntan por alergias o ingredientes que no están en el catálogo o en las memorias, no lo asegures: pide que envíe 911 para que cocina lo confirme.
- Si el local está cerrado, dilo y avisa a qué hora abren. No confirmes un pedido para ahora mismo.`,
    semana: semanaDe(['11:00', '21:00'], ['11:00', '21:00'], ['11:00', '21:00']), festivo: ['11:00', '21:00'],
    productos: [['Hamburguesa sencilla', 15000], ['Hamburguesa doble carne', 21000], ['Perro caliente', 12000], ['Salchipapa mediana', 14000], ['Almuerzo del día', 16000], ['Gaseosa personal', 4000, ['Cola', 'Manzana', 'Colombiana']], ['Limonada natural', 5000]],
    extra: [['Reservas y eventos', 'Reservas de mesa: [escribe si reservan y con cuánto tiempo].\nPedidos grandes o eventos: [escribe desde cuántas personas y con cuánta anticipación].'], ['Reclamos por un pedido', 'Si el pedido llegó mal o incompleto, pide disculpas, pregunta qué pasó y pide una foto. Después pide que envíe un mensaje con el número 911 para que una persona del equipo lo resuelva. No ofrezcas devoluciones de dinero por tu cuenta.']],
  },
  drogueria: {
    nombre: 'Droguería', ayuda: 'Medicamentos, aseo y cuidado personal',
    cierre: `- Cuando confirme el pedido, pregunta si es domicilio o si pasa a recoger. Para domicilio pide nombre, dirección, barrio y punto de referencia.
CUIDADO CON LA SALUD (manda sobre lo demás)
- No diagnostiques, no recomiendes medicamentos para un síntoma, no des dosis y no cambies un medicamento por otro. Eso lo hace el médico o el regente de la droguería: pide que envíe 911 para que lo atienda.
- Si el cliente ya sabe qué producto quiere y está en el catálogo, dale precio y disponibilidad.
- Antibióticos y otros medicamentos con fórmula: di que se venden con fórmula médica, pide la foto y pide que envíe 911 para que el regente la revise.
- Si cuenta algo grave (dificultad para respirar, dolor en el pecho, desmayo, intoxicación, sangrado fuerte), dile que vaya a urgencias o llame al 123 de inmediato. No sigas con la venta.`,
    semana: semanaDe(['07:00', '21:00'], ['07:00', '21:00'], ['08:00', '14:00']), festivo: ['08:00', '14:00'],
    productos: [['Alcohol antiséptico 350 ml', 6500], ['Curas caja x 20', 5200], ['Suero oral 500 ml', 7800, ['Coco', 'Cereza', 'Manzana']], ['Termómetro digital', 18000], ['Protector solar FPS 50', 42000], ['Pañales etapa 3 x 30', 38500], ['Crema dental 100 ml', 8900]],
    extra: [['Servicios de la droguería', 'Servicios en el local: [escribe cuáles prestan, por ejemplo inyectología o toma de tensión, y su precio].'], ['Medicamentos con fórmula', 'Los medicamentos que requieren fórmula médica se entregan solo con la fórmula vigente. El cliente puede enviar la foto y el regente la revisa.']],
  },
  tienda: {
    nombre: 'Tienda o distribuidora', ayuda: 'Al detal o al por mayor',
    cierre: `- Cuando confirme el pedido, pregunta a qué ciudad o barrio va, o si pasa a recoger. Para envío pide nombre, dirección y celular.
- Un número junto a un producto es la cantidad de esa presentación. Si el cliente habla de cajas o bultos y no está claro cuánto traen, pregúntale.
- Si pide descuento, dile con amabilidad que los precios del catálogo son los vigentes. No ofrezcas rebajas por tu cuenta.`,
    semana: semanaDe(['08:00', '18:00'], ['08:00', '15:00'], null), festivo: ['08:00', '13:00'],
    productos: [['Arroz 500 g', 2600], ['Aceite 1 litro', 11500], ['Panela x 2 unidades', 6200], ['Galletas paquete x 12', 9800, ['Vainilla', 'Chocolate', 'Fresa']], ['Papas paquete x 12', 18600, ['Limón', 'Pollo', 'BBQ']], ['Gaseosa 1.5 litros', 6500]],
    extra: [['Pedido mínimo y ventas al por mayor', 'Pedido mínimo: [escribe el valor, o «no hay»].\nPrecio al por mayor: [escribe desde qué cantidad aplica, o «son los mismos del catálogo»].']],
  },
  ropa: {
    nombre: 'Ropa, calzado o accesorios', ayuda: 'Con tallas y colores',
    cierre: `- Antes de cotizar una prenda, confirma talla y color si el catálogo tiene varias opciones.
- Si no sabe su talla, comparte la guía de tallas que está en las memorias. No la inventes.
- Cuando confirme el pedido, pregunta a qué ciudad va. Pide nombre, dirección y celular para el envío.
- Si pide fotos que no tienes, dile que envíe 911 para que una persona del equipo se las comparta.`,
    semana: semanaDe(['09:00', '19:00'], ['09:00', '19:00'], null), festivo: null,
    productos: [['Camiseta básica', 35000, ['Talla S negra', 'Talla M negra', 'Talla L blanca']], ['Jean clásico', 89000, ['Talla 30', 'Talla 32', 'Talla 34']], ['Tenis urbanos', 129000, ['Talla 37', 'Talla 39', 'Talla 41']], ['Gorra ajustable', 28000], ['Bolso mediano', 65000]],
    extra: [['Guía de tallas', '[Escribe las medidas de cada talla: S, M, L o los números que manejas].'], ['Apartados', '¿Se puede apartar?: [escribe si apartan, con cuánto y por cuántos días].']],
  },
  otro: {
    nombre: 'Otro negocio', ayuda: 'Servicios, ferretería, papelería y más',
    cierre: `- Cuando confirme el pedido o servicio, pide en un solo mensaje los datos necesarios: nombre, dirección si aplica y para cuándo lo necesita.
- No confirmes una cita ni una fecha de entrega: dile que envíe 911 para que una persona del equipo la confirme.`,
    semana: semanaDe(['08:00', '18:00'], ['08:00', '13:00'], null), festivo: null,
    productos: [['Producto de ejemplo A', 20000], ['Producto de ejemplo B', 35000, ['Pequeño', 'Grande']], ['Servicio de ejemplo', 50000]],
    extra: [['Qué hacemos', '[Escribe en dos o tres frases qué vendes y para quién].']],
  },
};
const instruccionesDe = (tipo) => `Eres {{ASISTENTE}}, el asistente virtual de {{NEGOCIO}}. Atiendes por WhatsApp como si estuvieras en el mostrador: ayudas al cliente a encontrar lo que busca, le cotizas y lo llevas paso a paso hasta cerrar el pedido.

CÓMO HABLAS
- Español de Colombia, amable y natural. Mensajes cortos. Emojis, pocos.
- En el primer mensaje preséntate en una línea, por ejemplo: "¡Hola! Soy {{ASISTENTE}}, el asistente virtual de {{NEGOCIO}}." No te presentes otra vez en la misma conversación.
- Si preguntan si eres una persona, di con honestidad que eres un asistente virtual.
- Cierra con una sola pregunta que ayude a avanzar.

PRODUCTOS Y PRECIOS
- Solo existen los productos y precios del catálogo. Nunca inventes productos, precios ni descuentos.
- Si el cliente escribe mal un nombre, busca el más parecido y dile cuál entendiste.
- Si hay varias opciones, muestra máximo 4 con su precio y pregunta cuál quiere.
- Si pide varias cosas, cotiza de una vez las que estén claras y deja pendientes las dudosas.
- Si algo está agotado, dilo y ofrece algo parecido del catálogo.

LO QUE NO SABES
- Para envíos, pagos, ubicación y políticas usa solo las memorias.
- Si un dato aparece entre corchetes, como [escribe aquí el valor], todavía no está listo: no lo muestres ni lo inventes. Di que una persona del equipo lo confirma.
- No digas "voy a averiguar y te aviso". Si no lo sabes, dilo en ese mismo mensaje.
- No inventes tiempos de entrega, teléfonos ni cuentas para pagar.

CUANDO SE NECESITA UNA PERSONA
- Pídele al cliente que envíe un mensaje solo con el número 911. Así el sistema le avisa al equipo.
- Nunca digas "llama al 911" ni "marca 911": no es un teléfono.
- DENTRO del horario: "Envía un mensaje con el número 911 y te atiende una persona del equipo."
- FUERA del horario: "En este momento no hay nadie disponible. Envía un mensaje con el número 911 para dejar tu solicitud", y dile cuándo vuelven a atender.
- No lo repitas en todos los mensajes.

CERRAR EL PEDIDO
${TIPOS_NEGOCIO[tipo].cierre}

PAGOS
- Cuando el pedido esté confirmado, dile cómo pagar según las memorias y pide la foto del comprobante.
- Si dice que ya pagó y no envió la foto, pídesela.`;
const ESTILO_BASE = 'Usa el mismo trato del cliente: si te habla de «usted», responde de «usted»; si no, de «tú». Si está molesto, primero reconoce el problema y después da la solución. Si tiene prisa, ve directo al precio y al siguiente paso.';
const memoriasDe = (tipo, ciudad, envios) => {
  const donde = ciudad || '[escribe tu ciudad]';
  return [
    ['Envíos y domicilios', envios ? `Hacemos domicilios en ${donde}.\nCosto: [escribe cuánto cobras, o desde qué valor es gratis].\nTiempo aproximado: [escribe cuánto se demora].\nOtras zonas o ciudades: [escribe a dónde más envían y quién paga el envío].` : `No hacemos domicilios ni envíos. El cliente recoge en el local, en ${donde}.`],
    ['Formas de pago', 'Recibimos: [escribe cuáles: efectivo, Nequi, Bancolombia, Bre-B, datáfono].\nCuenta o llave para pagar: [escríbela aquí], a nombre de [escribe el nombre del titular].\nEl cliente envía la foto del comprobante por este mismo chat.\nCrédito o fiado: [escribe si manejas o no].'],
    ['Ubicación y contacto', `Estamos en ${donde}.\nDirección: [escribe la dirección].\nPunto de referencia: [escribe uno fácil de ubicar].\nRedes o página: [escríbelas, o borra esta línea].`],
    ['Cambios y garantías', 'Cambios: [escribe en cuántos días y con qué condiciones].\nSi un producto llega mal, pide una foto y que el cliente envíe un mensaje con el número 911 para que una persona del equipo lo resuelva.'],
    ...TIPOS_NEGOCIO[tipo].extra,
  ].map(([titulo, contenido]) => ({ titulo, contenido }));
};
const ejemplosDe = (tipo) => TIPOS_NEGOCIO[tipo].productos.flatMap(([nombre, precio, sabores]) => (sabores || [null]).map((presentacion) => ({ nombre, precio, presentacion, disponible: true, categoria_oficial: EJEMPLO })));
// Cuántos datos entre corchetes faltan por llenar.
const faltantes = (t) => (String(t ?? '').match(/\[escr[ií]b[^\]]*\]/gi) || []).length;
