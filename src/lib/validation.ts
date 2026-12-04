export const NAME_VALIDATION_ERROR = "El nombre del contacto es obligatorio.";

export const BUSINESS_NAME_VALIDATION_ERROR =
  "El nombre del negocio o consultorio es obligatorio.";

export const EMAIL_VALIDATION_ERROR =
  "Correo electrónico inválido. Ingresa un correo con formato válido (ej. nombre@dominio.com).";

export const EMAIL_HTML_PATTERN = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$";

export const PHONE_HTML_PATTERN = "^\\+?(?:[\\s\\-]*\\d){7,15}[\\s\\-]*$";

export function validateRequiredName(
  raw?: string | null,
  errorMessage = NAME_VALIDATION_ERROR
): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) {
    throw new Error(errorMessage);
  }
  return trimmed;
}

export function validateOptionalEmail(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    throw new Error(EMAIL_VALIDATION_ERROR);
  }

  return trimmed;
}

export const PHONE_VALIDATION_ERROR =
  "Teléfono inválido. Usa solo números, espacios, guiones y opcionalmente + al inicio (7 a 15 dígitos).";

export function validateOptionalPhone(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  if (!/^\+?[\d\s-]+$/.test(trimmed)) {
    throw new Error(PHONE_VALIDATION_ERROR);
  }

  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    throw new Error(PHONE_VALIDATION_ERROR);
  }

  return trimmed;
}

export function isValidTimeRange(startTime: string, endTime: string): boolean {
  const startTrimmed = String(startTime || "").trim();
  const endTrimmed = String(endTime || "").trim();
  const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const startMatch = hhmmRegex.exec(startTrimmed);
  const endMatch = hhmmRegex.exec(endTrimmed);
  if (!startMatch || !endMatch) return false;

  const startMin = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endMin = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  return startMin < endMin;
}

export const TIMEZONE_VALIDATION_ERROR =
  "Zona horaria inválida. Usa un identificador IANA válido (ej. America/Mexico_City).";

export const HEX_COLOR_VALIDATION_ERROR =
  "Color inválido. Usa formato hexadecimal #RRGGBB (ej. #1d734c).";

export const HEX_COLOR_HTML_PATTERN = "^#[0-9a-fA-F]{6}$";

export function validateTimezone(raw?: string | null): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) {
    throw new Error(TIMEZONE_VALIDATION_ERROR);
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
  } catch {
    throw new Error(TIMEZONE_VALIDATION_ERROR);
  }
  return trimmed;
}

export function validateHexColor(raw?: string | null): string {
  const trimmed = String(raw ?? "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    throw new Error(HEX_COLOR_VALIDATION_ERROR);
  }
  return trimmed;
}

export function getBusinessFieldErrors(fields: {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  timezone?: string | null;
  primaryColor?: string | null;
}): {
  name?: string;
  email?: string;
  phone?: string;
  timezone?: string;
  primaryColor?: string;
} {
  const errors: {
    name?: string;
    email?: string;
    phone?: string;
    timezone?: string;
    primaryColor?: string;
  } = {};

  try {
    validateRequiredName(fields.name, BUSINESS_NAME_VALIDATION_ERROR);
  } catch (err) {
    errors.name = err instanceof Error ? err.message : BUSINESS_NAME_VALIDATION_ERROR;
  }

  try {
    validateOptionalEmail(fields.email);
  } catch (err) {
    errors.email = err instanceof Error ? err.message : EMAIL_VALIDATION_ERROR;
  }

  try {
    validateOptionalPhone(fields.phone);
  } catch (err) {
    errors.phone = err instanceof Error ? err.message : PHONE_VALIDATION_ERROR;
  }

  if (fields.timezone !== undefined) {
    try {
      validateTimezone(fields.timezone);
    } catch (err) {
      errors.timezone = err instanceof Error ? err.message : TIMEZONE_VALIDATION_ERROR;
    }
  }

  if (fields.primaryColor !== undefined) {
    try {
      validateHexColor(fields.primaryColor);
    } catch (err) {
      errors.primaryColor = err instanceof Error ? err.message : HEX_COLOR_VALIDATION_ERROR;
    }
  }

  return errors;
}
