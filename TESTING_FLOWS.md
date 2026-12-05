# Plan de Pruebas E2E y Flujos de Verificación — Atendik (`agente-ia-chido`)

> **Propósito de este documento:** Servir como guía ejecutable paso a paso para que otra IA (con navegador automatizado, Playwright o cliente HTTP/API) pruebe sistemáticamente todos los flujos críticos de la aplicación, detecte regresiones y genere un reporte estructurado.

---

## 1. Contexto del Sistema y Prerrequisitos

- **Stack:** Next.js 15 (App Router), React 19, Prisma + PostgreSQL (`pgvector`), SSE para Inbox en tiempo real, AI SDK / Gemini nativo, Stripe, Meta Cloud API, Google Calendar OAuth2.
- **URL Base local por defecto:** `http://localhost:3000` (ajustar si se prueba en staging/producción).
- **Preparación del entorno local (si aplica):**
  1. Verificar que PostgreSQL esté activo y `.env` configurado (ver `.env.example`).
  2. Ejecutar `npm run db:push` y `npm run db:seed` para garantizar los datos demo.
  3. Levantar la app con `npm run dev` (o `npm run build && npm run start`).
- **Credenciales Demo (creadas por `prisma/seed.ts`):**
  - **SuperAdmin / Owner:** `admin@agenteia.local` / `admin1234`
  - **Tenant demo (slug):** `clinica-demo` (*Clínica Dental Sonrisa*, plan `PRO` / *Clínica Pro*).
  - **Contacto de ejemplo:** `María López` (`maria.lopez@ejemplo.com`, `+525598765432`).
  - **Servicios demo:** *Limpieza Dental Profunda* (45 min, $850 MXN), *Valoración de Ortodoncia* (30 min, $500 MXN), *Blanqueamiento Dental LED* (60 min, $2,400 MXN).
  - **Verify token WhatsApp demo:** `clinica-demo-verify-token`.
- **Modos de operación a tener en cuenta:**
  - **IA:** Si no hay `OPENAI_API_KEY` ni `GOOGLE_GENERATIVE_AI_API_KEY` (ni BYOK en el tenant), el sistema entra en **Modo Simulador Local** (`usedSimulator: true`), que sí permite probar FAQs, RAG, horarios, y handoff por palabras clave (`humano`, `asesor`, `urgencia`, etc.), pero no ejecuta tool-calling completo de agendamiento.
  - **Facturación:** Si `STRIPE_SECRET_KEY` está vacío, el checkout opera en **Modo Simulador Local**; si está configurado, crea una sesión de Stripe Checkout y redirige a `checkoutUrl`.
  - **Notificaciones:** Si `SMTP_HOST` no está configurado, los envíos se registran en `NotificationLog` con estado `SIMULATED`.

---

## 2. Protocolo de Ejecución para la IA Tester

1. **Orden de ejecución:** Ejecutar los flujos en orden (`F01` → `F15`), o comenzar por la **Sección 4 (Smoke Test P0)** si el tiempo es limitado.
2. **Aislamiento de datos:** Cuando crees usuarios, tenants, servicios o citas de prueba, usa prefijos identificables (ej. `qa-test-...` o timestamp) para no contaminar `clinica-demo`.
3. **Verificación dual:** Siempre que un flujo tenga UI y API, valida:
   - Que la UI no muestre errores en consola ni fallos de hidratación / HTTP `5xx`.
   - Que los cambios persistan al recargar la página (`F5`).
4. **Criterios de estado por caso:**
   - `PASS`: Cumple todos los resultados esperados.
   - `FAIL`: Error funcional, HTTP `5xx`, validación faltante o estado inconsistente. Incluir URL/endpoint, payload, respuesta y captura/log.
   - `BLOCKED`: Requiere credencial externa no configurada (ej. OAuth real de Google o tarjeta real en Stripe). Indicar qué variable falta.

---

## 3. Flujos de Prueba Detallados

