import type { Metadata } from "next";
import {
  Instrument_Sans,
  JetBrains_Mono,
  Funnel_Display,
  Funnel_Sans,
  DM_Mono,
} from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const funnelDisplay = Funnel_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-display",
  display: "swap",
});

const funnelSans = Funnel_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-landing",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Atendik | Recepcionista con IA para clínicas, consultorios y spas en México",
  description:
    "Responde dudas frecuentes y agenda citas 24/7 en Google Calendar por WhatsApp, Instagram, Messenger y tu sitio web. Empieza gratis en MXN.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      data-type="software"
      className={`${instrumentSans.variable} ${jetbrainsMono.variable} ${funnelDisplay.variable} ${funnelSans.variable} ${dmMono.variable}`}
    >
      <body className="min-h-screen bg-app-bg font-sans text-app-ink antialiased">{children}</body>
    </html>
  );
}
