"use client";

import { Check, X } from "lucide-react";
import { rotulosPainel } from "@/lib/produtos/painel";
import { compararPorTamanho, tituloComSeparador } from "@/lib/produto-titulo";
import { formatCurrency } from "@/lib/utils";
import type { ProdutoComDetalhes } from "@/types/database";
import { campoCls, Quantidade, TituloPasso } from "../assistente/ui";
import { OPCOES_PAINEL, precoPainel, rotuloOpcaoPainel, temPainel, type MaquinaEscolhida, type OpcaoPainel } from "./regras";

/** Passo 3: um ou mais equipamentos, cada um com quantidade e painel. */
export function PassoEquipamentos({ maquinas, escolhidas, voltagemChecklist, busca, aoBuscar, linha, aoLinha, visiveis, aoMostrarMais, aoAlternar, aoRemover, aoPainel, aoQuantidade }: {
  maquinas: ProdutoComDetalhes[];
  escolhidas: MaquinaEscolhida[];
  voltagemChecklist: string;
  busca: string; aoBuscar: (t: string) => void;
  linha: string; aoLinha: (l: string) => void;
  visiveis: number; aoMostrarMais: () => void;
  aoAlternar: (m: ProdutoComDetalhes) => void;
  aoRemover: (id: string) => void;
  aoPainel: (id: string, p: OpcaoPainel) => void;
  aoQuantidade: (id: string, delta: number) => void;
}) {
  const linhas = Array.from(new Set(maquinas.map((m) => m.linha).filter((l): l is string => Boolean(l)))).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const q = busca.toLowerCase();
  const filtradas = maquinas
    .filter((m) => (!linha || m.linha === linha) && (m.codigo.toLowerCase().includes(q) || m.descricao.toLowerCase().includes(q) || Boolean(m.linha?.toLowerCase().includes(q))))
    .sort((a, b) => compararPorTamanho(a.codigo, b.codigo));

  return (
    <div>
      <TituloPasso titulo="Equipamentos" texto="Escolha um ou mais equipamentos (moinhos, esteiras, exaustores, silos, cabines etc.). Clique de novo para tirar. Navalhas, peneiras e peças entram no próximo passo." />

      {escolhidas.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Equipamentos escolhidos">
          {escolhidas.map((e) => {
            const m = maquinas.find((x) => x.id === e.id);
            if (!m) return null;
            const pendente = temPainel(m) && e.painel === null;
            return (
              <span key={e.id} className={`inline-flex items-center gap-1.5 rounded-full border bg-card py-1 pl-3 pr-1 text-small font-medium text-foreground ${pendente ? "border-amber-400" : "border-border"}`}>
                {e.quantidade > 1 ? `${e.quantidade}× ` : ""}{tituloComSeparador(m.codigo)}
                {pendente && <span className="text-caption text-warning-text dark:text-amber-300">· escolha o painel</span>}
                <button type="button" onClick={() => aoRemover(e.id)} aria-label={`Remover ${m.codigo}`} className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"><X className="h-3 w-3" aria-hidden /></button>
              </span>
            );
          })}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2.5">
        <input value={busca} onChange={(e) => aoBuscar(e.target.value)} placeholder="Buscar por modelo (ex.: MGHS 300 A2, esteira, exaustor) ou linha" aria-label="Buscar equipamento" className={`${campoCls} min-w-[220px] flex-1`} />
        <select value={linha} onChange={(e) => aoLinha(e.target.value)} aria-label="Filtrar por linha" className={`${campoCls} w-auto min-w-[12rem]`}>
          <option value="">Todas as linhas</option>
          {linhas.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {filtradas.slice(0, visiveis).map((m) => {
          const specs = m.specs as Record<string, string | number> | null;
          const escolhida = escolhidas.find((e) => e.id === m.id);
          return (
            <li key={m.id} className={`flex flex-col rounded-xl border bg-card ${escolhida ? "border-seibt-blue ring-1 ring-seibt-blue/30" : "border-border"}`}>
              <button type="button" onClick={() => aoAlternar(m)} aria-pressed={Boolean(escolhida)} className="flex flex-col items-start gap-1 p-4 text-left">
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="text-caption text-muted-foreground">{m.linha ?? "—"}</span>
                  {escolhida && <Check className="h-4 w-4 text-seibt-blue" aria-hidden />}
                </span>
                <span className="text-body font-medium text-foreground">{tituloComSeparador(m.codigo)}</span>
                {specs && (specs.potencia_cv || specs.capacidade_kgh || specs.tensao) && (
                  <span className="text-caption text-muted-foreground">{[specs.potencia_cv ? `${specs.potencia_cv} CV` : null, specs.capacidade_kgh ? `${specs.capacidade_kgh} kg/h` : null, specs.tensao ? String(specs.tensao) : null].filter(Boolean).join(" · ")}</span>
                )}
                <span className="mt-1 text-body font-semibold tabular-nums text-foreground">{formatCurrency(m.preco_brl ?? 0)}{temPainel(m) && <span className="ml-1.5 text-caption font-normal text-muted-foreground">sem painel</span>}</span>
              </button>

              {escolhida && (
                <div className="flex flex-col gap-3 border-t border-dashed border-border px-4 pb-4 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-caption font-medium text-muted-foreground">Quantidade</span>
                    <Quantidade valor={escolhida.quantidade} rotulo={`a quantidade de ${m.codigo}`} aoMenos={() => aoQuantidade(m.id, -1)} aoMais={() => aoQuantidade(m.id, 1)} />
                  </div>
                  {temPainel(m) ? (
                    <fieldset className="flex flex-col gap-1.5">
                      <legend className="text-caption font-medium text-muted-foreground">Painel elétrico NR-12<span className="text-danger"> *</span></legend>
                      <p className="text-caption text-muted-foreground">{rotulosPainel(m.linha).compartilhado ? "Painel compartilhado (valor menor) ou dedicado (valor maior)" : `Voltagem do checklist: ${voltagemChecklist || "—"}`}</p>
                      {OPCOES_PAINEL.map((op) => {
                        const preco = op.valor === "sem" ? null : precoPainel(m, op.valor);
                        const indisponivel = op.valor !== "sem" && preco == null;
                        const ativo = escolhida.painel === op.valor;
                        return (
                          <label key={op.valor} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-small ${ativo ? "border-seibt-blue bg-seibt-blue-light font-medium dark:bg-[#2a3c52]" : "border-border"} ${indisponivel ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-muted"}`}>
                            <span className="flex items-center gap-2 text-foreground">
                              <input type="radio" name={`painel-${m.id}`} disabled={indisponivel} checked={ativo} onChange={() => aoPainel(m.id, op.valor)} className="h-4 w-4 accent-seibt-navy" />
                              {rotuloOpcaoPainel(m, op)}
                            </span>
                            {op.valor !== "sem" && <span className="whitespace-nowrap tabular-nums text-foreground">{preco != null ? `+ ${formatCurrency(preco)}` : "sem preço"}</span>}
                          </label>
                        );
                      })}
                    </fieldset>
                  ) : <p className="text-caption text-muted-foreground">Este item não tem preço de painel cadastrado — segue sem painel.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {filtradas.length === 0 && <p className="py-6 text-center text-small text-muted-foreground">Nenhum equipamento encontrado.</p>}
      {filtradas.length > visiveis && (
        <div className="mt-4 text-center">
          <button type="button" onClick={aoMostrarMais} className="h-10 rounded-lg border border-border bg-card px-4 text-label text-foreground hover:bg-muted">Mostrar mais ({filtradas.length - visiveis} restantes)</button>
        </div>
      )}
    </div>
  );
}