### F01 — Salud del Sistema, Landing Pública y SEO/GEO
**Prioridad:** P0 | **Autenticación:** Pública

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F01.1 | `GET /api/health` | HTTP `200`, JSON indicando estado saludable y conexión a BD activa. |
| F01.2 | Abrir `/` en navegador (desktop y móvil `375px`) | Renderiza landing de Atendik sin errores en consola, sin desbordamiento horizontal, con CTAs a `/register` y `/login`. |
| F01.3 | Abrir `/privacy` y `/terms` | HTTP `200`, contenido legal legible y enlaces de retorno funcionando. |
| F01.4 | Consultar `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt` | Todos responden HTTP `200` con `Content-Type` apropiado y contenido no vacío. |
| F01.5 | Consultar `GET /widget.js?tenant=clinica-demo` | HTTP `200` con `Content-Type: application/javascript` y script válido del launcher del chat. |

---

### F02 — Autenticación, Registro y Recuperación de Contraseña
**Prioridad:** P0 | **Autenticación:** Pública → Sesión

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F02.1 | Abrir `/login` e ingresar credenciales inválidas (`admin@agenteia.local` / `wrongpass`) | HTTP `401`, mensaje de error claro en UI, no redirige al dashboard. |
| F02.2 | Iniciar sesión con `admin@agenteia.local` / `admin1234` | HTTP `200`, cookie de sesión HttpOnly establecida, redirección a `/dashboard/clinica-demo`. |
| F02.3 | Consultar `GET /api/auth/me` autenticado | HTTP `200` con `user` (`isSuperAdmin: true`) y lista de `tenants` (incluye `clinica-demo` con rol `OWNER`). |
| F02.4 | Cerrar sesión (`POST /api/auth/logout` o botón en sidebar) y visitar `/dashboard/clinica-demo` | Cookie eliminada; `/dashboard/clinica-demo` redirige a `/login` y `GET /api/auth/me` devuelve `401`. |
| F02.5 | Abrir `/register`, crear nueva cuenta (`qa.owner+<ts>@ejemplo.com`, negocio `"QA Spa <ts>"`, elegir plantilla de industria) | Crea usuario, tenant nuevo (en estado `TRIALING` o plan inicial), `AgentConfig`, servicios/FAQs de la plantilla y redirige a `/dashboard/<nuevo-slug>`. |
| F02.6 | Intentar registrar de nuevo el mismo correo en `/register` | HTTP `409` (o `400`) indicando que el correo ya existe. |
| F02.7 | Abrir `/forgot-password` y enviar el correo recién registrado | HTTP `200` (sin filtrar si el correo existe o no). En BD/log se genera `AuthToken` tipo `PASSWORD_RESET`. |
| F02.8 | Abrir `/reset-password?token=<token_invalido>` e intentar cambiar contraseña | Error controlado (`400`), contraseña sin cambios. |
| F02.9 | *(Si tienes acceso al token generado en BD/SMTP)* Usar `/reset-password?token=<token_valido>`, cambiar contraseña y loguearse con la nueva | Cambio exitoso (`200`), token marcado como `usedAt`, login funciona con la nueva contraseña y falla con la anterior. |

---

### F03 — Dashboard Overview y Gestión Multi-Workspace
**Prioridad:** P1 | **Autenticación:** `OWNER` (`clinica-demo`)

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F03.1 | Abrir `/dashboard/clinica-demo` | Carga métricas de `GET /api/tenants/clinica-demo/overview`: mensajes del mes, citas, tasa de resolución IA, escalamientos, uso vs límite del plan. |
| F03.2 | Crear un segundo workspace desde el selector o `POST /api/tenants` | Crea el nuevo tenant con el usuario como `OWNER` y permite cambiar entre workspaces sin perder sesión. |
| F03.3 | Verificar enlace directo al chat público y botón de widget de soporte (si `SUPPORT_TENANT_SLUG` está configurado) | El enlace abre `/chat/clinica-demo`; el widget de soporte abre sin errores de JS. |

