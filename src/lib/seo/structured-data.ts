import {
  getSiteSameAsUrls,
  getSiteUrl,
  SITE_EMAIL,
  SITE_LAST_UPDATED,
  SITE_NAME,
} from "@/lib/site-url";

export interface FaqEntry {
  q: string;
  a: string;
}

export interface BreadcrumbEntry {
  name: string;
  path: string;
}

export function buildOrganizationNode(baseUrl = getSiteUrl()) {
  const sameAs = getSiteSameAsUrls();

  return {
    "@type": "Organization",
    "@id": `${baseUrl}/#organization`,
    name: SITE_NAME,
    url: baseUrl,
    logo: {
      "@type": "ImageObject",
      url: `${baseUrl}/atendik-logo-120x120.png`,
      width: 120,
      height: 120,
    },
    description:
      "Atendik es una plataforma SaaS de recepcionista con IA para clínicas, consultorios y spas en México que responde dudas 24/7 y agenda citas reales en Google Calendar por WhatsApp, Instagram, Messenger y sitio web.",
    email: SITE_EMAIL,
    foundingDate: "2026",
    address: {
      "@type": "PostalAddress",
      addressCountry: "MX",
    },
    areaServed: {
      "@type": "Country",
      name: "Mexico",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: SITE_EMAIL,
      availableLanguage: ["es-MX", "es"],
    },
    knowsAbout: [
      "Recepcionista con IA para clínicas",
      "Agendamiento de citas en Google Calendar por WhatsApp",
      "Atención omnicanal en WhatsApp, Instagram y Messenger",
      "Automatización para consultorios médicos, dentales y spas en México",
      "Inbox compartido con relevo humano en 1 clic",
    ],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildBreadcrumbList(baseUrl: string, items: BreadcrumbEntry[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? baseUrl : `${baseUrl}${item.path}`,
    })),
  };
}

export function buildFaqPageNode(id: string, faqs: FaqEntry[]) {
  return {
    "@type": "FAQPage",
    "@id": id,
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

export function buildWebPageNode(params: {
  baseUrl?: string;
  path: string;
  title: string;
  description: string;
  type?: "WebPage" | "AboutPage";
  datePublished?: string;
  dateModified?: string;
  speakableSelectors?: string[];
}) {
  const baseUrl = params.baseUrl || getSiteUrl();
  const url = params.path === "/" ? baseUrl : `${baseUrl}${params.path}`;

  return {
    "@type": params.type || "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: params.title,
    description: params.description,
    inLanguage: "es-MX",
    datePublished: params.datePublished || "2026-01-15",
    dateModified: params.dateModified || SITE_LAST_UPDATED,
    isPartOf: {
      "@id": `${baseUrl}/#website`,
    },
    about: {
      "@id": `${baseUrl}/#software`,
    },
    ...(params.speakableSelectors && params.speakableSelectors.length > 0
      ? {
          speakable: {
            "@type": "SpeakableSpecification",
            cssSelector: params.speakableSelectors,
          },
        }
      : {}),
  };
}
