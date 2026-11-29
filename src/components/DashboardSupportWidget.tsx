"use client";

import { useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import ChatWidgetClient from "./ChatWidgetClient";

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
  currentTenant: { name: string; slug: string; planCode: string };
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

  const senderName = `${userName?.trim() || "Cliente"} (${currentTenant.name} · ${currentTenant.planCode})`;

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Abrir chat de soporte"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-700 hover:shadow-xl active:scale-95"
        >
          <LifeBuoy className="h-4 w-4" />
          <span>Soporte</span>
        </button>
      )}

      {hasOpened && (
        <div
          className={`fixed bottom-5 right-5 z-50 h-[560px] max-h-[calc(100dvh-2.5rem)] w-[390px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition ${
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