---

### F04 — Configuración del Agente IA y BYOK
**Prioridad:** P0 | **Autenticación:** `OWNER` / `ADMIN`

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F04.1 | Abrir `/dashboard/clinica-demo/agent` | Muestra configuración actual (`Sofía — Asistente Dental`, proveedor, modelo, temperatura, prompt, saludo y mensaje de handoff). |
| F04.2 | Modificar `greetingMessage`, `tone` y `temperature` (ej. `0.4`) y guardar | `PUT /api/tenants/clinica-demo/agent` retorna `200`; al recargar la página los valores persisten; `GET /api/public/chat/clinica-demo` refleja el nuevo `greetingMessage`. |
| F04.3 | Guardar una API Key BYOK en `clinica-demo` (plan `PRO`, `allowByok: true`) | Se guarda cifrada; al recargar aparece enmascarada (nunca en texto plano). Probar también limpiarla/eliminarla. |
| F04.4 | En un tenant con plan `FREE` (*Consultorio*, `allowByok: false`), intentar guardar una API Key BYOK | HTTP `403` con mensaje de restricción del plan (`canUseByok`). |
| F04.5 | Desactivar `isActive` del agente temporalmente y enviar mensaje al chat público | El chat registra el mensaje del usuario pero la IA no responde automáticamente (o indica pausa), y luego volver a activar `isActive: true`. |

---

### F05 — Base de Conocimiento (FAQs y Documentos RAG)
**Prioridad:** P0 | **Autenticación:** `OWNER` / `ADMIN`

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F05.1 | Abrir `/dashboard/clinica-demo/knowledge` | Lista las 3 FAQs demo y el documento *"Guía del Paciente y Políticas"* (`status: READY`). |
| F05.2 | Crear nueva FAQ (`kind: "faq"`): pregunta *"¿Tienen estacionamiento?"*, respuesta *"Sí, estacionamiento gratuito por 2 horas en el sótano 2."*, categoría *"Ubicación"* | HTTP `200`, aparece en la lista y persiste tras recargar. |
| F05.3 | Editar y/o eliminar la FAQ creada | Cambios reflejados inmediatamente y persistidos en BD. |
| F05.4 | Agregar documento de texto plano (`sourceType: TEXT`) con contenido específico (ej. código promo `"SONRISA20"` con 20% de descuento) | HTTP `200`, documento queda `READY` con `chunkCount >= 1`. |
| F05.5 | Subir un archivo `.pdf` o `.txt` vía `multipart/form-data` (se puede usar `guia-soporte-atendik.pdf` en la raíz del repo) | Extrae texto correctamente, crea documento `READY` con chunks generados. |
| F05.6 | Subir un archivo vacío o corrupto | HTTP `400` con mensaje `"No se pudo extraer texto legible del archivo."`. |
| F05.7 | Probar ingesta por URL (`sourceType: URL`) con una página HTML pública válida | Extrae texto y genera chunks `READY` (si hay acceso a red; si no, marcar `BLOCKED`). |
| F05.8 | Eliminar los documentos de prueba creados | `DELETE` retorna `200` y elimina en cascada sus `KnowledgeChunk`. |

---

