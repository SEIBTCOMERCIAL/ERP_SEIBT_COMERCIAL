"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";

interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  corpo: string | null;
  lida: boolean;
  link: string | null;
  criado_em: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/notificacoes")
      .then((r) => r.json())
      .then((data) => {
        setNotificacoes(data.notificacoes ?? []);
        setNaoLidas(data.naoLidas ?? 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("keydown", tecla); };
  }, []);

  async function marcarLida(id: string) {
    await fetch(`/api/notificacoes/${id}/lida`, { method: "PATCH" }).catch(() => {});
    setNotificacoes((prev) => prev.map((n) => (n.id === id ? { ...n, lida: true } : n)));
    setNaoLidas((prev) => Math.max(0, prev - 1));
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={naoLidas > 0 ? `Notificações (${naoLidas} não lidas)` : "Notificações"}
        title="Notificações"
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden />
        {naoLidas > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-white" aria-hidden>
            {naoLidas > 9 ? "9+" : naoLidas}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-2 top-14 z-[60] rounded-xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-label text-foreground">Notificações{naoLidas > 0 ? ` (${naoLidas})` : ""}</span>
            <button onClick={() => setOpen(false)} aria-label="Fechar" className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto sm:max-h-[420px]">
            {notificacoes.length === 0 ? (
              <p className="px-4 py-8 text-center text-small text-muted-foreground">Nenhuma notificação</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {notificacoes.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        marcarLida(n.id);
                        if (n.link) window.location.href = n.link;
                        else setOpen(false);
                      }}
                      className={`flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-muted/50 ${n.lida ? "" : "bg-seibt-blue/5"}`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.lida ? "bg-transparent" : "bg-seibt-blue"}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-body text-foreground ${n.lida ? "" : "font-semibold"}`}>{n.titulo}</span>
                        {n.corpo && <span className="block truncate text-small text-muted-foreground">{n.corpo}</span>}
                        <span className="block text-caption text-muted-foreground">
                          {new Date(n.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-border px-4 py-2.5 text-center">
            <Link href="/notificacoes" onClick={() => setOpen(false)} className="text-small font-medium text-seibt-blue hover:underline">Ver todas as notificações</Link>
          </div>
        </div>
      )}
    </div>
  );
}
