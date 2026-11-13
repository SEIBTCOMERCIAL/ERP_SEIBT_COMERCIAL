"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/** Janela de diálogo acessível: Esc fecha, o foco vai para o primeiro campo e volta ao botão de origem ao fechar. */
export function Janela({ titulo, aoFechar, children, largura = "max-w-xl", bloqueado = false }: {
  titulo: string; aoFechar: () => void; children: React.ReactNode; largura?: string; bloqueado?: boolean;
}) {
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    caixa.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-fechar])")?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !bloqueado) aoFechar();
      if (e.key === "Tab" && caixa.current) {
        const itens = Array.from(caixa.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])"));
        if (!itens.length) return;
        const primeiro = itens[0], ultimo = itens[itens.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
      }
    };
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("keydown", tecla); anterior?.focus?.(); };
  }, [aoFechar, bloqueado]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4">
      <div ref={caixa} role="dialog" aria-modal="true" aria-labelledby={id} className={`flex max-h-[94vh] w-full ${largura} flex-col rounded-t-2xl border border-border bg-card shadow-xl sm:rounded-xl`}>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id={id} className="text-base font-semibold text-foreground">{titulo}</h2>
          <button type="button" data-fechar aria-label="Fechar" disabled={bloqueado} onClick={aoFechar} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
