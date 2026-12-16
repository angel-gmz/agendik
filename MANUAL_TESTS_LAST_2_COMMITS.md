# Guía de pruebas manuales — Últimos 2 commits

Cubre la verificación funcional y de seguridad de los commits:
1. **`5d96e34`** — Roles en español, guía de permisos, sistema de tickets *human-in-the-loop* con presencia en tiempo real y reparto equitativo, y carga de fuentes Google Fonts sin `next/font/google`.
2. **`ccff870`** — UI del chat público, endurecimiento de seguridad (SSRF, límites de carga, rate limiting, comparación segura de secretos) y actualización de dependencias.

---

## Prerrequisitos

- [ ] Base de datos PostgreSQL iniciada y sincronizada:
  ```bash
  npx prisma db push
  ```
- [ ] Aplicación corriendo en local (`npm run dev` en `http://localhost:3000`) o desplegada en Dokploy (`https://tu-dominio`).
- [ ] Tener **2 cuentas de usuario** dentro del mismo workspace (por ejemplo: **Usuario A** con rol `Propietario` o `Administrador`, y **Usuario B** con rol `Asesor`).
- [ ] Para simular dos asesores simultáneos, abrir **Navegador Normal** (Usuario A) y **Ventana de Incógnito** (Usuario B), además de otra pestaña o incógnito separado para el **Chat Público** (`/chat/<tenantSlug>`).

---

## Bloque A — Commit `5d96e34` (Roles, Presencia, Tickets, Reparto Equitativo y Fuentes)

### 1. Roles en español y guía de permisos
**Objetivo:** Confirmar que los roles se muestran en español con su explicación de permisos en Equipo y al aceptar invitaciones.

1. Inicia sesión como **Usuario A** (`Propietario`/`Administrador`) y ve a `/dashboard/<tenantSlug>/team`.
2. Verifica que:
   - [ ] El badge superior muestra `Tu rol: Propietario` o `Tu rol: Administrador`.
   - [ ] En **Invitar nuevo miembro**, el selector muestra tarjetas interactivas para **Asesor** y **Administrador** con sus permisos y restricciones.
   - [ ] Existe la sección **Permisos por rol** con las 3 tarjetas (**Propietario**, **Administrador**, **Asesor**).
   - [ ] En la tabla de **Miembros activos**, el selector de rol muestra `Propietario`, `Administrador`, `Asesor`.
3. Genera un enlace de invitación para un correo nuevo con rol **Asesor** y ábrelo en una ventana de incógnito (`/invite/<token>`).
4. Verifica que:
   - [ ] El aviso muestra el rol en español (`como Asesor`, no `AGENT`).
   - [ ] Al aceptar la invitación, el nuevo usuario entra al dashboard y aparece en la tabla de **Miembros activos**.

---

### 2. Presencia automática al entrar, cambio de estado y cierre de sesión
**Objetivo:** Validar el heartbeat de presencia (`ONLINE` / `AWAY` / `OFFLINE`) y su reflejo en tiempo real.

1. Con **Usuario A** en el dashboard:
   - [ ] Abre el menú de cuenta (avatar abajo a la izquierda) y verifica que el punto del avatar está **verde** y seleccionado **Disponible**.
   - [ ] En `/dashboard/<tenantSlug>/team`, verifica que **Usuario A** aparece en la columna **Estado** como `Disponible`.
2. Cambia el estado de **Usuario A** a **Ausente** desde el menú de cuenta:
   - [ ] El punto del avatar cambia a **ámbar**.
   - [ ] En `/team` (o tras recargar / recibir SSE), su estado pasa a `Ausente`.
3. Vuelve a poner **Usuario A** en **Disponible**.
4. En **Incógnito**, inicia sesión con **Usuario B** y verifica en `/team` que ambos aparecen como `Disponible`.
5. Cierra sesión con **Usuario B** (botón **Cerrar sesión**):
   - [ ] Verifica en la pestaña de **Usuario A** (`/team`) que **Usuario B** pasa a `Desconectado`.
6. Vuelve a iniciar sesión con **Usuario B** y cierra directamente la pestaña sin hacer logout:
   - [ ] Si `sendBeacon` se ejecuta al cerrar, pasa a `Desconectado` de inmediato (o como máximo tras **60 segundos** al expirar el TTL del heartbeat).

---

### 3. Escalamiento con 0 asesores disponibles (Ticket pendiente + IA activa)
**Objetivo:** Confirmar que el LLM **no** promete transferencia en vivo ni pausa la IA cuando no hay asesores disponibles.

