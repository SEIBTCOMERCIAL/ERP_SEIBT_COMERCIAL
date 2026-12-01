"use client";

// Peças visuais dos assistentes de nova proposta (máquina e peças), no padrão da base visual e com tema escuro.
import { Check, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";

export const campoCls = "h-10 w-full rounded-lg border border-border bg-background px-3 text-body text-foreground outline-none focus:border-seibt-blue";
export const areaCls = "w-full rounded-lg border border-border bg-background px-3 py-2 text-body text-foreground outline-none focus:border-seibt-blue";
export const rotuloCls = "flex flex-col gap-1 text-caption font-medium text-muted-foreground";
export const cartaoCls = "rounded-xl border border-border bg-card p-4 sm:p-5";

export interface Passo { num: number; rotulo: string }

/** Barra de passos com Voltar/Avançar. Passos já feitos podem ser reabertos com um clique. */
export function BarraPassos({ passos, atual, aoIr, aoVoltar, aoAvancar }: {
  passos: Passo[]; atual: number; aoIr: (n: number) => void; aoVoltar: () => void; aoAvancar?: () => void;
}) {
  return (
    <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
      <ol className="flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Passos">
        {passos.map((p, i) => {
          const feito = atual > p.num;
          const ativo = atual === p.num;
          return (
            <li key={p.num} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden className={`h-px w-4 sm:w-6 ${feito || ativo ? "bg-seibt-navy/50" : "bg-border"}`} />}
              <button type="button" disabled={!feito} onClick={() => feito && aoIr(p.num)} aria-current={ativo ? "step" : undefined}
                className={`flex items-center gap-1.5 rounded-md px-1 py-0.5 text-small ${ativo ? "font-medium text-foreground" : "text-muted-foreground"} ${feito ? "hover:text-foreground" : "cursor-default"}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption ${ativo ? "bg-seibt-navy text-white" : feito ? "bg-green-600 text-white" : "border border-border text-muted-foreground"}`}>
                  {feito ? <Check className="h-3.5 w-3.5" aria-hidden /> : p.num}
                </span>
                <span className={ativo ? "" : "hidden sm:inline"}>{p.rotulo}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex gap-2">
        {atual > 1 && <button type="button" onClick={aoVoltar} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-label text-foreground hover:bg-muted"><ChevronLeft className="h-4 w-4" aria-hidden />Voltar</button>}
        {aoAvancar && <button type="button" onClick={aoAvancar} className="inline-flex h-9 items-center gap-1 rounded-lg bg-seibt-navy px-4 text-label text-white hover:bg-seibt-navy-dark">Continuar<ChevronRight className="h-4 w-4" aria-hidden /></button>}
      </div>
    </div>
  );
}

export function TituloPasso({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-title text-foreground">{titulo}</h2>
      {texto && <p className="mt-0.5 text-small text-muted-foreground">{texto}</p>}
    </div>
  );
}

/** − quantidade + */
export function Quantidade({ valor, aoMenos, aoMais, rotulo }: { valor: number; aoMenos: () => void; aoMais: () => void; rotulo: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={aoMenos} aria-label={`Diminuir ${rotulo}`} className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"><Minus className="h-3.5 w-3.5" aria-hidden /></button>
      <span className="min-w-[1.5rem] text-center text-body font-medium tabular-nums">{valor}</span>
      <button type="button" onClick={aoMais} aria-label={`Aumentar ${rotulo}`} className="flex h-7 w-7 items-center justify-center rounded-md bg-seibt-navy text-white hover:bg-seibt-navy-dark"><Plus className="h-3.5 w-3.5" aria-hidden /></button>
    </span>
  );
}

/** Botões de filtro em pílula (ex.: Todos / Navalhas / Peneiras). */
export function Pilulas<T extends string>({ opcoes, valor, aoMudar }: { opcoes: Array<{ valor: T; rotulo: string }>; valor: T; aoMudar: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group">
      {opcoes.map((o) => (
        <button key={o.valor} type="button" onClick={() => aoMudar(o.valor)} aria-pressed={valor === o.valor}
          className={`h-8 rounded-full border px-3 text-small ${valor === o.valor ? "border-seibt-navy bg-seibt-navy text-white" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}>{o.rotulo}</button>
      ))}
    </div>
  );
}

