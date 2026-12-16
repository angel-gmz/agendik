import crypto from "crypto";
import nodemailer from "nodemailer";
import { prisma } from "./prisma";
import {
  ChannelType,
  NotificationChannel,
  NotificationStatus,
  NotificationType,
} from "@prisma/client";
import { sendWhatsAppTemplate, sendWhatsAppText } from "./integrations/meta";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function labelForUrl(url: string): string {
  if (url.includes("verifyToken=")) return "Confirmar correo electrónico";
  if (url.includes("resetToken=")) return "Restablecer contraseña";
  if (url.includes("/billing")) return "Administrar facturación";
  if (url.includes("/invite/")) return "Aceptar invitación";
  if (url.includes("/dashboard/")) return "Abrir panel de Atendik";
  return "Abrir enlace";
}

function linkifyEscapedText(escapedText: string): string {
  return escapedText.replace(/https?:\/\/[^\s<>"']+/g, (rawUrl) => {
    const cleanUrl = rawUrl.replace(/[.,);:!?]+$/, "");
    const trailing = rawUrl.slice(cleanUrl.length);
    const label = labelForUrl(cleanUrl);
    return `<a href="${cleanUrl}" style="color:#4f46e5;font-weight:600;text-decoration:underline;">${label}</a>${trailing}`;
  });
}

function buildTransactionalHtml(subject: string, body: string): string {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const htmlLines = linkifyEscapedText(escapeHtml(p)).replace(/\n/g, "<br />");
      return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937;">${htmlLines}</p>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;border-bottom:1px solid #f1f5f9;">
        <span style="font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0f172a;">Atendik</span>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        ${paragraphs}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background-color:#f8fafc;border-top:1px solid #f1f5f9;font-size:12px;line-height:1.5;color:#64748b;">
        Correo transaccional automático enviado por Atendik.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function extractEmailDomain(fromAddress?: string): string | null {
  if (!fromAddress) return null;
  const angleMatch = fromAddress.match(/<([^>]+)>/);
  const email = (angleMatch ? angleMatch[1] : fromAddress).trim();
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1) return null;
  const domain = email.slice(atIndex + 1).replace(/[^a-zA-Z0-9.-]/g, "");
  return domain || null;
}

function parseList(csv: string | null | undefined): string[] {
  if (!csv) return [];
  return csv
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function sendEmailRaw(to: string, subject: string, body: string): Promise<{
  status: NotificationStatus;
  errorMessage?: string;
}> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT?.trim() || 587);
  const from = process.env.SMTP_FROM?.trim() || user;
  const replyTo = process.env.SMTP_REPLY_TO?.trim();
  const domain = extractEmailDomain(from);

  if (!host || !user || !pass) {
    console.warn(
      `[email] SIMULATED (missing env vars: host=${Boolean(host)}, user=${Boolean(user)}, pass=${Boolean(pass)}) -> to=${to} subject="${subject}"`
    );
    return { status: NotificationStatus.SIMULATED };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
    });

    await transporter.sendMail({
      from,
      to,
      subject,
      text: body,
      html: buildTransactionalHtml(subject, body),
      ...(domain ? { messageId: `<${crypto.randomUUID()}@${domain}>` } : {}),
      ...(replyTo ? { replyTo } : {}),
    });

    console.info(`[email] SENT -> to=${to} from=${from} host=${host}:${port} subject="${subject}"`);
    return { status: NotificationStatus.SENT };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Error enviando email";
    console.error(
      `[email] FAILED -> to=${to} from=${from} host=${host}:${port} error="${errorMessage}"`
    );
    return {
      status: NotificationStatus.FAILED,
      errorMessage,
    };
  }
}

export async function sendTransactionalEmail(
  to: string,
  subject: string,
  body: string
): Promise<{
  status: NotificationStatus;
  errorMessage?: string;
}> {
  return sendEmailRaw(to, subject, body);
}

