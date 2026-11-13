"use client";

import { botaoSecundario } from "./estilos";

/** Paginação padrão: "1–24 de 130" com Anterior e Próxima. Não aparece quando tudo cabe numa página. */
export function Paginacao({ pagina, tamanho, total, ocupado = false, aoMudar }: { pagina: number; tamanho: number; total: number; ocupado?: boolean; aoMudar: (pagina: number) => void }) {
  if (total <= tamanho) return null;
  const ultima = Math.max(1, Math.ceil(total / tamanho));
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-2 text-small text-muted-foreground">
      <span>{(pagina - 1) * tamanho + 1}–{Math.min(pagina * tamanho, total)} de {total}</span>
      <span className="flex gap-2">
        <button type="button" disabled={pagina <= 1 || ocupado} onClick={() => aoMudar(pagina - 1)} className={botaoSecundario}>Anterior</button>
        <button type="button" disabled={pagina >= ultima || ocupado} onClick={() => aoMudar(pagina + 1)} className={botaoSecundario}>Próxima</button>
      </span>
    </nav>
  );
}
