"use client";

import { formatCurrency } from "@/lib/utils";
import { idsNavalhasEmJogos, type Jogo } from "@/lib/propostas/jogos-navalha";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import type { ProdutoComDetalhes } from "@/types/database";
import { Aviso } from "@/components/ui/aviso";
import { JogosNavalhaSecao } from "../JogosNavalhaSecao";
import { campoCls, Pilulas, Quantidade, TituloPasso } from "../assistente/ui";

type TipoPeca = "" | "navalha" | "peneira" | "outros";
const TIPOS: Array<{ valor: TipoPeca; rotulo: string }> = [
  { valor: "", rotulo: "Todos" }, { valor: "navalha", rotulo: "Navalhas" }, { valor: "peneira", rotulo: "Peneiras" }, { valor: "outros", rotulo: "Outras peças" },
];

/** Passo 4: jogos de navalhas e peças avulsas, cada uma com a sua quantidade. */
export function PassoPecas({ pecas, jogos, jogosDisponivel, cart, setCart, equipamentoIds, busca, aoBuscar, tipo, aoTipo, visiveis, aoMostrarMais, aoAdicionar, aoQuantidade }: {
  pecas: ProdutoComDetalhes[];
  jogos: Jogo[]; jogosDisponivel: boolean;
  cart: CartItemInput[]; setCart: React.Dispatch<React.SetStateAction<CartItemInput[]>>;
  equipamentoIds: string[];
  busca: string; aoBuscar: (t: string) => void;
  tipo: string; aoTipo: (t: string) => void;
  visiveis: number; aoMostrarMais: () => void;
  aoAdicionar: (p: ProdutoComDetalhes) => void;
  aoQuantidade: (id: string, delta: number) => void;
}) {
  // Navalhas com jogo cadastrado entram só pelo jogo (formato do orçamento).
  const navalhasEmJogo = jogosDisponivel ? idsNavalhasEmJogos(jogos) : new Set<string>();
  const q = busca.toLowerCase();
  const filtradas = pecas.filter((p) => {
    if (p.categoria === "navalha" && navalhasEmJogo.has(p.id)) return false;
    if (tipo === "navalha" && p.categoria !== "navalha") return false;
    if (tipo === "peneira" && p.categoria !== "peneira") return false;
    if (tipo === "outros" && (p.categoria === "navalha" || p.categoria === "peneira")) return false;
    return p.descricao.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q);
  });
  const avulsas = cart.filter((i) => !i.chave).length;

  return (
    <div className="flex flex-col gap-4">
      <TituloPasso titulo="Itens adicionais" texto="Adicione navalhas, peneiras e peças, cada uma com a sua quantidade. Equipamentos (esteira, exaustor, silo...) ficam no passo anterior." />
      <JogosNavalhaSecao jogos={jogos} disponivel={jogosDisponivel} cart={cart} setCart={setCart} equipamentoIds={equipamentoIds} />

      <div className="flex flex-col gap-2.5">
        <input value={busca} onChange={(e) => aoBuscar(e.target.value)} placeholder="Buscar peças por código ou descrição" aria-label="Buscar peças" className={campoCls} />
        <div className="flex flex-wrap items-center gap-2">
          <Pilulas opcoes={TIPOS} valor={tipo as TipoPeca} aoMudar={aoTipo} />
          {avulsas > 0 && <span className="ml-auto text-small font-medium text-foreground">{avulsas} {avulsas === 1 ? "peça adicionada" : "peças adicionadas"}</span>}
        </div>
      </div>
      {navalhasEmJogo.size > 0 && (tipo === "" || tipo === "navalha") && (
        <Aviso tipo="info">As navalhas que têm jogo cadastrado não aparecem nesta lista: adicione pela seção <strong>Jogos de navalhas</strong>, acima. Assim elas saem no orçamento no formato combinado (com peças e código).</Aviso>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[620px] text-body" aria-label="Peças disponíveis">
          <thead>
            <tr>
              {["Código", "Descrição", "Preço", "IPI", ""].map((h, i) => <th key={i} className={`bg-muted px-3 py-2.5 text-caption font-medium text-muted-foreground ${h === "Preço" || h === "IPI" ? "text-right" : "text-left"}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtradas.slice(0, visiveis).map((p) => {
              const noCarrinho = cart.find((i) => !i.chave && i.produto_id === p.id);
              return (
                <tr key={p.id} className="border-t border-border/70">
                  <td className="px-3 py-2.5 font-mono text-small text-muted-foreground">{p.codigo}</td>
                  <td className="px-3 py-2.5 text-foreground">{p.descricao}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(p.preco_brl ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right text-muted-foreground">{p.ipi_pct}%</td>
                  <td className="px-3 py-2.5 text-right">
                    {noCarrinho
                      ? <Quantidade valor={noCarrinho.quantidade} rotulo={`a quantidade de ${p.codigo}`} aoMenos={() => aoQuantidade(p.id, -1)} aoMais={() => aoQuantidade(p.id, 1)} />
                      : <button type="button" onClick={() => aoAdicionar(p)} className="h-8 rounded-lg border border-border px-3 text-small font-medium text-seibt-blue hover:bg-muted">Adicionar</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filtradas.length === 0 && <p className="py-4 text-center text-small text-muted-foreground">Nenhuma peça encontrada.</p>}
      {filtradas.length > visiveis && (
        <div className="text-center">
          <button type="button" onClick={aoMostrarMais} className="h-10 rounded-lg border border-border bg-card px-4 text-label text-foreground hover:bg-muted">Mostrar mais ({filtradas.length - visiveis} restantes)</button>
        </div>
      )}
    </div>
  );
}
