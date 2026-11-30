"use client";

import { X } from "lucide-react";
import { chaveItem } from "@/lib/propostas/jogos-navalha";
import { precoComAjuste } from "@/lib/propostas/revisao";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import type { MaquinaCliente } from "@/types/database";
import { Quantidade } from "../assistente/ui";

const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Resumo fixo ao lado: máquina, itens com quantidade e totais. */
export function ResumoPecas({ cliente, maquina, cart, subtotal, ipiTotal, aoQuantidade, aoRemover, podeRevisar, aoRevisar }: {
  cliente: string | null; maquina: MaquinaCliente | null; cart: CartItemInput[]; subtotal: number; ipiTotal: number;
  aoQuantidade: (chave: string, delta: number) => void; aoRemover: (chave: string) => void;
  podeRevisar: boolean; aoRevisar: () => void;
}) {
  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:sticky lg:top-32" aria-label="Resumo da proposta">
      <h2 className="text-label text-foreground">Resumo</h2>
      <div>
        <p className="text-caption text-muted-foreground">Cliente</p>
        <p className="text-body text-foreground">{cliente ?? <span className="text-muted-foreground">Não escolhido</span>}</p>
      </div>
      {maquina && (
        <div>
          <p className="text-caption text-muted-foreground">Máquina</p>
          <p className="text-body font-medium text-foreground">{maquina.modelo}</p>
          <p className="text-caption text-muted-foreground">{maquina.numero_serie ? `Série: ${maquina.numero_serie}` : "Sem série"}{maquina.ano_fabricacao ? ` · ${maquina.ano_fabricacao}` : ""}</p>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <p className="text-caption text-muted-foreground">Itens ({cart.length})</p>
        {cart.length === 0 ? <p className="text-small text-muted-foreground">Adicione peças do catálogo.</p> : cart.map((item) => {
          const chave = chaveItem(item);
          return (
            <div key={chave} className="border-b border-border/70 pb-2 last:border-0">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-small font-medium text-foreground" title={item.descricao}>{item.descricao}</p>
                <button type="button" onClick={() => aoRemover(chave)} aria-label={`Remover ${item.codigo}`} className="shrink-0 text-muted-foreground hover:text-danger"><X className="h-3.5 w-3.5" aria-hidden /></button>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <Quantidade valor={item.quantidade} rotulo={`a quantidade de ${item.codigo}`} aoMenos={() => aoQuantidade(chave, -1)} aoMais={() => aoQuantidade(chave, 1)} />
                <span className="font-mono text-small tabular-nums">{fmtBRL(precoComAjuste(item.preco_unitario, item.desconto_pct, item.acrescimo_pct) * item.quantidade)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <dl className="flex flex-col gap-1 border-t border-border pt-3 text-small">
        <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="font-mono tabular-nums">{fmtBRL(subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">IPI</dt><dd className="font-mono tabular-nums">{fmtBRL(ipiTotal)}</dd></div>
        <div className="mt-1 flex justify-between text-title"><dt>Total</dt><dd className="font-mono tabular-nums">{fmtBRL(subtotal + ipiTotal)}</dd></div>
      </dl>
      <button type="button" onClick={aoRevisar} disabled={!podeRevisar} className="h-10 rounded-lg bg-seibt-navy px-4 text-label text-white hover:bg-seibt-navy-dark disabled:opacity-50">
        {maquina ? "Revisar proposta" : "Selecione a máquina primeiro"}
      </button>
    </aside>
  );
}
