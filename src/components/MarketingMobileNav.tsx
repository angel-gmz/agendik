"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const itemClass =
  "flex min-h-[44px] items-center rounded-xl px-3 text-[16px] font-medium text-app-ink transition-colors hover:bg-app-raised";

export function MarketingMobileNav({ prefix }: { prefix: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={rootRef} className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="marketing-mobile-nav"
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-app-ink transition-colors hover:bg-app-raised"
      >
        {open ? (
          <X strokeWidth={1.75} className="h-5 w-5" />
        ) : (
          <Menu strokeWidth={1.75} className="h-5 w-5" />
        )}
      </button>

      {open && (
        <nav
          id="marketing-mobile-nav"
          aria-label="Menú"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-app-divider bg-app-card px-3 pb-4 pt-2 shadow-[0_16px_32px_rgba(17,24,39,0.10)] sm:px-6"
        >
          <a href={`${prefix}#producto`} onClick={close} className={itemClass}>
            Producto
          </a>
          <a href={`${prefix}#como-funciona`} onClick={close} className={itemClass}>
            Cómo funciona
          </a>
          <Link href="/comparativa" onClick={close} className={itemClass}>
            Comparativa
          </Link>
          <a href={`${prefix}#precios`} onClick={close} className={itemClass}>
            Precios
          </a>
          <Link
            href="/recursos/guia-recepcionista-ia-clinicas"
            onClick={close}
            className={itemClass}
          >
            Guía IA
          </Link>
          <Link href="/chat/clinica-demo" onClick={close} className={itemClass}>
            Chat demo en vivo
          </Link>
          <div className="mt-2 flex items-center gap-3 border-t border-app-divider px-3 pt-4 sm:hidden">
            <Link
              href="/login"
              onClick={close}
              className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-app-input text-[15px] font-medium text-app-ink transition-colors hover:bg-app-raised"
            >
              Iniciar sesión
            </Link>
            <ThemeToggle variant="icon" className="!h-11 !w-11" />
          </div>
        </nav>
      )}
    </div>
  );
}
