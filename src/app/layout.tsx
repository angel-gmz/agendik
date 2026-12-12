import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { getSiteUrl, SITE_NAME } from "@/lib/site-url";
import { ThemeSync } from "@/components/ThemeSync";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Atendik | Recepcionista IA para clínicas y spas en México",
    template: "%s | Atendik",
  },
  description:
    "Responde dudas y agenda citas 24/7 en Google Calendar por WhatsApp, Instagram, Messenger y web. 14 días gratis sin tarjeta y planes desde $499 MXN/mes.",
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
  openGraph: {
    type: "website",
    locale: "es_MX",
    url: siteUrl,
    siteName: SITE_NAME,
    title: "Atendik | Recepcionista IA para clínicas y spas en México",
    description:
      "Responde precios, horarios y dudas 24/7 y agenda citas reales en Google Calendar por WhatsApp, Instagram, Messenger y web. 14 días gratis sin tarjeta.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Atendik | Recepcionista IA para clínicas y spas en México",
    description:
      "Agenda citas 24/7 en Google Calendar por WhatsApp, Instagram, Messenger y web. Planes desde $499 MXN/mes con Stripe.",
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

const THEME_INIT_SCRIPT = `(function(){try{var p=window.location.pathname||"";var a=p==="/dashboard"||p.indexOf("/dashboard/")===0||p==="/superadmin"||p.indexOf("/superadmin/")===0;var k=a?"atendik-theme":"atendik-public-theme";var t=localStorage.getItem(k);var d=a?(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)):(t==="dark");if(d){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-MX"
      data-type="software"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-app-bg font-sans text-app-ink antialiased">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
