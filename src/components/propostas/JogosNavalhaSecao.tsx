"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import { chaveItem, itensDoJogo, textoTotalJogo, type Jogo } from "@/lib/propostas/jogos-navalha";
import { Aviso } from "@/components/ui/aviso";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const doisDigitos = (n: number) => String(n).padStart(2, "0");

type ItemComChave = CartItemInput & { chave?: string };

/**
 * Escolha de jogos de navalhas na hora de cotar: o vendedor escolhe o jogo (por material) do equipamento e as
 * linhas entram no orçamento do jeito do modelo da SEIBT. As linhas já adicionadas ficam aqui, com quantidade e remoção.
 */
export function JogosNavalhaSecao({
  jogos, disponivel, cart, setCart, equipamentoIds = [], buscaInicial = "", moeda = "BRL", taxaDolar = 1,
}: {
  jogos: Jogo[];
  disponivel: boolean;
  cart: ItemComChave[];
  setCart: (atualiza: (anterior: ItemComChave[]) => ItemComChave[]) => void;
  /** Equipamentos já escolhidos na proposta: os jogos deles aparecem primeiro. */
  equipamentoIds?: string[];
  buscaInicial?: string;
  moeda?: "BRL" | "USD";
  taxaDolar?: number;
}) {
  const [busca, setBusca] = useState(buscaInicial);
  const [limite, setLimite] = useState(12);

  const chavesNoCarrinho = useMemo(() => new Set(cart.map((i) => i.chave).filter(Boolean) as string[]), [cart]);
  const linhasDeJogo = cart.filter((i) => i.chave?.startsWith("jogo:"));

  const sugeridos = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (q) {
      return jogos.filter((j) => `${j.equipamentoCodigo} ${j.nome} ${j.material ?? ""} ${j.itens.map((i) => i.titulo).join(" ")}`.toLowerCase().includes(q));
    }
    if (equipamentoIds.length) return jogos.filter((j) => equipamentoIds.includes(j.equipamentoId));
    return [];
  }, [busca, jogos, equipamentoIds]);

  const adicionar = (jogo: Jogo) => {
    const novos = itensDoJogo(jogo, { moeda, taxaDolar });
    setCart((prev) => {
      const resultado = [...prev];
      for (const n of novos) {
        const i = resultado.findIndex((x) => x.chave === n.chave);
        if (i >= 0) resultado[i] = { ...resultado[i], quantidade: resultado[i].quantidade + n.quantidade };
        else resultado.push(n);
      }
      return resultado;
    });
  };

  const alterarQtd = (chave: string, delta: number) =>
    setCart((prev) => prev.map((i) => (i.chave === chave ? { ...i, quantidade: Math.max(1, i.quantidade + delta) } : i)));
  const remover = (chave: string) => setCart((prev) => prev.filter((i) => i.chave !== chave));

  if (!disponivel) {
    return <Aviso tipo="alerta">Os jogos de navalhas ficam disponíveis depois da atualização do banco de dados (arquivo 026). Até lá, adicione as navalhas pela lista de peças.</Aviso>;
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-label="Jogos de navalhas">
      <h3 className="text-label text-foreground">Jogos de navalhas</h3>
      <p className="mb-3 mt-0.5 text-small text-muted-foreground">Escolha o jogo do equipamento (cada material é um jogo). As linhas entram no orçamento com número de peças e código.</p>
      <input value={busca} onChange={(e) => { setBusca(e.target.value); setLimite(12); }} aria-label="Buscar jogo de navalhas"
        placeholder="Buscar jogo pelo modelo do moinho (ex.: MGHS 800 A2)"
        className="mb-3 h-10 w-full rounded-lg border border-border bg-background px-3 text-body text-foreground outline-none focus:border-seibt-blue" />

      {sugeridos.length === 0 ? (
        <p className="text-small text-muted-foreground">{busca.trim() ? "Nenhum jogo encontrado." : "Digite o modelo do moinho para ver os jogos de navalhas disponíveis."}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sugeridos.slice(0, limite).map((j) => {
            const jaTem = j.itens.every((i) => chavesNoCarrinho.has(`jogo:${i.id}`));
            return (
              <li key={j.id} className={`rounded-lg border px-3 py-2.5 ${jaTem ? "border-green-300 bg-success-bg/60 dark:border-green-800 dark:bg-green-950/40" : "border-border"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 text-body">
                    <span className="font-medium text-foreground">{j.equipamentoCodigo}</span>
                    <span className="ml-2 text-small text-muted-foreground">Jogo {j.nome}</span>
                    {j.material && <span className="ml-2 rounded bg-seibt-blue-light px-1.5 py-0.5 text-caption text-seibt-navy dark:bg-[#2a3c52] dark:text-[#85acd9]">{j.material}</span>}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-body font-semibold tabular-nums text-foreground">{textoTotalJogo(j, brl)}</span>
                    <button type="button" onClick={() => adicionar(j)}
                      className={`h-8 rounded-lg px-3 text-small font-medium ${jaTem ? "border border-seibt-navy text-seibt-navy hover:bg-muted dark:border-[#85acd9] dark:text-[#85acd9]" : "bg-seibt-navy text-white hover:bg-seibt-navy-dark"}`}>
                      {jaTem ? "Mais um jogo" : "Adicionar jogo"}
                    </button>
                  </div>
                </div>
                <ul className="mt-1.5 list-disc pl-4 text-caption text-muted-foreground">
                  {j.itens.map((i) => <li key={i.id}>{i.titulo} — {doisDigitos(i.pecas)} {i.pecas === 1 ? "peça" : "peças"}{i.codigo ? ` · Cód. ${i.codigo}` : ""}</li>)}
                </ul>
              </li>
            );
          })}
          {sugeridos.length > limite && (
            <li className="text-center">
              <button type="button" onClick={() => setLimite((n) => n + 12)} className="h-9 rounded-lg border border-border bg-card px-4 text-small font-medium text-foreground hover:bg-muted">Mostrar mais ({sugeridos.length - limite} restantes)</button>
            </li>
          )}
        </ul>
      )}

      {linhasDeJogo.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="mb-1.5 text-caption font-medium text-muted-foreground">Linhas de jogos no orçamento</p>
          {linhasDeJogo.map((i) => (
            <div key={chaveItem(i)} className="flex items-center gap-3 border-b border-border/60 py-1.5 last:border-0">
              <span className="min-w-0 flex-1 text-small text-foreground">{i.descricao}</span>
              <span className="flex items-center gap-1.5">
                <button type="button" onClick={() => alterarQtd(i.chave!, -1)} aria-label="Diminuir quantidade" className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"><Minus className="h-3.5 w-3.5" aria-hidden /></button>
                <span className="min-w-[1.5rem] text-center text-body font-medium tabular-nums">{doisDigitos(i.quantidade)}</span>
                <button type="button" onClick={() => alterarQtd(i.chave!, 1)} aria-label="Aumentar quantidade" className="flex h-7 w-7 items-center justify-center rounded-md bg-seibt-navy text-white hover:bg-seibt-navy-dark"><Plus className="h-3.5 w-3.5" aria-hidden /></button>
                <button type="button" onClick={() => remover(i.chave!)} aria-label="Remover linha" className="ml-1 text-muted-foreground hover:text-danger"><Trash2 className="h-4 w-4" aria-hidden /></button>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
