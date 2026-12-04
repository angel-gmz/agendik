export function formatNotificationChannel(channel: string): string {
  switch (String(channel || "").trim().toUpperCase()) {
    case "EMAIL":
      return "Correo";
    case "WHATSAPP":
      return "WhatsApp";
    default:
      return channel || "—";
  }
}

export function formatNotificationType(type: string): string {
  switch (String(type || "").trim().toUpperCase()) {
    case "BOOKING":
      return "Nueva cita";
    case "CANCELLATION":
      return "Cancelación";
    case "RESCHEDULE":
      return "Reprogramación";
    case "HANDOFF":
      return "Transferencia a humano";
    case "REMINDER":
      return "Recordatorio";
    default:
      return type || "Notificación";
  }
}

export function formatNotificationStatus(status: string): string {
  switch (String(status || "").trim().toUpperCase()) {
    case "SENT":
      return "Enviado";
    case "SIMULATED":
      return "Simulado";
    case "FAILED":
      return "Fallido";
    default:
      return status || "—";
  }
}

export function getNotificationStatusTone(
  status: string
): "active" | "danger" | "neutral" {
  switch (String(status || "").trim().toUpperCase()) {
    case "SENT":
      return "active";
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}
