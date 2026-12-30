import type { Metadata } from "next";
import Link from "next/link";
import { BlogCover } from "@/components/BlogCover";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import { formatPostDate, getPublishedPosts, getReadingMinutes } from "@/lib/blog/posts";
import { buildBreadcrumbList } from "@/lib/seo/structured-data";
import { getSiteUrl, SITE_NAME } from "@/lib/site-url";

// Los artículos programados aparecen al llegar su fecha, sin volver a publicar el sitio.
export const dynamic = "force-dynamic";

const PAGE_DESCRIPTION =
  "Mensajes listos para copiar y consejos prácticos para contestar mejor, llenar tu agenda y reducir citas perdidas en negocios que trabajan con cita.";

export const metadata: Metadata = {
  title: "Blog para negocios que trabajan con cita",
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  const baseUrl = getSiteUrl();
  const posts = getPublishedPosts();
  const cards = [
    ...posts.map((post) => ({
      href: `/blog/${post.slug}`,
      title: post.title,
      description: post.description,
      cover: post.cover,
      meta: `${formatPostDate(post.date)} · ${getReadingMinutes(post)} min de lectura`,
    })),
    {
      href: "/recursos/guia-recepcionista-ia-clinicas",
      title: "Cómo automatizar citas por WhatsApp y Google Calendar",
      description:
        "Guía para clínicas: qué necesitas, qué reglas de seguridad seguir y cuánto cuesta en México.",
      cover: "guide" as const,
      meta: "Guía práctica",
    },
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": `${baseUrl}/blog#blog`,
        url: `${baseUrl}/blog`,
        name: `Blog de ${SITE_NAME}`,
        description: PAGE_DESCRIPTION,
        inLanguage: "es-MX",
        blogPost: posts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          url: `${baseUrl}/blog/${post.slug}`,
          datePublished: post.date,
        })),
      },
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Blog", path: "/blog" },
      ]),
    ],
  };

  return (
    <div className="min-h-screen bg-white font-sans text-app-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <MarketingHeader />
      <main className="pt-16">
        <div className="mx-auto max-w-[1120px] px-6 py-14 lg:px-10 lg:py-20">
          <h1 className="max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[46px]">
            Contesta mejor y llena tu agenda
          </h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-[1.65] text-app-secondary">
            Mensajes para copiar y consejos prácticos para negocios que trabajan con cita.
          </p>

          <ul className="mt-12 grid gap-x-8 gap-y-12 md:grid-cols-2">
            {cards.map((card) => (
              <li key={card.href} className="group relative">
                <BlogCover name={card.cover} className="rounded-2xl" />
                <h2 className="mt-5 text-[22px] font-semibold leading-snug tracking-[-0.02em]">
                  <Link
                    href={card.href}
                    className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
                  >
                    {card.title}
                  </Link>
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-app-secondary">
                  {card.description}
                </p>
                <p className="mt-3 text-[13px] text-app-muted">{card.meta}</p>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
