"use client";

import { formatCurrency } from "@/lib/utils";
import { chaveItem } from "@/lib/propostas/jogos-navalha";
import { precoComAjuste } from "@/lib/propostas/revisao";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import { ControleOrdem, type useArrastarLinhas } from "../useArrastarLinhas";
import { OrganizacaoComercialCampos, type OrganizacaoComercialValor } from "../OrganizacaoComercialCampos";
import { areaCls, campoCls, cartaoCls, rotuloCls, TituloPasso } from "../assistente/ui";

/** Passo 5: organização comercial, condições e revisão dos itens com desconto ou acréscimo por item. */
export function PassoCondicoes(p: {
  organizacao: OrganizacaoComercialValor; aoOrganizacao: (o: OrganizacaoComercialValor) => void;
  clienteId: string;
  propostasPrincipais: Array<{ id: string; numero_completo: string; cliente_id: string | null }>;
  representantes: Array<{ id: string; nome: string }>;
  condicao: string; aoCondicao: (v: string) => void;
  prazo: string; aoPrazo: (v: string) => void;
  validade: string; aoValidade: (v: string) => void;
  obs: string; aoObs: (v: string) => void;
  itens: CartItemInput[];
  chavesNaOrdem: string[];
  arrasto: ReturnType<typeof useArrastarLinhas>;
  aoMover: (de: string, para: string) => void;
  aoDesconto: (chave: string, v: number) => void;
  aoAcrescimo: (chave: string, v: number) => void;
  subtotal: number; ipiTotal: number;
  pendente: boolean; aoFinalizar: () => void;
  rotuloFinalizar: string;
}) {
  const precoFinal = (i: CartItemInput) => precoComAjuste(i.preco_unitario, i.desconto_pct, i.acrescimo_pct);
  const pct = "h-9 w-20 rounded-lg border bg-background px-2 text-center text-body text-foreground outline-none focus:border-seibt-blue";
  return (
    <div className="flex flex-col gap-4">
      <TituloPasso titulo="Condições comerciais" texto="Revise os itens e informe as condições da proposta." />
      <section className={cartaoCls} aria-label="Organização comercial">
        <h3 className="mb-3 text-label text-foreground">Organização comercial</h3>
        <OrganizacaoComercialCampos valor={p.organizacao} onChange={p.aoOrganizacao} clienteId={p.clienteId || null} propostasPrincipais={p.propostasPrincipais} representantes={p.representantes} />
      </section>

      <section className={`${cartaoCls} grid grid-cols-1 gap-4 md:grid-cols-3`} aria-label="Condições">
        <label className={rotuloCls}>Condição de pagamento<textarea value={p.condicao} onChange={(e) => p.aoCondicao(e.target.value)} rows={4} placeholder="Ex.: 30/60/90 dias" className={areaCls} /></label>
        <label className={rotuloCls}>Prazo de entrega<textarea value={p.prazo} onChange={(e) => p.aoPrazo(e.target.value)} rows={4} placeholder="Ex.: 90 dias úteis" className={areaCls} /></label>
        <label className={rotuloCls}>Válida até<input type="date" value={p.validade} onChange={(e) => p.aoValidade(e.target.value)} className={campoCls} /></label>
        <label className={`${rotuloCls} md:col-span-3`}>Observações<textarea value={p.obs} onChange={(e) => p.aoObs(e.target.value)} rows={3} placeholder="Observações adicionais" className={areaCls} /></label>
      </section>

      <section className={cartaoCls} aria-label="Resumo da proposta">
        <h3 className="mb-3 text-label text-foreground">Resumo da proposta</h3>
        <div className="-mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full min-w-[760px] text-body">
            <thead>
              <tr>
                {["Ordem", "Descrição", "Qtd.", "Preço tabela", "Desc. %", "Acrésc. %", "Preço final", "Total"].map((h) => (
                  <th key={h} className={`bg-muted px-3 py-2.5 text-caption font-medium text-muted-foreground ${["Qtd.", "Preço tabela", "Preço final", "Total"].includes(h) ? "text-right" : "text-left"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {p.itens.map((item, i) => {
                const chave = chaveItem(item);
                return (
                  <tr key={chave} {...p.arrasto.propsLinha(chave)} className={`border-t border-border/70 ${p.arrasto.classeLinha(chave)}`}>
                    <td className="w-14 px-2 py-2">
                      <ControleOrdem alcaProps={p.arrasto.propsAlca(chave)} indice={i} total={p.itens.length}
                        onSubir={() => p.aoMover(chave, p.chavesNaOrdem[i - 1]!)} onDescer={() => p.aoMover(chave, p.chavesNaOrdem[i + 1]!)} />
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-foreground">{item.descricao}</p>
                      {item.observacao && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-caption text-muted-foreground">{item.observacao}</p>}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{item.quantidade}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{formatCurrency(item.preco_unitario)}</td>
                    <td className="px-2 py-2">
                      <input type="number" min={0} max={100} step={0.5} value={item.desconto_pct ?? 0} aria-label={`Desconto de ${item.descricao}`}
                        onChange={(e) => p.aoDesconto(chave, Math.min(100, Math.max(0, Number(e.target.value.replace(",", ".")) || 0)))}
                        className={`${pct} ${(item.desconto_pct ?? 0) > 0 ? "border-green-600" : "border-border"}`} />
                    </td>
                    <td className="px-2 py-2">
                      <input type="number" min={0} max={1000} step={0.5} value={item.acrescimo_pct ?? 0} aria-label={`Acréscimo de ${item.descricao}`}
                        title="Margem sobre o preço de tabela. O cliente vê só o preço final; a % aparece no Word interno."
                        onChange={(e) => p.aoAcrescimo(chave, Math.min(1000, Math.max(0, Number(e.target.value.replace(",", ".")) || 0)))}
                        className={`${pct} ${(item.acrescimo_pct ?? 0) > 0 ? "border-amber-600" : "border-border"}`} />
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{formatCurrency(precoFinal(item))}</td>
                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{formatCurrency(precoFinal(item) * item.quantidade)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto mt-3 flex w-full max-w-xs flex-col gap-1 text-body">
          <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatCurrency(p.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">IPI estimado</dt><dd className="tabular-nums">{formatCurrency(p.ipiTotal)}</dd></div>
          <div className="mt-1 flex justify-between border-t border-border pt-2 text-title"><dt>Total</dt><dd className="tabular-nums">{formatCurrency(p.subtotal + p.ipiTotal)}</dd></div>
        </dl>
      </section>

      <div className="flex justify-end">
        <button type="button" onClick={p.aoFinalizar} disabled={p.pendente} className="h-11 rounded-lg bg-seibt-navy px-6 text-label text-white hover:bg-seibt-navy-dark disabled:opacity-60">
          {p.pendente ? "Criando proposta…" : p.rotuloFinalizar}
        </button>
      </div>
    </div>
  );
}
