import type { Metadata } from "next";
import {
  Instrument_Sans,
  JetBrains_Mono,
  Funnel_Display,
  Funnel_Sans,
  DM_Mono,
} from "next/font/google";
import { getSiteUrl, SITE_NAME } from "@/lib/site-url";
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

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Atendik | Recepcionista con IA para clínicas, consultorios y spas en México",
    template: "%s | Atendik",
  },
  description:
    "Responde dudas frecuentes y agenda citas 24/7 en Google Calendar por WhatsApp, Instagram, Messenger y tu sitio web. Prueba 14 días gratis sin tarjeta y planes desde $499 MXN/mes.",
  keywords: [
    "recepcionista con IA",
    "chatbot WhatsApp clínicas México",
    "agendar citas Google Calendar WhatsApp",
    "automatización consultorios médicos México",
    "asistente virtual para spas",
    "inbox compartido WhatsApp Instagram",
    "Atendik",
  ],
  authors: [{ name: SITE_NAME, url: siteUrl }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "Software",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_MX",
    url: siteUrl,
    siteName: SITE_NAME,
    title: "Atendik | Recepcionista con IA para clínicas, consultorios y spas en México",
    description:
      "Responde precios, horarios y dudas 24/7 y agenda citas reales en Google Calendar por WhatsApp, Instagram, Messenger y web. 14 días gratis sin tarjeta.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Atendik | Recepcionista con IA para clínicas y spas en México",
    description:
      "Agenda citas 24/7 en Google Calendar por WhatsApp, Instagram, Messenger y web. Planes desde $499 MXN/mes con Mercado Pago.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-MX"
      data-type="software"
      className={`${instrumentSans.variable} ${jetbrainsMono.variable} ${funnelDisplay.variable} ${funnelSans.variable} ${dmMono.variable}`}
    >
      <body className="min-h-screen bg-app-bg font-sans text-app-ink antialiased">{children}</body>
    </html>
  );
}