### F06 — Chat Público, Widget Embebido y Seguridad del Canal Web
**Prioridad:** P0 | **Autenticación:** Pública

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F06.1 | Abrir `/chat/clinica-demo` | Muestra nombre del negocio, color primario, saludo configurado (`greetingMessage`) y servicios disponibles. |
| F06.2 | Abrir `/embed/clinica-demo` | Renderiza versión compacta embebible sin Chrome/header de página completa, completamente funcional. |
| F06.3 | Enviar pregunta sobre una FAQ existente: *"¿Qué métodos de pago aceptan y emiten factura?"* | HTTP `200`, retorna `conversationId`, `contactId` y `replyText` mencionando tarjetas/SPEI/CFDI 4.0. |
| F06.4 | Enviar pregunta sobre un documento RAG: *"¿Qué recomiendan antes del blanqueamiento dental LED?"* | Responde usando la guía del paciente (limpieza dental en los últimos 6 meses / llegar 10 min antes). |
| F06.5 | Actualizar datos del visitante y enviar calificación vía UI o `PATCH /api/public/chat/clinica-demo` (`conversationId`, `name`, `email`, `phone`, `rating: 5`, `feedback`) | HTTP `200`; el contacto en el dashboard refleja los datos nuevos y la nota `[Valoración chat: 5/5 - ...]`. |
| F06.6 | Probar Rate Limiting enviando >20 mensajes en <60s desde la misma IP a `POST /api/public/chat/clinica-demo` | A partir del mensaje 21 responde HTTP `429` con mensaje de espera. |
| F06.7 | Configurar `allowedOrigins: ["https://sitio-autorizado.com"]` en el widget y enviar `POST /api/public/chat/clinica-demo` con header `Origin: https://sitio-malicioso.com` | HTTP `403` (`"Origen no autorizado para este widget."`). Luego limpiar `allowedOrigins: []`. |
| F06.8 | Consultar `GET /api/public/chat/slug-inexistente` | HTTP `404` (`"Negocio no encontrado"`). |

---

### F07 — Agenda, Servicios, Disponibilidad y Agendamiento Conversacional
**Prioridad:** P0 | **Autenticación:** Dashboard (`OWNER`/`ADMIN`) + Chat Público

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F07.1 | Abrir `/dashboard/clinica-demo/appointments` | Muestra citas existentes (incluyendo la cita demo de María López), servicios, reglas semanales (Lun-Vie 9-18, Sáb 9-14, Dom inactivo) y excepciones. |
| F07.2 | Crear un servicio nuevo: *"Resina Estética"*, 45 min, $1,200 MXN | HTTP `200`, aparece en la lista y en el endpoint público del chat. |
| F07.3 | Crear una excepción de disponibilidad (`kind: "exception"`) bloqueando una fecha futura (ej. en 10 días, `isBlocked: true`, razón `"Día festivo QA"`) | La fecha queda bloqueada y `get_available_slots` devuelve 0 horarios para ese día. |
| F07.4 | Crear una cita manual desde el dashboard en un horario disponible | HTTP `200`, estado `CONFIRMED`, se crea/asocia el contacto y se registra log de notificación (`BOOKING`). |
| F07.5 | Intentar agendar otra cita en el **mismo horario exacto** (conflicto) | El motor de citas rechaza el empalme (error controlado, no permite doble reserva). |
| F07.6 | Reprogramar y luego cancelar la cita manual creada | El estado cambia a `CANCELLED` con `cancellationReason`, libera el horario y genera notificación `CANCELLATION`. |
| F07.7 | **(Chat IA — Modo Live)** Pedir: *"Quiero agendar una Limpieza Dental Profunda para mañana"* → elegir slot → dar nombre, email y teléfono | El agente invoca `get_available_slots` y `book_appointment`, confirma fecha/hora y la cita aparece en `/dashboard/clinica-demo/appointments`. |
| F07.8 | **(Chat IA — Modo Live)** En el mismo chat, pedir reprogramar y luego cancelar la cita dando el correo/teléfono de verificación | El agente invoca `list_contact_appointments` → `reschedule_appointment` → `cancel_appointment` y refleja los cambios en BD. *(Si está en Modo Simulador, verificar que muestra lista de servicios y slots de mañana y marcar la parte de tool-calling como `BLOCKED` por falta de API Key).* |

---

