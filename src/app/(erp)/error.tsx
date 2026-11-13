"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { botaoPrimario, botaoSecundario } from "@/components/ui/estilos";

/** Erro inesperado numa página: mensagem em português e saída clara, sem tela técnica. */
export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-10 text-center">
        <AlertTriangle className="h-6 w-6 text-warning" aria-hidden />
        <h1 className="text-title text-foreground">Não foi possível abrir esta página</h1>
        <p className="text-small text-muted-foreground">Algo deu errado do nosso lado. Seus dados não foram alterados. Tente de novo; se continuar, avise o responsável pelo sistema.</p>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={reset} className={botaoPrimario}>Tentar de novo</button>
          <Link href="/dashboard" className={botaoSecundario}>Ir para o início</Link>
        </div>
      </div>
    </div>
  );
}