1. Asegúrate de que **todos** los miembros del equipo estén en **Ausente** u **Offline** (o cierra sus sesiones / pestañas, dejando solo una pestaña en **Ausente** para observar el Inbox).
2. Abre `/chat/<tenantSlug>` como cliente y escribe:
   > *"Quiero hablar con un asesor humano"*
3. Verifica en el chat público:
   - [ ] La IA responde con el mensaje de **sin asesores en línea** (incluyendo el número de ticket `#N`, ej. `(Ticket #1)`), sin decir que ya te transfirió en vivo.
   - [ ] Envía un segundo mensaje en el chat público (ej. *"¿Cuáles son sus horarios?"*): **la IA sigue respondiendo** con normalidad (no quedó pausada en `HUMAN_HANDOFF`).
4. Revisa el Inbox (`/dashboard/<tenantSlug>/inbox`) como **Usuario A** (en estado `Ausente`):
   - [ ] La conversación muestra `#N`, badge de atención (`Requiere humano`) y estado `Sin asignar`.
   - [ ] Al filtrar por la pestaña **Sin asignar**, la conversación aparece listada.
5. Verifica que se registró la notificación de **Ticket pendiente #N** (en logs del servidor si no hay SMTP, o en el correo/WhatsApp configurado en `NotificationRule`).

---

### 4. Escalamiento con 1 asesor disponible (Transferencia en vivo)
**Objetivo:** Confirmar que con al menos 1 asesor `Disponible` sí transfiere a `HUMAN_HANDOFF` y pausa la IA.

1. Pon a **Usuario A** en **Disponible** (y **Usuario B** en `Ausente`/`Offline`).
2. Abre una **nueva conversación** en `/chat/<tenantSlug>` (limpia `localStorage` o usa otra ventana de incógnito) y escribe:
   > *"Necesito hablar con una persona"*
3. Verifica:
   - [ ] La IA responde con el mensaje de transferencia normal (`handoffMessage`).
   - [ ] En el Inbox de **Usuario A**, la conversación pasa a **Control humano**, muestra `#N` y queda asignada a **Usuario A** (visible también en la pestaña **Mis tickets**).
   - [ ] Si el cliente envía otro mensaje en `/chat/<tenantSlug>`, **la IA NO responde automáticamente** (espera respuesta humana).
   - [ ] Responde desde el Inbox como **Usuario A** y verifica que el mensaje llega al chat público.

---

### 5. Reparto equitativo con 2 asesores y límite de capacidad (`maxConcurrentChats`)
**Objetivo:** Confirmar *Least-Loaded + Round-Robin* y el respeto del tope de chats simultáneos.

1. Pon a **Usuario A** y **Usuario B** ambos en **Disponible**.
2. Asegúrate de que ambos tengan `0` conversaciones activas en `HUMAN_HANDOFF` (marca las anteriores como **Resueltas**).
3. En `/dashboard/<tenantSlug>/team`, ajusta temporalmente **Carga / Máx.** de ambos a **`1`** (para probar rápido el tope).
4. **Cliente 1** (incógnito 1) en `/chat/<tenantSlug>` pide hablar con un humano:
   - [ ] Se asigna a uno de los asesores (ej. **Usuario A**, carga `1/1`).
5. **Cliente 2** (incógnito 2) en `/chat/<tenantSlug>` pide hablar con un humano:
   - [ ] Se asigna automáticamente al **otro asesor** (**Usuario B**, carga `1/1`), no al que ya tenía `1`.
6. **Cliente 3** (incógnito 3) en `/chat/<tenantSlug>` pide hablar con un humano (con ambos en `1/1`):
   - [ ] Como ambos están llenos, **no** transfiere a `HUMAN_HANDOFF`: crea un **ticket pendiente** (`Sin asignar`) y mantiene la IA activa.
7. En el Inbox, **Usuario A** marca la conversación de **Cliente 1** como **Resolver**:
   - [ ] La carga de **Usuario A** baja de `1/1` a `0/1` en tiempo real y vuelve a estar elegible.
8. Restaura **Carga / Máx.** a `5` en `/team`.

---

### 6. Controles del Inbox tipo tickets (Filtros y reasignación manual)
**Objetivo:** Validar filtros de cola y reasignación en vivo.

1. En `/dashboard/<tenantSlug>/inbox`:
   - [ ] Prueba las 4 pestañas: **Todos**, **Mis tickets**, **Sin asignar**, **Resueltos**.
2. Selecciona una conversación activa y usa el selector de asignación en la cabecera del chat (`● Nombre (carga/máx)`):
   - [ ] Cambia la asignación de **Usuario A** a **Usuario B**.
   - [ ] Verifica que en la ventana de **Usuario B** el cambio se refleja en tiempo real (vía SSE) sin recargar la página y aparece en sus **Mis tickets**.
