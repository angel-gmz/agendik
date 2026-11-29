import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { InboxRealtimeEvent, subscribeTenantInbox } from "@/lib/realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);

    const encoder = new TextEncoder();
    let cleanup: (() => void) | null = null;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;

        const safeEnqueue = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            closeStream();
          }
        };

        const sendEvent = (eventName: string, payload: unknown) => {
          safeEnqueue(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
        };

        const unsubscribe = subscribeTenantInbox(tenant.id, (event: InboxRealtimeEvent) => {
          sendEvent(event.type, event);
        });

        const heartbeat = setInterval(() => {
          safeEnqueue(`: ping ${Date.now()}\n\n`);
        }, 25_000);

        const closeStream = () => {
          if (closed) return;
          closed = true;
          clearInterval(heartbeat);
          unsubscribe();
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        };

        cleanup = closeStream;

        request.signal.addEventListener("abort", closeStream, { once: true });

        // Advise EventSource reconnect delay & confirm stream is open
        safeEnqueue("retry: 3000\n\n");
        sendEvent("connected", {
          tenantId: tenant.id,
          ts: new Date().toISOString(),
        });
      },
      cancel() {
        cleanup?.();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error abriendo stream en tiempo real" }, { status: 500 });
  }
}