### F08 — Escalamiento a Humano (Handoff) e Inbox en Tiempo Real (SSE)
**Prioridad:** P0 | **Autenticación:** Chat Público + Dashboard (`OWNER`/`AGENT`)

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F08.1 | Abrir `/dashboard/clinica-demo/inbox` en Pestaña A (verificar conexión SSE a `/api/tenants/clinica-demo/inbox/stream`) y `/chat/clinica-demo` en Pestaña B | Stream SSE conectado (`200`, `text/event-stream`). |
| F08.2 | En Pestaña B, enviar un mensaje nuevo | Aparece en Pestaña A en tiempo real sin recargar la página. |
| F08.3 | En Pestaña B, escribir: *"Quiero hablar con un humano por una urgencia"* | La conversación cambia a estado `HUMAN_HANDOFF` y `needsHumanAttention: true`; responde con `handoffMessage`; Pestaña A muestra alerta visual y se crea notificación `HANDOFF`. |
| F08.4 | En Pestaña B, enviar otro mensaje mientras sigue en `HUMAN_HANDOFF` | El mensaje se guarda y llega a Pestaña A, pero **la IA NO responde automáticamente** (está pausada esperando al humano). |
| F08.5 | En Pestaña A (Inbox), responder como asesor humano (`POST /api/tenants/clinica-demo/conversations/[id]`) | Se guarda mensaje con rol `HUMAN_AGENT`, `needsHumanAttention` pasa a `false`, `assignedUserId` se asigna al usuario actual y el mensaje se refleja en Pestaña B al consultar/recargar. |
| F08.6 | Cambiar estado de conversación a `AI_ACTIVE` (devolver a IA) y luego a `RESOLVED` | Al volver a `AI_ACTIVE`, un nuevo mensaje del visitante vuelve a recibir respuesta de IA. Al pasar a `RESOLVED`, aparece filtrada como resuelta. |

---

### F09 — CRM de Contactos
**Prioridad:** P1 | **Autenticación:** `OWNER` / `ADMIN` / `AGENT`

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F09.1 | Abrir `/dashboard/clinica-demo/contacts` | Lista contactos incluyendo `María López` y los creados durante `F06`/`F07`. |
| F09.2 | Buscar por nombre, email o teléfono | Filtra correctamente sin errores. |
| F09.3 | Editar notas o teléfono de un contacto y guardar | Persiste tras recargar y se refleja también en el panel lateral del Inbox. |

---

### F10 — Canales, Webhooks de Meta, Google Calendar y Notificaciones
**Prioridad:** P1 | **Autenticación:** `OWNER` / `ADMIN` + Webhooks públicos

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F10.1 | Abrir `/dashboard/clinica-demo/channels` | Muestra canales (`WEB`, `WHATSAPP`, etc.), configuración del widget, estado de Google Calendar, reglas y logs de notificaciones. |
| F10.2 | Editar `widget_config` (`buttonLabel`, `quickPrompts`, `showServices`) y guardar | `PUT /api/tenants/clinica-demo/channels` retorna `200` y se refleja en `GET /api/public/chat/clinica-demo`. |
| F10.3 | Verificar límite `maxChannels` en un tenant con plan `FREE` (`maxChannels: 2`): intentar activar un 3er canal | HTTP `403` con mensaje de límite del plan (`canActivateChannel`). |
| F10.4 | Verificación de webhook Meta: `GET /api/webhooks/meta/clinica-demo?hub.mode=subscribe&hub.verify_token=clinica-demo-verify-token&hub.challenge=123456` | HTTP `200` devolviendo en texto plano `123456`. Con token incorrecto devuelve `403`. |
| F10.5 | Simulación de webhook entrante (POST) en `/api/webhooks/meta/clinica-demo` (si `META_APP_SECRET` está configurado, firmar con `x-hub-signature-256`; si no, probar en entorno dev) | Crea contacto/conversación con `channel: WHATSAPP`, procesa respuesta del agente y publica evento en el Inbox. Sin firma válida cuando `META_APP_SECRET` existe → HTTP `401`/`403`. |
| F10.6 | Probar botón/endpoint de conexión Google Calendar (`GET /api/integrations/google/authorize?tenantSlug=clinica-demo`) | Si OAuth está configurado redirige a Google; si no, responde error/aviso controlado sin crash `500`. |
| F10.7 | Editar `NotificationRule` (activar/desactivar notificaciones y destinatarios) y revisar tabla `NotificationLog` | Cambios guardados correctamente y los eventos de `F07`/`F08` aparecen listados en el historial. |

