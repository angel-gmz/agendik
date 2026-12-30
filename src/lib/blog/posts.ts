export type BlogCover = "messages" | "calendar" | "price" | "calculator";

/** El texto admite **negritas** y [enlaces](/ruta). */
export type BlogBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "template"; title: string; text: string }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "note"; text: string };

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  category: string;
  cover: BlogCover;
  /** YYYY-MM-DD, hora de Ciudad de México. El artículo aparece solo al llegar esta fecha. */
  date: string;
  blocks: BlogBlock[];
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "mensaje-de-ausencia-whatsapp-business",
    title: "10 mensajes de ausencia para WhatsApp Business, listos para copiar",
    description:
      "Copia un mensaje de ausencia para tu consultorio, estética, inmobiliaria o despacho, y aprende a activarlo en WhatsApp Business paso a paso.",
    category: "WhatsApp",
    cover: "messages",
    date: "2027-01-07",
    blocks: [
      {
        type: "p",
        text: "Un buen mensaje de ausencia hace tres cosas: avisa que ya cerraste, dice cuándo vas a contestar y le da al cliente algo que hacer mientras tanto. Aquí tienes 10 para copiar. Cambia lo que está entre corchetes por tus datos.",
      },
      { type: "h2", text: "Mensajes para cualquier negocio" },
      {
        type: "template",
        title: "1. Fuera de horario",
        text: "¡Hola! Gracias por escribir a [negocio]. Ya cerramos por hoy. Te contestamos mañana a partir de las [hora]. Si quieres una cita, déjanos tu nombre, el servicio y el día que prefieres.",
      },
      {
        type: "template",
        title: "2. Con enlace para agendar",
        text: "¡Hola! Ahorita no estamos, pero puedes ver precios y apartar tu cita aquí: [enlace]. Si prefieres hablar con una persona, te contestamos a partir de las [hora].",
      },
      {
        type: "template",
        title: "3. Fin de semana",
        text: "¡Hola! Descansamos sábado y domingo. Te contestamos el lunes a partir de las [hora]. Cuéntanos qué necesitas para tenerte una respuesta lista.",
      },
      {
        type: "template",
        title: "4. Día festivo o vacaciones",
        text: "¡Hola! Estamos cerrados del [fecha] al [fecha]. Regresamos el [día] a las [hora]. Déjanos tu mensaje y te contestamos en orden de llegada.",
      },
      {
        type: "template",
        title: "5. Cuando estás con un cliente",
        text: "¡Hola! En este momento estoy atendiendo a otra persona. Te contesto antes de las [hora]. Si es para una cita, dime qué día y horario te quedan mejor.",
      },
      { type: "h2", text: "Mensajes por tipo de negocio" },
      {
        type: "template",
        title: "6. Consultorio dental o médico",
        text: "¡Hola! Gracias por escribir a [consultorio]. Abrimos mañana a las [hora]. Para una cita, déjanos tu nombre y el motivo de la consulta. Si es una urgencia, llama al 911 o acude al servicio de urgencias más cercano.",
      },
      {
        type: "template",
        title: "7. Psicología o terapia",
        text: "Hola, gracias por escribir. Contesto mensajes de [hora] a [hora]. Si quieres agendar una sesión, dime qué días puedes y si la prefieres presencial o en línea. Si estás en una emergencia, llama al 911.",
      },
      {
        type: "template",
        title: "8. Estética, barbería o spa",
        text: "¡Hola! Ya cerramos, pero queremos verte pronto. Dinos qué servicio buscas, qué día y a qué hora, y mañana a las [hora] te confirmamos el espacio.",
      },
      {
        type: "template",
        title: "9. Inmobiliaria",
        text: "¡Hola! Gracias por tu interés. Déjanos la propiedad que te gustó, si buscas comprar o rentar y qué día podrías visitarla. Un asesor te escribe mañana a partir de las [hora].",
      },
      {
        type: "template",
        title: "10. Contadores, abogados y consultores",
        text: "Hola, gracias por escribir a [despacho]. Atendemos de lunes a viernes de [hora] a [hora]. Cuéntanos en una línea qué necesitas y te proponemos un horario para una llamada.",
      },
      { type: "h2", text: "Cómo activarlo en WhatsApp Business" },
      {
        type: "list",
        ordered: true,
        items: [
          "Abre WhatsApp Business y entra a **Herramientas**. En algunos teléfonos está dentro de Ajustes, como Herramientas para la empresa.",
          "Toca **Mensaje de ausencia** y activa el envío.",
          "Pega tu mensaje.",
          "En el horario, elige si se envía siempre, en un horario personalizado o fuera de tu horario comercial. Esta última opción aparece si ya pusiste tu horario en el perfil de empresa.",
          "Elige quién lo recibe y guarda.",
        ],
      },
      {
        type: "p",
        text: "Tu teléfono necesita estar conectado a internet para enviarlo. Los nombres pueden cambiar un poco según tu versión; la [ayuda oficial de WhatsApp](https://faq.whatsapp.com/2565868990219715/?locale=es_LA) tiene los pasos actualizados.",
      },
      { type: "h2", text: "Lo que un mensaje de ausencia no puede hacer" },
      {
        type: "p",
        text: "Avisa que no estás, pero no contesta cuánto cuesta ni qué horarios tienes libres. El cliente todavía tiene que esperarte. Por eso conviene incluir un enlace donde pueda resolver su duda en ese momento, como en el ejemplo 2.",
      },
      {
        type: "p",
        text: "Ese enlace puede ser tu lista de precios, un formulario o un asistente como Atendik, que responde con tus precios y agenda en los horarios libres. Puedes [probarlo en la demo](/chat/clinica-demo) como si fueras un paciente.",
      },
    ],
  },
  {
    slug: "como-reducir-citas-perdidas",
    title: "Cómo reducir las citas perdidas con 5 cambios sencillos",
    description:
      "Qué hacer para que menos clientes falten a su cita: recordatorios, confirmaciones y políticas claras, con mensajes listos para copiar.",
    category: "Agenda",
    cover: "calendar",
    date: "2027-01-14",
    blocks: [
      {
        type: "p",
        text: "Cuando alguien no llega a su cita, pierdes ese ingreso y también el espacio que pudo usar otra persona. No vas a evitarlo siempre, pero estos cinco cambios ayudan y puedes empezar hoy.",
      },
      { type: "h2", text: "1. Confirma por escrito al momento de agendar" },
      {
        type: "p",
        text: "Si la cita se acuerda de palabra, es fácil olvidar el día o la hora. Manda siempre un mensaje con todos los datos.",
      },
      {
        type: "template",
        title: "Confirmación",
        text: "¡Listo, [nombre]! Tu cita de [servicio] es el [día y fecha] a las [hora] en [dirección]. Si necesitas cambiarla, avísanos por aquí.",
      },
      { type: "h2", text: "2. Manda un recordatorio un día antes" },
      {
        type: "p",
        text: "Un día de anticipación le da tiempo al cliente de organizarse, y a ti de ofrecer el espacio si cancela. Pide una respuesta concreta, no solo avises.",
      },
      {
        type: "template",
        title: "Recordatorio",
        text: "Hola, [nombre]. Te esperamos mañana [fecha] a las [hora] para tu [servicio]. ¿Nos confirmas con un \"sí\"? Si no puedes venir, dinos y buscamos otro horario.",
      },
      { type: "h2", text: "3. Haz que cambiar la cita sea fácil" },
      {
        type: "p",
        text: "A muchas personas les da pena cancelar y prefieren no contestar. Si tu mensaje deja claro que pueden cambiar de horario sin problema, es más probable que avisen a tiempo.",
      },
      { type: "h2", text: "4. Pon una regla clara y dila antes" },
      {
        type: "p",
        text: "Decide con cuántas horas de anticipación se puede cambiar una cita, cuántos minutos de tolerancia das y si pides anticipo. Compártelo cuando agendas, no cuando ya hubo un problema.",
      },
      {
        type: "template",
        title: "Política de citas",
        text: "Puedes cambiar o cancelar tu cita hasta [horas] horas antes. Tenemos [minutos] minutos de tolerancia para respetar el horario de los demás clientes. ¡Gracias por tu comprensión!",
      },
      {
        type: "note",
        text: "El anticipo funciona mejor en servicios largos o de precio alto. Si lo pides, explica por escrito cuándo se devuelve y cuándo no.",
      },
      { type: "h2", text: "5. Ten una lista de espera" },
      {
        type: "p",
        text: "Cuando alguien quiera un horario ocupado, pregúntale si le avisas en caso de que se libere. Así, una cancelación puede convertirse en otra cita.",
      },
      {
        type: "template",
        title: "Se liberó un espacio",
        text: "Hola, [nombre]. Se liberó un espacio para [servicio] el [día] a las [hora]. ¿Lo quieres? Te lo aparto si me contestas antes de las [hora].",
      },
      { type: "h2", text: "Mide si está funcionando" },
      {
        type: "p",
        text: "Durante cuatro semanas, anota cuántas citas agendaste y a cuántas no llegaron sin avisar. Divide las faltas entre el total y multiplica por 100. Si agendaste 40 y faltaron 6, tu porcentaje es 15%. Haz un cambio a la vez para saber cuál te ayudó.",
      },
      { type: "h2", text: "Si no tienes tiempo de hacerlo a mano" },
      {
        type: "p",
        text: "Atendik confirma la cita en el mismo chat, la guarda en tu agenda y permite que el cliente la cambie o cancele sin llamarte. También puede enviar recordatorios. [Conoce los planes](/#precios) o [prueba la demo](/chat/clinica-demo).",
      },
    ],
  },
  {
    slug: "que-responder-cuando-preguntan-precio",
    title: "Qué responder cuando un cliente solo pregunta “¿precio?”",
    description:
      "Cómo contestar precios por WhatsApp e Instagram sin perder al cliente: una fórmula de tres pasos y ejemplos para distintos negocios.",
    category: "Ventas",
    cover: "price",
    date: "2027-01-21",
    blocks: [
      {
        type: "p",
        text: "Quien pregunta el precio ya está interesado. El problema suele estar en la respuesta: solo un número, un “te mando inbox” o tres preguntas antes de contestar. Esta fórmula resuelve la duda y lleva la plática hacia una cita.",
      },
      { type: "h2", text: "La fórmula: precio, qué incluye y siguiente paso" },
      {
        type: "list",
        ordered: true,
        items: [
          "**Da el precio.** Si varía, di desde cuánto empieza y de qué depende.",
          "**Explica qué incluye.** Una línea basta: duración, materiales o lo que recibe.",
          "**Ofrece dos horarios.** Es más fácil elegir entre dos opciones que contestar “¿cuándo puedes?”.",
        ],
      },
      { type: "h2", text: "Antes y después" },
      {
        type: "table",
        head: ["Negocio", "Se enfría", "Avanza"],
        rows: [
          [
            "Dentista",
            "$850",
            "La limpieza cuesta $850 y dura 45 minutos. Incluye revisión. Tengo mañana a las 11:00 o el jueves a las 5:00, ¿cuál te queda mejor?",
          ],
          [
            "Estética",
            "Depende del largo",
            "El tinte va desde $900 y sube según el largo. Mándame una foto y te doy el precio exacto. Tengo espacio el viernes a las 12:00 o a las 4:00.",
          ],
          [
            "Inmobiliaria",
            "Te mando inbox",
            "La renta es de $14,000 al mes con un mes de depósito. Puedes visitarlo el sábado a las 10:00 o a la 1:00, ¿cuál te aparto?",
          ],
          [
            "Contador",
            "Hay que verlo",
            "La declaración mensual va desde $700, según tus movimientos. En una llamada de 15 minutos te doy el precio final. ¿Hoy a las 6:00 o mañana a las 9:00?",
          ],
        ],
      },
      {
        type: "note",
        text: "Los precios de la tabla son ejemplos inventados. Usa los tuyos.",
      },
      { type: "h2", text: "¿Y si prefieres no dar el precio por mensaje?" },
      {
        type: "p",
        text: "Hay servicios que necesitan una valoración. En ese caso explica por qué y da un rango, para que la persona sepa si está dentro de su presupuesto.",
      },
      {
        type: "template",
        title: "Cuando hace falta una valoración",
        text: "El precio depende de [motivo], por eso primero hacemos una valoración de [minutos] minutos que cuesta [precio]. Como referencia, la mayoría de los casos queda entre [mínimo] y [máximo]. ¿Te queda bien el [día] a las [hora]?",
      },
      { type: "h2", text: "Cuando ya no contestan" },
      {
        type: "p",
        text: "Escribe una sola vez más, uno o dos días después. Que sea útil y fácil de contestar, sin reclamar.",
      },
      {
        type: "template",
        title: "Seguimiento",
        text: "Hola, [nombre]. ¿Te quedó alguna duda sobre [servicio]? Esta semana todavía tengo espacio el [día] a las [hora]. Si ya no lo necesitas, no te preocupes.",
      },
      { type: "h2", text: "Guarda tus respuestas" },
      {
        type: "p",
        text: "Escribe la respuesta de tus cinco servicios más pedidos y guárdalas como respuestas rápidas en WhatsApp Business. Así contestas en segundos y siempre igual, aunque responda otra persona.",
      },
      {
        type: "p",
        text: "Si te escriben cuando ya cerraste, Atendik puede contestar con tus precios y ofrecer los horarios libres. [Haz la prueba en la demo](/chat/clinica-demo): pregunta cuánto cuesta una limpieza y pide una cita.",
      },
    ],
  },
  {
    slug: "cuanto-cuesta-no-contestar-mensajes",
    title: "¿Cuántas citas pierdes por no contestar a tiempo? Calcúlalo",
    description:
      "Un cálculo de cinco minutos para saber cuánto dinero se va en mensajes sin contestar, con un ejemplo y qué hacer según tu resultado.",
    category: "Negocio",
    cover: "calculator",
    date: "2027-01-28",
    blocks: [
      {
        type: "p",
        text: "No necesitas estadísticas de otros negocios para saber si contestar tarde te afecta. Tus propios mensajes tienen la respuesta. Abre tu WhatsApp o Instagram y haz esta cuenta.",
      },
      { type: "h2", text: "Paso 1: revisa los últimos 7 días" },
      {
        type: "p",
        text: "Cuenta cuántas personas nuevas te escribieron para preguntar por un servicio y contestaste más de una hora después, o no contestaste. De ellas, cuenta cuántas ya no siguieron la plática.",
      },
      { type: "h2", text: "Paso 2: calcula cuántas habrían agendado" },
      {
        type: "p",
        text: "Ahora mira a quienes sí contestaste rápido. ¿Cuántas de cada 10 agendaron? Usa ese número. Si no lo sabes, prueba con 2 de cada 10 y después ajústalo.",
      },
      { type: "h2", text: "Paso 3: haz la multiplicación" },
      {
        type: "p",
        text: "Personas que se perdieron por semana × las que habrían agendado × lo que te deja una cita × 4 semanas.",
      },
      {
        type: "table",
        head: ["Dato", "Ejemplo", "Tu negocio"],
        rows: [
          ["Personas que se perdieron por semana", "5", "___"],
          ["Cuántas agendan", "2 de cada 10", "___"],
          ["Lo que te deja una cita", "$500", "___"],
          ["Total al mes", "5 × 0.2 × $500 × 4 = $2,000", "___"],
        ],
      },
      {
        type: "note",
        text: "Es un ejemplo, no un promedio. Usa lo que te queda después de gastos, no el precio completo. No todas las personas que dejaron de contestar lo hicieron por la espera, así que toma el resultado como un máximo aproximado.",
      },
      { type: "h2", text: "Qué hacer según tu resultado" },
      {
        type: "list",
        items: [
          "**Menos de $500 al mes:** con un buen [mensaje de ausencia](/blog/mensaje-de-ausencia-whatsapp-business) y respuestas rápidas probablemente te alcanza.",
          "**Entre $500 y $2,000 al mes:** aparta dos momentos fijos al día para contestar, y deja un enlace donde el cliente pueda ver precios y agendar.",
          "**Más de $2,000 al mes:** ya vale la pena pagar por ayuda, ya sea una persona por horas o una herramienta que conteste por ti.",
        ],
      },
      { type: "h2", text: "Compara antes de pagar" },
      {
        type: "p",
        text: "Atendik empieza en $499 MXN al mes. Si tu cuenta sale menor que eso, todavía no lo necesitas. Si sale mayor, pruébalo 14 días gratis y repite el cálculo con tus resultados. No pedimos tarjeta para empezar.",
      },
      {
        type: "p",
        text: "También puedes ver la [comparativa con otras opciones](/comparativa) o [probar la demo](/chat/clinica-demo).",
      },
    ],
  },
];

/** Fecha de hoy en Ciudad de México como YYYY-MM-DD. */
function todayInMexico(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** En desarrollo se muestran también los artículos programados, para poder revisarlos. */
export function isPublished(post: BlogPost, now = new Date()): boolean {
  return process.env.NODE_ENV === "development" || post.date <= todayInMexico(now);
}

export function getPublishedPosts(now = new Date()): BlogPost[] {
  return BLOG_POSTS.filter((post) => isPublished(post, now)).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
}

export function getPublishedPost(slug: string, now = new Date()): BlogPost | undefined {
  return getPublishedPosts(now).find((post) => post.slug === slug);
}

export function formatPostDate(date: string): string {
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

export function getReadingMinutes(post: BlogPost): number {
  const words = JSON.stringify(post.blocks).split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}
