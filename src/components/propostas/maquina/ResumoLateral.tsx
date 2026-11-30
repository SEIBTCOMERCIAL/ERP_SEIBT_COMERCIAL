"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { tituloComSeparador } from "@/lib/produto-titulo";
import { chaveItem } from "@/lib/propostas/jogos-navalha";
import { precoComAjuste } from "@/lib/propostas/revisao";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import type { ProdutoComDetalhes } from "@/types/database";
import { temPainel, tipoPainelDe, type MaquinaEscolhida } from "./regras";

/** Resumo fixo ao lado: cliente, checklist, equipamentos, peças e total, atualizado a cada passo. */
export function ResumoLateral({ cliente, checklistCompleto, escolhidas, maquinas, itensMaquina, cart, descontos, acrescimos, total, temItens }: {
  cliente: string | null;
  checklistCompleto: boolean;
  escolhidas: MaquinaEscolhida[];
  maquinas: ProdutoComDetalhes[];
  itensMaquina: CartItemInput[];
  cart: CartItemInput[];
  descontos: Record<string, number>;
  acrescimos: Record<string, number>;
  total: number;
  temItens: boolean;
}) {
  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:sticky lg:top-32" aria-label="Resumo da proposta">
      <h2 className="text-label text-foreground">Resumo</h2>
      <div>
        <p className="text-caption text-muted-foreground">Cliente</p>
        <p className="text-body text-foreground">{cliente ?? <span className="text-muted-foreground">Não escolhido</span>}</p>
      </div>
      <p className={`flex items-center gap-1.5 text-small ${checklistCompleto ? "text-success-text dark:text-green-300" : "text-warning-text dark:text-amber-300"}`}>
        {checklistCompleto ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <CircleAlert className="h-4 w-4" aria-hidden />}
        {checklistCompleto ? "Checklist completo" : "Checklist pendente"}
      </p>

      {escolhidas.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-caption text-muted-foreground">Equipamentos ({escolhidas.length})</p>
          {escolhidas.map((e) => {
            const m = maquinas.find((x) => x.id === e.id);
            const item = itensMaquina.find((i) => i.produto_id === e.id);
            if (!m || !item) return null;
            const volt = e.painel === "220" || e.painel === "380" ? e.painel : null;
            const desconto = descontos[e.id] ?? 0;
            const acrescimo = acrescimos[e.id] ?? 0;
            const pendente = e.painel === null && temPainel(m);
            return (
              <div key={e.id} className="border-b border-border/70 pb-2 last:border-0">
                <p className="text-body font-medium text-foreground">{e.quantidade > 1 ? `${e.quantidade}× ` : ""}{tituloComSeparador(m.codigo)}</p>
                <p className={`text-caption ${pendente ? "font-medium text-warning-text dark:text-amber-300" : "text-muted-foreground"}`}>
                  {pendente ? "Painel: escolher (com ou sem)" : volt ? (tipoPainelDe(m, e.painel) ? `+ Painel ${tipoPainelDe(m, e.painel)} (incluso)` : `+ Painel NR-12 ${volt}V (incluso)`) : "Sem painel"}
                </p>
                <p className="mt-0.5 flex justify-between gap-2 text-small">
                  <span className="text-muted-foreground">Valor{desconto > 0 ? ` (−${desconto}%)` : acrescimo > 0 ? ` (+${acrescimo}%)` : ""}</span>
                  <span className="font-medium tabular-nums text-foreground">{formatCurrency(precoComAjuste(item.preco_unitario, desconto, acrescimo) * item.quantidade)}</span>
                </p>
              </div>
            );
          })}
        </div>
      )}

      {cart.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-caption text-muted-foreground">Peças e acessórios ({cart.length})</p>
          {cart.map((item) => (
            <p key={chaveItem(item)} className="flex justify-between gap-2 text-small">
              <span className="truncate text-foreground" title={item.descricao}>{item.descricao} ×{item.quantidade}</span>
              <span className="shrink-0 tabular-nums">{formatCurrency(precoComAjuste(item.preco_unitario, descontos[chaveItem(item)], acrescimos[chaveItem(item)]) * item.quantidade)}</span>
            </p>
          ))}
        </div>
      )}

      {temItens && (
        <div className="border-t border-border pt-3">
          <p className="flex justify-between text-title"><span>Total</span><span className="tabular-nums">{formatCurrency(total)}</span></p>
          <p className="text-caption text-muted-foreground">Inclui IPI estimado</p>
        </div>
      )}
    </aside>
  );
}