---

### F11 — Equipo, Invitaciones, RBAC y Aislamiento Multi-Tenant
**Prioridad:** P0 | **Autenticación:** `OWNER`, `ADMIN`, `AGENT` y Usuario de otro Tenant

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F11.1 | Como `OWNER` en `/dashboard/clinica-demo/team`, invitar a `qa.agent+<ts>@ejemplo.com` con rol `AGENT` | HTTP `200`, devuelve `inviteUrl` (`/invite/<token>`) y aparece en invitaciones pendientes. |
| F11.2 | Abrir `/invite/<token>` en una sesión incógnita (o sin sesión), completar nombre/contraseña y aceptar | Crea/asocia usuario con rol `AGENT` en `clinica-demo`, marca `acceptedAt` y redirige al dashboard. |
| F11.3 | Intentar reutilizar el mismo `/invite/<token>` | Error controlado (`400`/`404`), no crea membresía duplicada. |
| F11.4 | **Prueba RBAC (`AGENT`):** Con la sesión del `AGENT`, intentar: `PUT /api/tenants/clinica-demo/agent`, `POST /api/tenants/clinica-demo/knowledge`, `PUT /api/tenants/clinica-demo/channels`, `POST /api/tenants/clinica-demo/team`, `POST /api/tenants/clinica-demo/billing/checkout` | **Todos** deben devolver HTTP `403`. El `AGENT` **sí** puede acceder a Inbox, Contactos y Citas. |
| F11.5 | **Prueba de límite de plan:** En un tenant `FREE` (`maxTeamMembers: 2`), llenar el cupo e intentar invitar un 3er miembro | HTTP `403` (`canInviteMember`). |
| F11.6 | **Aislamiento Multi-Tenant:** Con la sesión del usuario creado en `F02.5` (dueño de otro tenant), intentar consultar `GET /api/tenants/clinica-demo/overview`, `/conversations`, `/contacts`, `/appointments` | **Todos** deben devolver HTTP `403` (nunca filtrar datos de otro tenant). |

---

### F12 — Facturación, Planes, Trial y Stripe
**Prioridad:** P1 | **Autenticación:** `OWNER` / `ADMIN`

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F12.1 | Abrir `/dashboard/clinica-demo/billing` | Muestra plan actual (`Clínica Pro`), límites, consumo mensual e historial de `BillingEvent`. |
| F12.2 | En el tenant de prueba (`F02.5`), iniciar upgrade a `PRO` vía UI o `POST /api/tenants/<slug>/billing/checkout` (`{ "planCode": "PRO" }`) | En modo simulador: actualiza el plan inmediatamente y crea `BillingEvent`. En modo Stripe: retorna `mode: "STRIPE"` con `checkoutUrl` válido y evento `PENDING`. |
| F12.3 | Probar cancelar suscripción (`POST /api/tenants/<slug>/billing/cancel`) | En modo Stripe: programa `cancelAtPeriodEnd: true` y registra `SUBSCRIPTION_CANCEL_SCHEDULED`. En modo simulador: actualiza `subscriptionStatus` a `CANCELED` y registra `BillingEvent`. |
| F12.4 | Probar webhook `POST /api/webhooks/stripe` con firma inválida (si `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` están activos) | HTTP `401`/`403` rechazando notificación no autenticada. |
| F12.5 | *(Opcional BD)* Simular `trialEndsAt` en el pasado con `subscriptionStatus: TRIALING`, o `messagesCount >= monthlyMessageLimit` en `UsageRecord` y enviar un mensaje al chat | El agente bloquea respuestas IA normales y devuelve aviso de límite/suscripción sin romper el endpoint. |

---