3. Haz clic en **Devolver a IA**:
   - [ ] El estado vuelve a **IA activa**, se limpia la asignación y si el cliente vuelve a escribir en `/chat/<tenantSlug>`, la IA vuelve a responder.

---

### 7. Configuración de mensaje offline y tipografía
1. Ve a `/dashboard/<tenantSlug>/agent`:
   - [ ] Edita el campo **Mensaje cuando no hay asesores en línea (ticket pendiente)**, guarda cambios y recarga la página para confirmar que persiste.
   - [ ] Repite la prueba #3 para confirmar que responde con el texto personalizado.
2. Verifica en DevTools (`Computed -> font-family`) o visualmente:
   - [ ] El texto general usa `Inter` y los bloques monoespaciados (ej. enlace de invitación o código) usan `JetBrains Mono`.
   - [ ] En Dokploy, el build Docker (`npm run build`) completa sin el error de `next/font/google`.

---

## Bloque B — Commit `ccff870` (Chat público y endurecimiento de seguridad)

### 8. Chat público (`/chat/<tenantSlug>`)
1. Abre `/chat/<tenantSlug>`:
   - [ ] Verifica la presentación visual del widget/página en modo claro y modo oscuro (sin desbordes ni texto ilegible).
   - [ ] Si el chat permite editar/enviar datos del contacto, actualiza nombre/correo y confirma que se guarda correctamente en el CRM / cabecera del Inbox.

---

### 9. Base de conocimiento — Límite de 10 MB y protección SSRF
1. Ve a `/dashboard/<tenantSlug>/knowledge`:
   - [ ] Intenta subir un archivo PDF/TXT mayor a **10 MB**: debe rechazarse con error (`413`, *"El archivo supera el límite máximo de 10 MB."*).
   - [ ] Intenta agregar como fuente URL una dirección interna o IP privada, por ejemplo:
     - `http://127.0.0.1:3000`
     - `http://169.254.169.254/latest/meta-data/`
     - `http://[::ffff:127.0.0.1]/`
   - [ ] Debe ser rechazada sin hacer peticiones internas.

---

### 10. Seguridad del Cron de recordatorios (`/api/cron/reminders`)
**Objetivo:** Confirmar que ya no acepta el secreto por query string (`?secret=...`) y usa comparación en tiempo constante por header.

Ejecuta contra tu servidor (`BASE_URL=http://localhost:3000` o tu dominio):

```bash
# 1. Debe fallar con 401 aunque envíes el secreto en la URL
curl -i -X POST "http://localhost:3000/api/cron/reminders?secret=TU_CRON_SECRET"

# 2. Debe responder 200 al enviarlo en el header x-cron-secret
curl -i -X POST "http://localhost:3000/api/cron/reminders" \
  -H "x-cron-secret: TU_CRON_SECRET"
```

- [ ] La petición con `?secret=` devuelve `401`.
- [ ] La petición con header `x-cron-secret` devuelve `200`.

---

### 11. Rate Limiting en endpoints sensibles (límite 10 req/min -> `429`)
**Objetivo:** Verificar que los endpoints endurecidos bloquean ráfagas de más de 10 peticiones por minuto desde la misma IP.

1. **Reset password** (`POST /api/auth/reset-password`):
   ```bash
   for i in {1..12}; do
     curl -s -o /dev/null -w "%{http_code}\n" -X POST "http://localhost:3000/api/auth/reset-password" \
       -H "Content-Type: application/json" \
       -d '{"token":"invalid","password":"password123"}'
   done
   ```
   - [ ] A partir de la petición 11 devuelve `429`.

2. **Aceptar invitación** (`POST /api/invitations/<token>/accept`):
   ```bash
   for i in {1..12}; do
     curl -s -o /dev/null -w "%{http_code}\n" -X POST "http://localhost:3000/api/invitations/fake-token/accept" \
       -H "Content-Type: application/json" \
       -d '{"name":"Test","password":"password123"}'
   done
   ```
   - [ ] A partir de la petición 11 devuelve `429`.

3. **Actualizar contacto en chat público** (`PATCH /api/public/chat/<tenantSlug>`):
   ```bash
   for i in {1..12}; do
     curl -s -o /dev/null -w "%{http_code}\n" -X PATCH "http://localhost:3000/api/public/chat/<tenantSlug>" \
       -H "Content-Type: application/json" \
       -d '{"conversationId":"fake","name":"Test"}'
   done
   ```
   - [ ] A partir de la petición 11 devuelve `429`.
