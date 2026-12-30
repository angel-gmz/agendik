"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("error");
    }
    setTimeout(() => setState("idle"), 2500);
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copiar: ${label}`}
      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-app-input px-4 text-[14px] font-medium text-app-ink transition-colors hover:bg-app-raised"
    >
      {state === "copied" ? (
        <Check aria-hidden="true" strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
      ) : (
        <Copy aria-hidden="true" strokeWidth={1.75} className="h-4 w-4" />
      )}
      <span aria-live="polite">
        {state === "copied" ? "Copiado" : state === "error" ? "No se pudo copiar" : "Copiar"}
      </span>
    </button>
  );
}
