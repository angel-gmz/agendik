import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { BlogCover } from "@/components/BlogCover";
import { CopyButton } from "@/components/CopyButton";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import {
  formatPostDate,
  getPublishedPost,
  getPublishedPosts,
  getReadingMinutes,
  type BlogBlock,
} from "@/lib/blog/posts";
import { buildBreadcrumbList, buildOrganizationNode } from "@/lib/seo/structured-data";
import { getSiteUrl, SITE_NAME, SITE_WHATSAPP_NUMBER } from "@/lib/site-url";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPublishedPost((await params).slug);
  if (!post) return { title: "Artículo no encontrado", robots: { index: false } };
  const path = `/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      url: path,
      title: post.title,
      description: post.description,
      siteName: SITE_NAME,
      locale: "es_MX",
      publishedTime: post.date,
      images: ["/opengraph-image"],
    },
  };
}

function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) {
      return (
        <strong key={i} className="font-semibold text-app-ink">
          {bold[1]}
        </strong>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const className = "font-medium text-brand-700 underline underline-offset-2";
      return link[2].startsWith("/") ? (
        <Link key={i} href={link[2]} className={className}>
          {link[1]}
        </Link>
      ) : (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className={className}>
          {link[1]}
        </a>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function Block({ block }: { block: BlogBlock }) {
  switch (block.type) {
    case "p":
      return <p className="mt-5">{renderInline(block.text)}</p>;
    case "h2":
      return (
        <h2 className="mt-12 text-[25px] font-semibold leading-snug tracking-[-0.02em] text-app-ink">
          {block.text}
        </h2>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List
          className={`mt-5 space-y-3 pl-6 marker:text-brand-700 ${block.ordered ? "list-decimal" : "list-disc"}`}
        >
          {block.items.map((item) => (
            <li key={item} className="pl-1">
              {renderInline(item)}
            </li>
          ))}
        </List>
      );
    }
    case "template":
      return (
        <div className="mt-5 rounded-2xl bg-[#f4f9f6] p-5">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-[16px] font-semibold text-app-ink">{block.title}</h3>
            <CopyButton text={block.text} label={block.title} />
          </div>
          <p className="mt-3">{block.text}</p>
        </div>
      );
    case "table":
      return (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-app-border">
          <table className="stack-table w-full text-left text-[15px] leading-relaxed">
            <thead className="bg-[#f4f9f6] text-[14px] text-app-ink">
              <tr>
                {block.head.map((cell) => (
                  <th key={cell} scope="col" className="px-4 py-3 font-semibold">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-app-divider">
              {block.rows.map((row) => (
                <tr key={row[0]}>
                  <th scope="row" className="px-4 py-3 align-top font-medium text-app-ink">
                    {row[0]}
                  </th>
                  {row.slice(1).map((cell, i) => (
                    <td key={i} data-label={block.head[i + 1]} className="px-4 py-3 align-top">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "note":
      return (
        <p className="mt-5 rounded-2xl bg-app-raised px-5 py-4 text-[15px]">
          {renderInline(block.text)}
        </p>
      );
  }
}

export default async function BlogPostPage({ params }: Props) {
  const post = getPublishedPost((await params).slug);
  if (!post) notFound();

  const baseUrl = getSiteUrl();
  const url = `${baseUrl}/blog/${post.slug}`;
  const related = getPublishedPosts()
    .filter((item) => item.slug !== post.slug)
    .slice(0, 2);
  const whatsAppUrl = `https://wa.me/${SITE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Hola, leí el blog de Atendik y quiero saber cómo funcionaría en mi negocio."
  )}`;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(baseUrl),
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title,
        description: post.description,
        inLanguage: "es-MX",
        datePublished: post.date,
        dateModified: post.date,
        mainEntityOfPage: url,
        image: `${baseUrl}/opengraph-image`,
        author: { "@id": `${baseUrl}/#organization` },
        publisher: { "@id": `${baseUrl}/#organization` },
      },
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Blog", path: "/blog" },
        { name: post.title, path: `/blog/${post.slug}` },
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
        <article className="mx-auto max-w-[720px] px-6 py-12 lg:py-16">
          <nav aria-label="Ruta de navegación" className="text-[14px] text-app-muted">
            <Link href="/blog" className="inline-block py-2 hover:text-app-ink">
              ← Todos los artículos
            </Link>
          </nav>
          <h1 className="mt-3 text-[32px] font-semibold leading-[1.14] tracking-[-0.025em] sm:text-[42px]">
            {post.title}
          </h1>
          <p className="mt-4 text-[14px] text-app-muted">
            <time dateTime={post.date}>{formatPostDate(post.date)}</time> · {post.category} ·{" "}
            {getReadingMinutes(post)} min de lectura
          </p>
          <BlogCover name={post.cover} className="mt-8 rounded-2xl" />
          <div className="mt-8 text-[17px] leading-[1.7] text-app-secondary">
            {post.blocks.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </div>

          <aside className="mt-14 rounded-2xl bg-[#0b2a1c] p-7 text-white">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em]">
              Que tu negocio conteste aunque esté cerrado
            </h2>
            <p className="mt-2 text-[16px] text-[#d5e8dd]">
              Prueba Atendik 14 días gratis, sin tarjeta. Si tienes dudas, escríbenos.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex h-12 items-center rounded-full bg-[#7be3b2] px-6 text-[15px] font-semibold text-[#0b2a1c] transition-colors hover:bg-[#9aebc4]"
              >
                Probar gratis
              </Link>
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center rounded-full border border-white/40 px-6 text-[15px] font-medium transition-colors hover:bg-white/10"
              >
                Escribir por WhatsApp
              </a>
            </div>
          </aside>

          {related.length > 0 && (
            <section className="mt-14">
              <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Sigue leyendo</h2>
              <ul className="mt-3 divide-y divide-app-divider">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/blog/${item.slug}`}
                      className="block py-4 text-[17px] font-medium text-brand-700 hover:underline"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </main>
      <MarketingFooter />
    </div>
  );
}
