export type TenantRoleKey = "OWNER" | "ADMIN" | "AGENT";

export interface RoleMetadata {
  label: string;
  shortDescription: string;
  permissions: string[];
  restrictions?: string[];
}

export const ROLE_METADATA: Record<TenantRoleKey, RoleMetadata> = {
  OWNER: {
    label: "Propietario",
    shortDescription: "Control total del negocio y respaldo protegido de la cuenta",
    permissions: [
      "Todos los permisos de Administrador",
      "Rol protegido: siempre debe existir al menos un Propietario activo",
      "No puede ser eliminado ni degradado si es el único Propietario",
    ],
  },
  ADMIN: {
    label: "Administrador",
    shortDescription: "Configura el agente IA, canales, equipo y facturación",
    permissions: [
      "Atender inbox, contactos y citas",
      "Configurar agente IA, datos del negocio y base de conocimiento",
      "Conectar canales (WhatsApp, Instagram, Messenger, Web) y Google Calendar",
      "Gestionar servicios, horarios, equipo, roles y plan/facturación",
    ],
  },
  AGENT: {
    label: "Asesor",
    shortDescription: "Atiende conversaciones, citas y contactos del día a día",
    permissions: [
      "Ver y responder conversaciones en el Inbox (tomar control y devolver a IA)",
      "Ver y gestionar contactos y agenda de citas",
      "Consultar el resumen general (solo lectura en equipo y configuración)",
    ],
    restrictions: [
      "No puede editar el agente IA, canales, base de conocimiento, equipo ni facturación",
    ],
  },
};

export const INVITABLE_ROLES: Array<"AGENT" | "ADMIN"> = ["AGENT", "ADMIN"];

export const ALL_ROLES: TenantRoleKey[] = ["OWNER", "ADMIN", "AGENT"];

export function getRoleLabel(role: string): string {
  if (role in ROLE_METADATA) {
    return ROLE_METADATA[role as TenantRoleKey].label;
  }
  return role;
}
