/**
 * Red de seguridad para urgencias de salud: si el mensaje describe señales de
 * alarma claras y el modelo no avisó al equipo, el agente lo hace de todos modos.
 */

export const URGENT_CARE_ADVICE =
  "Por lo que describes, es importante que recibas atención médica presencial lo antes posible. Si tienes dificultad para respirar, sangrado abundante, desmayo o los síntomas empeoran, llama al 911 o acude a urgencias de inmediato. Por este medio no puedo dar diagnósticos ni recomendar medicamentos.";

export const URGENT_REASON_PREFIX = "URGENCIA:";

const NEGATED_SYMPTOM_REGEX =
  /\b(?:sin|no\s+(?:tengo|tiene|hay|presento|presenta)|ni)\s+(?:mucha\s+|nada\s+de\s+)?(?:fiebre|calentura|inflamacion|hinchazon|sangrado|hemorragia|dolor)\b/g;

const RED_FLAG_REGEXES = [
  /\bno\s+pued[oe]\s+respirar\b/,
  /\b(?:dificultad|problemas?)\s+(?:para|al)\s+respirar\b/,
  /\b(?:me|le)\s+(?:falta\s+el\s+aire|cuesta\s+(?:trabajo\s+)?respirar)\b/,
  /\b(?:me|se)\s+desmay(?:e|o|a)\b|\binconsciente\b|\bperdi[o]?\s+(?:el\s+conocimiento|la\s+conciencia)\b/,
  /\bconvulsi(?:on|ones|ona|onando|ono)\b/,
  /\bhemorragia\b|\bsangrado\s+(?:abundante|fuerte)\b|\bsangr(?:o|a|ando)\s+(?:mucho|demasiado)\b|\bno\s+(?:para|deja)\s+de\s+sangrar\b/,
  /\bdolor\s+(?:\w+\s+){0,2}(?:de|en\s+el)\s+pecho\b|\bme\s+duele\s+(?:mucho\s+)?el\s+pecho\b/,
  /\bsuicid(?:arme|io)\b|\bquitarme\s+la\s+vida\b/,
];

const PAIN_REGEX = /\bdolor(?:es)?\b|\bduele[n]?\b/;
const INFECTION_REGEX = /\bfiebre\b|\bcalentura\b|\b(?:hinchad|inflamad)[oa]s?\b|\bhinchazon\b|\binflamacion\b|\bpus\b/;
const SEVERE_REGEX = /\bmuch[oa]\b|\bmuy\b|\bfuertes?\b|\bintens[oa]s?\b|\binsoportables?\b|\bsever[oa]s?\b|\bagud[oa]s?\b/;

export function hasUrgentHealthSigns(text: string): boolean {
  const clean = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(NEGATED_SYMPTOM_REGEX, " ");

  if (RED_FLAG_REGEXES.some((regex) => regex.test(clean))) return true;
  return PAIN_REGEX.test(clean) && INFECTION_REGEX.test(clean) && SEVERE_REGEX.test(clean);
}
