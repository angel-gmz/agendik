"use client";

import { useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import ChatWidgetClient from "./ChatWidgetClient";
import { formatPlanName } from "@/lib/billing/labels";

export default function DashboardSupportWidget({
  supportTenantSlug,
  currentTenant,
  userName,
  userEmail,
  isOpen,
  onOpen,
  onClose,
}: {
  supportTenantSlug: string;
  currentTenant: { name: string; slug: string; planCode: string; planName?: string };
  userName?: string | null;
  userEmail: string;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const [hasOpened, setHasOpened] = useState(isOpen);

  useEffect(() => {
    if (isOpen) setHasOpened(true);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const senderName = `${userName?.trim() || "Cliente"} (${currentTenant.name} · ${
    currentTenant.planName || formatPlanName(currentTenant.planCode)
  })`;

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Abrir chat de soporte"
          className="fixed bottom-5 right-5 z-40 inline-flex h-10 items-center gap-2 rounded-full bg-app-ink px-4 text-[13px] font-medium text-white shadow-[0_8px_24px_rgba(27,27,27,0.16)] transition-[background-color,transform] duration-150 ease-unslop hover:bg-app-inkHover active:scale-[0.98]"
        >
          <LifeBuoy strokeWidth={1.5} className="h-4 w-4" />
          <span>Soporte</span>
        </button>
      )}

      {hasOpened && (
        <div
          className={`fixed bottom-5 right-5 z-50 h-[560px] max-h-[calc(100dvh-2.5rem)] w-[390px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-app-border bg-app-card shadow-[0_12px_32px_rgba(0,0,0,0.12)] ${
            isOpen ? "block" : "hidden"
          }`}
        >
          <ChatWidgetClient
            tenantSlug={supportTenantSlug}
            embedded
            fillContainer
            senderName={senderName}
            senderEmail={userEmail}
            storageKeySuffix={`support_${currentTenant.slug}`}
            onClose={onClose}
          />
        </div>
      )}
    </>
  );
}