export async function dispatchTenantNotification(params: {
  tenantId: string;
  type: NotificationType;
  subject: string;
  body: string;
  extraEmail?: string | null;
  extraWhatsapp?: string | null;
  whatsappTemplate?: {
    name: string;
    languageCode?: string;
    bodyParams?: string[];
  };
}) {
  const rule = await prisma.notificationRule.findUnique({
    where: { tenantId: params.tenantId },
  });

  if (rule) {
    if (params.type === NotificationType.BOOKING && !rule.notifyOnBooking) return;
    if (params.type === NotificationType.CANCELLATION && !rule.notifyOnCancellation) return;
    if (params.type === NotificationType.HANDOFF && !rule.notifyOnHandoff) return;
    if (params.type === NotificationType.REMINDER && !rule.sendAppointmentReminders) return;
  }

  const emailTargets = new Set<string>(parseList(rule?.emailRecipients));
  if (params.extraEmail) emailTargets.add(params.extraEmail);

  const whatsappTargets = new Set<string>(parseList(rule?.whatsappRecipients));
  if (params.extraWhatsapp) whatsappTargets.add(params.extraWhatsapp);

  for (const recipient of emailTargets) {
    const result = await sendEmailRaw(recipient, params.subject, params.body);
    await prisma.notificationLog.create({
      data: {
        tenantId: params.tenantId,
        type: params.type,
        channel: NotificationChannel.EMAIL,
        recipient,
        subject: params.subject,
        body: params.body,
        status: result.status,
        errorMessage: result.errorMessage,
      },
    });
  }

  if (whatsappTargets.size > 0) {
    const waConn = await prisma.channelConnection.findUnique({
      where: { tenantId_type: { tenantId: params.tenantId, type: ChannelType.WHATSAPP } },
    });

    for (const recipient of whatsappTargets) {
      let status: NotificationStatus = NotificationStatus.SIMULATED;
      let errorMessage: string | undefined;

      if (waConn?.isActive && waConn.phoneNumberId && waConn.accessTokenEncrypted) {
        const res = params.whatsappTemplate
          ? await sendWhatsAppTemplate({
              connection: waConn,
              to: recipient.replace(/[^0-9]/g, ""),
              templateName: params.whatsappTemplate.name,
              languageCode: params.whatsappTemplate.languageCode,
              bodyParams: params.whatsappTemplate.bodyParams,
            })
          : await sendWhatsAppText({
              connection: waConn,
              to: recipient.replace(/[^0-9]/g, ""),
              text: `${params.subject}\n\n${params.body}`,
            });
        status = res.ok ? NotificationStatus.SENT : NotificationStatus.FAILED;
        errorMessage = res.error;
      }

      await prisma.notificationLog.create({
        data: {
          tenantId: params.tenantId,
          type: params.type,
          channel: NotificationChannel.WHATSAPP,
          recipient,
          subject: params.subject,
          body: params.body,
          status,
          errorMessage,
        },
      });
    }
  }
}

export async function processDueAppointmentReminders() {
  const now = new Date();
  const rules = await prisma.notificationRule.findMany({
    where: { sendAppointmentReminders: true },
    include: { tenant: true },
  });

  let sentCount = 0;

  for (const rule of rules) {
    const horizon = new Date(now.getTime() + rule.reminderHoursBefore * 60 * 60 * 1000);
    const dueAppointments = await prisma.appointment.findMany({
      where: {
        tenantId: rule.tenantId,
        status: "CONFIRMED",
        reminderSentAt: null,
        startsAt: {
          gte: now,
          lte: horizon,
        },
      },
      include: {
        contact: true,
        service: true,
      },
    });

    for (const appt of dueAppointments) {
      const dateStr = appt.startsAt.toLocaleString("es-MX", {
        timeZone: rule.tenant.timezone,
        dateStyle: "medium",
        timeStyle: "short",
      });

      const reminderTemplateName = process.env.WHATSAPP_REMINDER_TEMPLATE_NAME?.trim();
      const reminderTemplateLang = process.env.WHATSAPP_REMINDER_TEMPLATE_LANG?.trim() || "es_MX";
      const attendeeName = appt.contactName || appt.contact.name || "cliente";

      await dispatchTenantNotification({
        tenantId: rule.tenantId,
        type: NotificationType.REMINDER,
        subject: `Recordatorio de cita — ${rule.tenant.name}`,
        body: `Hola ${attendeeName}, te recordamos tu cita de "${appt.service.name}" el ${dateStr}.${appt.meetUrl ? `\nEnlace de Google Meet: ${appt.meetUrl}` : ""} Si necesitas reprogramar o cancelar, escríbenos por el chat.`,
        extraEmail: appt.contact.email,
        extraWhatsapp: appt.contact.phone || appt.contact.whatsappId,
        ...(reminderTemplateName
          ? {
              whatsappTemplate: {
                name: reminderTemplateName,
                languageCode: reminderTemplateLang,
                bodyParams: [
                  attendeeName,
                  appt.service.name,
                  dateStr,
                  rule.tenant.name,
                ],
              },
            }
          : {}),
      });

      await prisma.appointment.update({
        where: { id: appt.id },
        data: { reminderSentAt: new Date() },
      });

      sentCount++;
    }
  }

  return { sentCount };
}
