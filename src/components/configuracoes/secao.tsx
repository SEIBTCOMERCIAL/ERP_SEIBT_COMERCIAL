import type { LucideIcon } from "lucide-react";

/** Bloco de configuração: ícone, título e descrição curta no topo, ação opcional à direita. */
export function SecaoConfig({ icone: Icone, titulo, descricao, acoes, children }: { icone: LucideIcon; titulo: string; descricao: string; acoes?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card" aria-label={titulo}>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Icone className="h-4 w-4" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-label text-foreground">{titulo}</h2>
          <p className="text-small text-muted-foreground">{descricao}</p>
        </div>
        {acoes}
      </div>
      {children}
    </section>
  );
}

/** Botão compacto usado nas listas de configuração. */
export const botaoMini = "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border border-border bg-card px-2 text-caption text-foreground hover:bg-muted disabled:opacity-40";
