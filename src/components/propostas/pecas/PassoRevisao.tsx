"use client";

import { chaveItem } from "@/lib/propostas/jogos-navalha";
import { precoComAjuste } from "@/lib/propostas/revisao";
import type { CartItemInput } from "@/app/actions/propostas-pecas";
import { Aviso } from "@/components/ui/aviso";
import { ControleOrdem, type useArrastarLinhas } from "../useArrastarLinhas";
import { OrganizacaoComercialCampos, type OrganizacaoComercialValor } from "../OrganizacaoComercialCampos";
import { areaCls, campoCls, cartaoCls, rotuloCls, TituloPasso } from "../assistente/ui";

const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Passo 4: revisão dos itens (ordem, desconto/acréscimo), organização comercial e condições. */
export function PassoRevisao(p: {
  cliente: string; maquina: string | null; moeda: "BRL" | "USD";
  cart: CartItemInput[]; arrasto: ReturnType<typeof useArrastarLinhas>; aoMoverIndice: (idx: number, delta: number) => void;
  aoDesconto: (chave: string, v: number) => void; aoAcrescimo: (chave: string, v: number) => void;
  organizacao: OrganizacaoComercialValor; aoOrganizacao: (o: OrganizacaoComercialValor) => void; clienteId: string | null;
  propostasPrincipais: Array<{ id: string; numero_completo: string; cliente_id: string | null }>; representantes: Array<{ id: string; nome: string }>;
  modeloWord: "navalhas" | "pecas";
  condicao: string; aoCondicao: (v: string) => void; prazo: string; aoPrazo: (v: string) => void; validade: string; aoValidade: (v: string) => void;
  observacoes: string; aoObservacoes: (v: string) => void;
  erro: string | null; pendente: boolean; aoConfirmar: () => void;
}) {
  const preco = (i: CartItemInput) => precoComAjuste(i.preco_unitario, i.desconto_pct, i.acrescimo_pct);
  const pct = "h-9 w-20 rounded-lg border bg-background px-2 text-center text-body text-foreground outline-none focus:border-seibt-blue";
  return (
    <div className="flex flex-col gap-4">
      <TituloPasso titulo="Revisão da proposta" />
      <dl className={`${cartaoCls} grid grid-cols-2 gap-4 md:grid-cols-4`}>
        <div><dt className="text-caption text-muted-foreground">Cliente</dt><dd className="text-body font-medium text-foreground">{p.cliente}</dd></div>
        <div><dt className="text-caption text-muted-foreground">Máquina</dt><dd className="text-body font-medium text-foreground">{p.maquina ?? "Não especificada"}</dd></div>
        <div><dt className="text-caption text-muted-foreground">Moeda</dt><dd className="text-body font-medium text-foreground">{p.moeda}</dd></div>
        <div><dt className="text-caption text-muted-foreground">Itens</dt><dd className="text-body font-medium text-foreground">{p.cart.length}</dd></div>
      </dl>

      <section className={cartaoCls} aria-label="Itens selecionados">
        <h3 className="text-label text-foreground">Itens selecionados</h3>
        <p className="mb-2 text-caption text-muted-foreground">Segure a alça (⋮⋮) e arraste para mudar a ordem em que os itens saem no Word.</p>
        {p.cart.map((item, idx) => {
          const chave = chaveItem(item);
          return (
            <div key={chave} {...p.arrasto.propsLinha(chave)} className={`flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-2.5 last:border-0 ${p.arrasto.classeLinha(chave)}`}>
              <ControleOrdem alcaProps={p.arrasto.propsAlca(chave)} indice={idx} total={p.cart.length} onSubir={() => p.aoMoverIndice(idx, -1)} onDescer={() => p.aoMoverIndice(idx, 1)} />
              <div className="min-w-0 flex-1">
                <p className="text-body font-medium text-foreground">{item.descricao}</p>
                <p className="text-caption text-muted-foreground">Cód. {item.codigo} · {item.quantidade}× {fmtBRL(item.preco_unitario)} · IPI {item.ipi_pct.toFixed(2)}%</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-caption text-muted-foreground">Desc. %
                  <input type="number" min={0} max={100} step={0.5} value={item.desconto_pct ?? 0} onChange={(e) => p.aoDesconto(chave, Number(e.target.value.replace(",", ".")) || 0)}
                    className={`${pct} ${(item.desconto_pct ?? 0) > 0 ? "border-green-600" : "border-border"}`} />
                </label>
                <label className="flex items-center gap-1.5 text-caption text-muted-foreground" title="Margem sobre o preço de tabela. O cliente vê só o preço final; a % aparece no Word interno.">Acrésc. %
                  <input type="number" min={0} max={1000} step={0.5} value={item.acrescimo_pct ?? 0} onChange={(e) => p.aoAcrescimo(chave, Number(e.target.value.replace(",", ".")) || 0)}
                    className={`${pct} ${(item.acrescimo_pct ?? 0) > 0 ? "border-amber-600" : "border-border"}`} />
                </label>
                <span className="w-28 text-right font-mono text-body font-medium tabular-nums">{fmtBRL(preco(item) * item.quantidade)}</span>
              </div>
            </div>
          );
        })}
      </section>

      <section className={cartaoCls} aria-label="Organização comercial">
        <h3 className="mb-3 text-label text-foreground">Organização comercial</h3>
        <OrganizacaoComercialCampos valor={p.organizacao} onChange={p.aoOrganizacao} clienteId={p.clienteId} propostasPrincipais={p.propostasPrincipais} representantes={p.representantes} />
      </section>

      <section className={`${cartaoCls} flex flex-col gap-4`} aria-label="Condições">
        <p className="text-caption text-muted-foreground">Modelo do Word: <span className="font-medium text-foreground">{p.modeloWord === "navalhas" ? "Proposta de Navalhas" : "Proposta de Peneiras / Peças"}</span></p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className={rotuloCls}>Condição de pagamento<input value={p.condicao} onChange={(e) => p.aoCondicao(e.target.value)} className={campoCls} /></label>
          <label className={rotuloCls}>Prazo de entrega<input value={p.prazo} onChange={(e) => p.aoPrazo(e.target.value)} className={campoCls} /></label>
          <label className={rotuloCls}>Válida até<input type="date" value={p.validade} onChange={(e) => p.aoValidade(e.target.value)} className={campoCls} /></label>
        </div>
        <label className={rotuloCls}>Observações<textarea rows={2} value={p.observacoes} onChange={(e) => p.aoObservacoes(e.target.value)} placeholder="Notas internas" className={areaCls} /></label>
      </section>

      {p.erro && <Aviso tipo="erro">{p.erro}</Aviso>}
      <div className="flex justify-end">
        <button type="button" onClick={p.aoConfirmar} disabled={p.pendente || p.cart.length === 0} className="h-11 rounded-lg bg-seibt-navy px-6 text-label text-white hover:bg-seibt-navy-dark disabled:opacity-50">
          {p.pendente ? "Criando proposta…" : "Confirmar e criar proposta"}
        </button>
      </div>
    </div>
  );
}