### F13 — Cron de Recordatorios de Citas
**Prioridad:** P1 | **Autenticación:** Header `x-cron-secret`

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F13.1 | `POST /api/cron/reminders` **sin** header `x-cron-secret` (cuando `CRON_SECRET` está definido) | HTTP `401` (`"No autorizado"`). |
| F13.2 | `POST /api/cron/reminders` con header `x-cron-secret: <CRON_SECRET>` | HTTP `200`, `{ "ok": true, ... }`. Para citas próximas dentro de `reminderHoursBefore` sin `reminderSentAt`, envía/simula recordatorio y actualiza `reminderSentAt` (ejecutar 2 veces seguidas no debe duplicar envíos). |

---

### F14 — Panel SuperAdmin
**Prioridad:** P1 | **Autenticación:** `isSuperAdmin: true` vs usuario normal

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F14.1 | Como usuario normal (`F02.5`), abrir `/superadmin` o llamar `GET /api/superadmin/tenants` | HTTP `403` (`"Acceso exclusivo para SuperAdmin"`). |
| F14.2 | Como `admin@agenteia.local`, abrir `/superadmin` | Lista todos los tenants, planes, estados de suscripción y métricas globales. |
| F14.3 | Cambiar el plan o `isActive` de un tenant de prueba desde `/superadmin` (`PATCH /api/superadmin/tenants`) | HTTP `200`, cambio persistido. Si `isActive: false`, `/chat/<slug>` responde `404`. Restaurar estado al terminar. |

---

### F15 — Subdominios y Dominios Personalizados (Middleware)
**Prioridad:** P2 | **Autenticación:** Pública

| ID | Paso / Acción | Resultado Esperado |
|---|---|---|
| F15.1 | `GET /api/public/resolve-domain?host=dominio-inexistente.com` | HTTP `200` con `{ "slug": null }`. |
| F15.2 | Enviar request a `/` con header `Host: clinica-demo.localhost:3000` (o subdominio del `NEXT_PUBLIC_ROOT_DOMAIN`) | El middleware reescribe internamente a `/chat/clinica-demo` (HTTP `200`). |
| F15.3 | Enviar request a `/admin` o `/panel` con header `Host: clinica-demo.localhost:3000` | El middleware reescribe internamente a `/dashboard/clinica-demo` (o redirige a `/login` si no hay sesión). |

---

## 4. Smoke Test Rápido (Prioridad P0 — 10 minutos)

Si solo necesitas validar que un despliegue no rompió lo esencial, ejecuta únicamente estos casos:
1. `F01.1` (`/api/health`) y `F01.2` (Landing `/`).
2. `F02.2` (Login demo) y `F02.5` (Registro nuevo tenant).
3. `F04.2` (Guardar configuración del agente).
4. `F05.2` + `F05.4` (Crear FAQ + Documento RAG).
5. `F06.3` (Chat público responde usando FAQ).
6. `F07.4` + `F07.5` (Crear cita manual y bloquear empalme).
7. `F08.3` + `F08.4` + `F08.5` (Handoff a humano, pausa IA y respuesta desde Inbox).
8. `F11.4` + `F11.6` (RBAC de `AGENT` y aislamiento multi-tenant).

---

## 5. Plantilla de Reporte Final (Para la IA Ejecutora)

Al terminar las pruebas, entrega un resumen con este formato:

```markdown
# Reporte de Pruebas — Atendik
- **Fecha:** YYYY-MM-DD HH:MM
- **Entorno:** <URL base>
- **Modo IA:** Live (<proveedor/modelo>) | Simulador Local
- **Resumen:** X PASS | Y FAIL | Z BLOCKED

## Resultados por Flujo
| Caso | Estado | Evidencia / Notas |
|---|---|---|
| F01.1 | PASS | HTTP 200 en 42ms |
| ... | ... | ... |

## Bugs Encontrados (Severidad)
1. **[P0/P1/P2] Título corto**
   - **Caso:** FXX.Y
   - **Pasos para reproducir:** ...
   - **Esperado:** ...
   - **Observado:** ...
   - **Log / HTTP / Screenshot:** ...
```
