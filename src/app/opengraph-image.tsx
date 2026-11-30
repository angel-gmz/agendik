import { ImageResponse } from "next/og";

export const alt =
  "Atendik — Recepcionista con IA que agenda en Google Calendar para clínicas, consultorios y spas en México";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          borderTop: "10px solid #0f766e",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#0f766e",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff",
                fontSize: "22px",
                fontWeight: 700,
              }}
            >
              A
            </div>
            <span style={{ fontSize: "30px", fontWeight: 600, color: "#111111" }}>Atendik</span>
          </div>
          <div
            style={{
              backgroundColor: "#f0fdfa",
              color: "#0f766e",
              padding: "10px 20px",
              borderRadius: "999px",
              fontSize: "18px",
              fontWeight: 600,
              border: "1px solid #99f6e4",
            }}
          >
            14 días gratis · Sin tarjeta
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
              color: "#111111",
            }}
          >
            Recepcionista con IA que agenda en Google Calendar
          </div>
          <div style={{ fontSize: "26px", lineHeight: 1.4, color: "#555555" }}>
            Responde precios, horarios y dudas 24/7 por WhatsApp, Instagram, Messenger y web para
            clínicas, consultorios y spas en México.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #e5e5e5",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#555555",
          }}
        >
          <span>WhatsApp · Instagram · Messenger · Google Calendar</span>
          <span style={{ color: "#0f766e", fontWeight: 600 }}>Desde $499 MXN/mes</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
