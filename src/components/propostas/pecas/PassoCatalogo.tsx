"use client";

import { Check, Minus, Plus } from "lucide-react";
import { chaveItem, type Jogo } from "@/lib/propostas/jogos-navalha";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import type { Categoriaproduto, ProdutoComDetalhes } from "@/types/database";
import { Aviso } from "@/components/ui/aviso";
import { JogosNavalhaSecao } from "../JogosNavalhaSecao";
import { campoCls, TituloPasso } from "../assistente/ui";

export const CATEGORIAS_PECA: { label: string; value: Categoriaproduto | "todos" }[] = [
  { label: "Todos", value: "todos" }, { label: "Navalhas", value: "navalha" }, { label: "Peneiras", value: "peneira" },
  { label: "Rolamentos", value: "rolamento" }, { label: "Parafusos", value: "parafuso" }, { label: "Rotores", value: "rotor" }, { label: "Outros", value: "outro" },
];

const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Passo 3: catálogo de peças do modelo, jogos de navalhas e quantidade de cada item. */
export function PassoCatalogo(p: {
  modelo: string | null;
  produtos: ProdutoComDetalhes[];
  categoria: Categoriaproduto | "todos"; aoCategoria: (c: Categoriaproduto | "todos") => void;
  busca: string; aoBuscar: (t: string) => void;
  jogos: Jogo[]; jogosDisponivel: boolean;
  cart: CartItemInput[]; setCart: React.Dispatch<React.SetStateAction<CartItemInput[]>>;
  moeda: "BRL" | "USD"; taxaDolar: number;
  qtd: (id: string) => number; aoQtd: (id: string, v: number) => void;
  aoAdicionar: (p: ProdutoComDetalhes) => void; aoRemover: (chave: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <TituloPasso titulo={`Catálogo — ${p.modelo ?? "todos os modelos"}`} texto="Peças filtradas para este modelo. Itens gerais (como dutos e curvas) aparecem sempre." />
      <div className="flex flex-col gap-2.5">
        <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1" aria-label="Categorias">
          {CATEGORIAS_PECA.map((c) => (
            <button key={c.value} type="button" onClick={() => p.aoCategoria(c.value)} aria-pressed={p.categoria === c.value}
              className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-body ${p.categoria === c.value ? "border-seibt-navy font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{c.label}</button>
          ))}
        </nav>
        <input value={p.busca} onChange={(e) => p.aoBuscar(e.target.value)} placeholder="Buscar por código ou descrição" aria-label="Buscar peças" className={campoCls} />
      </div>

      <JogosNavalhaSecao jogos={p.jogos} disponivel={p.jogosDisponivel} cart={p.cart} setCart={p.setCart} buscaInicial={p.modelo ?? ""} moeda={p.moeda} taxaDolar={p.taxaDolar} />
      {p.jogosDisponivel && p.jogos.length > 0 && (p.categoria === "todos" || p.categoria === "navalha") && (
        <Aviso tipo="info">As navalhas que têm jogo cadastrado não aparecem nesta lista: adicione pela seção <strong>Jogos de navalhas</strong>, acima. Assim elas saem no orçamento no formato combinado (com peças e código).</Aviso>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-body" aria-label="Peças do catálogo">
          <thead>
            <tr>
              {["Código", "Descrição", "Compatível", "Preço unit.", "IPI", "Quantidade"].map((h) => (
                <th key={h} className={`bg-muted px-3 py-2.5 text-caption font-medium text-muted-foreground ${h === "Preço unit." || h === "IPI" ? "text-right" : h === "Quantidade" ? "text-center" : "text-left"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.produtos.map((prod) => {
              const noCarrinho = p.cart.some((i) => !i.chave && i.produto_id === prod.id);
              const preco = p.moeda === "BRL" ? (prod.preco_brl ?? 0) : (prod.preco_usd ?? (prod.preco_brl ?? 0) / p.taxaDolar);
              const qtd = p.qtd(prod.id);
              return (
                <tr key={prod.id} className={`border-t border-border/70 ${noCarrinho ? "bg-success-bg/60 dark:bg-green-950/40" : "hover:bg-muted/40"}`}>
                  <td className="px-3 py-2.5 font-mono text-small text-muted-foreground">{prod.codigo}</td>
                  <td className="px-3 py-2.5">
                    <p className="text-foreground">{prod.descricao}</p>
                    {prod.specs && <p className="text-caption text-muted-foreground">{Object.entries(prod.specs as Record<string, unknown>).slice(0, 2).map(([, v]) => String(v)).join(" · ")}</p>}
                  </td>
                  <td className="px-3 py-2.5 text-caption text-muted-foreground">{prod.modelos_compat.slice(0, 2).join(", ") || "—"}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{p.moeda === "BRL" ? fmtBRL(preco) : `$${preco.toFixed(2)}`}</td>
                  <td className="px-3 py-2.5 text-right text-muted-foreground">{prod.ipi_pct.toFixed(2)}%</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-center gap-2">
                      <div className="flex items-center overflow-hidden rounded-lg border border-border">
                        <button type="button" onClick={() => p.aoQtd(prod.id, Math.max(1, qtd - 1))} aria-label={`Diminuir quantidade de ${prod.codigo}`} className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:bg-muted"><Minus className="h-3.5 w-3.5" aria-hidden /></button>
                        <input type="number" min={1} value={qtd} onChange={(e) => p.aoQtd(prod.id, Math.max(1, parseInt(e.target.value) || 1))} aria-label={`Quantidade de ${prod.codigo}`}
                          className="h-8 w-12 border-x border-border bg-background text-center font-mono text-small text-foreground outline-none" />
                        <button type="button" onClick={() => p.aoQtd(prod.id, qtd + 1)} aria-label={`Aumentar quantidade de ${prod.codigo}`} className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:bg-muted"><Plus className="h-3.5 w-3.5" aria-hidden /></button>
                      </div>
                      <button type="button" onClick={() => (noCarrinho ? p.aoRemover(chaveItem({ produto_id: prod.id })) : p.aoAdicionar(prod))}
                        className={`h-8 rounded-lg border px-3 text-small font-medium ${noCarrinho ? "border-green-300 text-success-text dark:border-green-800 dark:text-green-300" : "border-border text-seibt-blue hover:bg-muted"}`}>
                        {noCarrinho ? <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" aria-hidden />Adicionado</span> : "Adicionar"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {p.produtos.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-small text-muted-foreground">Nenhum produto encontrado para este modelo ou categoria.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
