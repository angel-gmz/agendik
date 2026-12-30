import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { AtendikMark } from "@/components/AtendikLogo";
import { MarketingMobileNav } from "@/components/MarketingMobileNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getSiteWhatsAppUrl, SITE_EMAIL, SITE_LAST_UPDATED_LABEL } from "@/lib/site-url";

export function MarketingHeader({ onHomepage = false }: { onHomepage?: boolean }) {
  const prefix = onHomepage ? "" : "/";

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-app-divider bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        <Link href={onHomepage ? "#top" : "/"} className="inline-flex items-center gap-2.5">
          <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7 shrink-0" />
          <span className="text-[18px] font-semibold tracking-[-0.02em] text-app-ink">
            Atendik
          </span>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-5 whitespace-nowrap text-[14px] font-medium text-app-secondary lg:flex xl:gap-7"
        >
          <a href={`${prefix}#producto`} className="ts-link-draw hover:text-app-ink">
            Producto
          </a>
          <a href={`${prefix}#como-funciona`} className="ts-link-draw hover:text-app-ink">
            Cómo funciona
          </a>
          <Link href="/comparativa" className="ts-link-draw hover:text-app-ink">
            Comparativa
          </Link>
          <a href={`${prefix}#precios`} className="ts-link-draw hover:text-app-ink">
            Precios
          </a>
          <Link href="/blog" className="ts-link-draw hover:text-app-ink">
            Blog
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <span className="hidden sm:inline-flex">
            <ThemeToggle variant="icon" className="shrink-0" />
          </span>
          <Link
            href="/login"
            className="hidden h-9 items-center whitespace-nowrap rounded-full px-3.5 text-[14px] font-medium text-app-ink transition-colors hover:bg-app-raised sm:inline-flex"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/register"
            className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-app-ink px-4 sm:px-5 text-[14px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-app-inkHover active:scale-[0.98] dark:text-[#0e1211]"
          >
            <span className="sm:hidden">Probar gratis</span>
            <span className="hidden sm:inline">Probar 14 días gratis</span>
          </Link>
          <MarketingMobileNav prefix={prefix} />
        </div>
      </div>
    </header>
  );
}

function WhatsAppFloatingButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escríbenos por WhatsApp (se abre en otra pestaña)"
      className="fixed bottom-5 right-5 z-30 inline-flex h-14 w-14 items-center justify-center gap-2 rounded-full bg-brand-600 text-[15px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)] transition-[background-color,transform] duration-150 hover:bg-brand-700 active:scale-[0.98] sm:h-12 sm:w-auto sm:px-5"
    >
      <MessageCircle aria-hidden="true" strokeWidth={1.75} className="h-6 w-6 sm:h-5 sm:w-5" />
      <span className="hidden sm:inline">Escríbenos por WhatsApp</span>
    </a>
  );
}

export function MarketingFooter({ onHomepage = false }: { onHomepage?: boolean }) {
  const prefix = onHomepage ? "" : "/";
  const whatsAppUrl = getSiteWhatsAppUrl();

  return (
    <footer
      className={`bg-[#161a18] pt-20 text-white lg:pt-24 ${whatsAppUrl ? "pb-28" : "pb-20 lg:pb-24"}`}
    >
      <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
        {/* Row 1: Closing CTA */}
        <div className="flex flex-col justify-between gap-8 border-b border-white/10 pb-14 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-white sm:text-5xl">
              Activa tu recepcionista virtual hoy mismo
            </h2>
            <p className="mt-4 text-[16px] text-neutral-400">
              14 días gratis con tus propios horarios y servicios. Sin tarjeta de crédito.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-500 px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-brand-600 active:scale-[0.98]"
            >
              <span>Probar 14 días gratis</span>
              <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
            </Link>
            <Link
              href="/chat/clinica-demo"
              className="inline-flex h-12 items-center rounded-full border border-white/25 px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-white/10 active:scale-[0.98]"
            >
              Ver chat demo de clínica
            </Link>
          </div>
        </div>

        {/* Row 2: Footer columns */}
        <div className="mt-14 grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href={onHomepage ? "#top" : "/"} className="inline-flex items-center gap-2.5">
              <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7 shrink-0" />
              <span className="text-[18px] font-semibold tracking-[-0.02em] text-white">
                Atendik
              </span>
            </Link>
            <p className="mt-3 text-[13px] leading-relaxed text-neutral-400">
              Recepcionista con IA y agenda en Google Calendar para clínicas, consultorios y spas en
              México.
            </p>
          </div>

          <div>
            <div className="text-[13px] font-semibold text-white">Producto y recursos</div>
            <ul className="mt-3 space-y-1 text-[14px] lg:space-y-2.5 lg:text-[13px] text-neutral-400">
              <li>
                <a href={`${prefix}#producto`} className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Inbox compartido
                </a>
              </li>
              <li>
                <Link href="/comparativa" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Atendik vs alternativas
                </Link>
              </li>
              <li>
                <a href={`${prefix}#precios`} className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Precios en MXN
                </a>
              </li>
              <li>
                <Link href="/blog" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Blog
                </Link>
              </li>
              <li>
                <Link
                  href="/recursos/guia-recepcionista-ia-clinicas"
                  className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0"
                >
                  Guía IA para clínicas
                </Link>
              </li>
              <li>
                <Link href="/chat/clinica-demo" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Chat demo en vivo
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-[13px] font-semibold text-white">Especialidades</div>
            <ul className="mt-3 space-y-1 text-[14px] lg:space-y-2.5 lg:text-[13px] text-neutral-400">
              <li>
                <Link href="/clinicas-dentales" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Clínicas dentales
                </Link>
              </li>
              <li>
                <Link href="/consultorios-medicos" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Consultorios médicos y terapia
                </Link>
              </li>
              <li>
                <Link href="/spas-y-esteticas" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Spas y clínicas estéticas
                </Link>
              </li>
              <li>
                <Link href="/nosotros" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Acerca de Atendik
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-[13px] font-semibold text-white">Acceso y legal</div>
            <ul className="mt-3 space-y-1 text-[14px] lg:space-y-2.5 lg:text-[13px] text-neutral-400">
              <li>
                <Link href="/login" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Iniciar sesión
                </Link>
              </li>
              <li>
                <Link href="/register" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Crear cuenta gratis
                </Link>
              </li>
              <li>
                <Link href="/terms" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Términos de servicio
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="ts-link-draw inline-block py-1.5 hover:text-white lg:py-0">
                  Política de privacidad
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[13px] text-neutral-500">
          <span>
            © {new Date().getFullYear()} Atendik · Actualizado: {SITE_LAST_UPDATED_LABEL}
          </span>
          <span className="font-mono text-[12px]">{SITE_EMAIL}</span>
        </div>
      </div>
      {whatsAppUrl && <WhatsAppFloatingButton href={whatsAppUrl} />}
    </footer>
  );
}
