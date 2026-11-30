"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Target, Pencil } from "lucide-react";
import { salvarMeta, type MetaFormState } from "@/app/actions/metas";
import { formatCurrency } from "@/lib/utils";
import { Janela } from "@/components/ui/janela";
import { Aviso } from "@/components/ui/aviso";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { botaoPrimario, botaoSecundario } from "@/components/ui/estilos";
import { cabecalhoTabela } from "@/components/ui/tabela-base";
import { CabecalhoPagina, CampoForm, blocoCls, paginaCls } from "@/components/ui/pagina";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

interface Meta {
  id: string;
  usuario_id: string;
  mes: number;
  ano: number;
  meta_total_brl: number;
  meta_maquinas_brl: number | null;
  meta_pecas_brl: number | null;
  realizado_brl: number;
  realizado_maquinas_brl: number | null;
  realizado_pecas_brl: number | null;
}

interface Vendedor {
  id: string;
  nome: string;
  perfil: string;
}

interface Props {
  metas: Meta[];
  vendedores: Vendedor[];
  mesAtual: number;
  anoAtual: number;
}

/** Faixas de cor do % da meta (inalteradas): 80% ou mais, 50% a 79%, abaixo de 50%. */
const faixa = (pct: number) =>
  pct >= 80
    ? { texto: "text-success-text dark:text-green-300", fundo: "bg-success-bg dark:bg-green-950", barra: "bg-green-600" }
    : pct >= 50
      ? { texto: "text-warning-text dark:text-amber-300", fundo: "bg-warning-bg dark:bg-amber-950", barra: "bg-amber-500" }
      : { texto: "text-danger-text dark:text-red-300", fundo: "bg-danger-bg dark:bg-red-950", barra: "bg-red-500" };

function SubmitMetaBtn() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? "Salvando..." : "Salvar meta"}</button>;
}

function EditarMetaForm({ vendedorId, meta, mes, ano, onClose }: {
  vendedorId: string;
  meta: Meta | null;
  mes: number;
  ano: number;
  onClose: () => void;
}) {
  const [state, action] = useFormState<MetaFormState, FormData>(salvarMeta, {});

  if (state.success) {
    return (
      <div className="flex flex-col gap-4 p-5">
        <Aviso tipo="sucesso">Meta salva com sucesso.</Aviso>
        <div className="flex justify-end"><button onClick={onClose} className={botaoPrimario}>Fechar</button></div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4 p-5">
      <input type="hidden" name="usuario_id" value={vendedorId} />
      <input type="hidden" name="mes" value={mes} />
      <input type="hidden" name="ano" value={ano} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { name: "meta_total_brl", label: "Meta total", defaultValue: meta?.meta_total_brl },
          { name: "meta_maquinas_brl", label: "Meta máquinas", defaultValue: meta?.meta_maquinas_brl },
          { name: "meta_pecas_brl", label: "Meta peças", defaultValue: meta?.meta_pecas_brl },
        ].map((f) => (
          <CampoForm key={f.name} rotulo={f.label} htmlFor={`meta-${f.name}`}>
            <div className={`flex h-10 overflow-hidden rounded-lg border bg-background focus-within:border-seibt-blue ${state.errors?.[f.name] ? "border-danger" : "border-border"}`}>
              <span className="flex items-center border-r border-border bg-muted px-2.5 text-small text-muted-foreground">R$</span>
              <input id={`meta-${f.name}`} type="number" name={f.name} step="0.01" defaultValue={f.defaultValue ?? ""} className="min-w-0 flex-1 bg-transparent px-3 text-body tabular-nums text-foreground outline-none" />
            </div>
            {state.errors?.[f.name] && <span className="text-caption text-danger-text dark:text-red-300">{state.errors[f.name]}</span>}
          </CampoForm>
        ))}
      </div>

      {state.message && <Aviso>{state.message}</Aviso>}

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button type="button" onClick={onClose} className={botaoSecundario}>Cancelar</button>
        <SubmitMetaBtn />
      </div>
    </form>
  );
}

export function MetasGrid({ metas, vendedores, mesAtual, anoAtual }: Props) {
  const [mesSel, setMesSel] = useState(mesAtual);
  const [editando, setEditando] = useState<string | null>(null);
  const abas = useRef<HTMLDivElement>(null);

  // No celular as abas rolam de lado: mantém o mês escolhido à vista.
  useEffect(() => {
    const aba = abas.current?.querySelector<HTMLElement>("[aria-selected=true]");
    if (aba && abas.current) abas.current.scrollLeft = aba.offsetLeft - abas.current.clientWidth / 2 + aba.clientWidth / 2;
  }, [mesSel]);

  // totais anuais
  const metaAnualTotal = metas.reduce((a, m) => a + m.meta_total_brl, 0);
  const realizadoAnualTotal = metas.reduce((a, m) => a + m.realizado_brl, 0);
  const metaAnualPct = metaAnualTotal > 0 ? Math.round((realizadoAnualTotal / metaAnualTotal) * 100) : 0;

  const getMetaVendedor = (userId: string) =>
    metas.find((m) => m.usuario_id === userId && m.mes === mesSel);
  const vendedorEditando = vendedores.find((v) => v.id === editando);

  return (
    <div className={paginaCls}>
      <CabecalhoPagina titulo={`Metas ${anoAtual}`} descricao="Acompanhamento de metas por vendedor e período." />

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Meta anual total", value: formatCurrency(metaAnualTotal), sub: `Equipe completa · ${anoAtual}` },
          { label: "Realizado no ano", value: formatCurrency(realizadoAnualTotal), sub: "Soma de todos os meses" },
          { label: "% da meta anual", value: `${metaAnualPct}%`, sub: `Ritmo: projeção ${formatCurrency(realizadoAnualTotal / Math.max(mesAtual, 1) * 12)}` },
          { label: "Faltam no ano", value: formatCurrency(Math.max(metaAnualTotal - realizadoAnualTotal, 0)), sub: `${12 - mesAtual} ${12 - mesAtual === 1 ? "mês restante" : "meses restantes"}` },
        ].map((item) => (
          <div key={item.label} className={`${blocoCls} px-4 py-3`}>
            <dt className="text-caption text-muted-foreground">{item.label}</dt>
            <dd className="mt-0.5 text-title tabular-nums text-foreground">{item.value}</dd>
            <dd className="text-caption text-muted-foreground">{item.sub}</dd>
          </div>
        ))}
      </dl>

      <div ref={abas} className={`${blocoCls} relative flex gap-1 overflow-x-auto p-1`} role="tablist" aria-label="Mês">
        {MESES.map((m, i) => (
          <button
            key={m}
            role="tab"
            aria-selected={mesSel === i + 1}
            onClick={() => setMesSel(i + 1)}
            className={`h-8 shrink-0 rounded-lg px-3 text-label ${mesSel === i + 1 ? "bg-seibt-navy text-white dark:bg-seibt-blue" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            {m}
          </button>
        ))}
      </div>

      {vendedores.length === 0 ? (
        <EstadoVazio icone={Target} titulo="Nenhum vendedor cadastrado" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vendedores.map((v) => {
            const meta = getMetaVendedor(v.id);
            const pct = meta && meta.meta_total_brl > 0
              ? Math.round((meta.realizado_brl / meta.meta_total_brl) * 100)
              : 0;
            const cor = faixa(pct);

            return (
              <article key={v.id} className={`${blocoCls} flex flex-col`}>
                <div className="flex items-center gap-3 border-b border-border p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-semibold text-foreground">
                    {v.nome.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium text-foreground">{v.nome}</p>
                    <p className="text-caption text-muted-foreground">{v.perfil === "vendedor_interno" ? "Vendedor Interno" : "Representante"}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-label tabular-nums ${meta ? `${cor.fundo} ${cor.texto}` : "bg-muted text-muted-foreground"}`}>{meta ? `${pct}%` : "—"}</span>
                </div>

                <div className="flex-1 p-4">
                  {meta ? (
                    <>
                      <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Meta de ${v.nome}`}>
                        <div className={`h-full rounded-full ${cor.barra}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                      </div>
                      <div className="mb-3 flex flex-wrap justify-between gap-x-3 gap-y-1 text-small">
                        <span className="text-muted-foreground">Realizado: <strong className="font-medium text-foreground">{formatCurrency(meta.realizado_brl)}</strong></span>
                        <span className="text-muted-foreground">Meta: <strong className="font-medium text-foreground">{formatCurrency(meta.meta_total_brl)}</strong></span>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {[
                          { label: "Máquinas", meta: meta.meta_maquinas_brl, real: meta.realizado_maquinas_brl },
                          { label: "Peças", meta: meta.meta_pecas_brl, real: meta.realizado_pecas_brl },
                        ].map((cat) => cat.meta ? (
                          <div key={cat.label} className="flex justify-between gap-3 text-small">
                            <span className="text-muted-foreground">{cat.label}</span>
                            <span className="tabular-nums text-foreground">{formatCurrency(cat.real ?? 0)} <span className="text-muted-foreground">/ {formatCurrency(cat.meta)}</span></span>
                          </div>
                        ) : null)}
                      </div>
                    </>
                  ) : (
                    <p className="py-3 text-center text-small text-muted-foreground">Sem meta cadastrada para este período.</p>
                  )}
                </div>

                <div className="flex justify-end border-t border-border px-4 py-2.5">
                  <button onClick={() => setEditando(v.id)} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-label text-seibt-blue hover:bg-muted">
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar meta
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {vendedores.length > 0 && (
        <section className={blocoCls} aria-label="Comparativo anual">
          <h2 className="px-4 py-3 text-label text-foreground sm:px-5">Comparativo anual</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-body">
              <thead>
                <tr>
                  <th className={`${cabecalhoTabela} sticky left-0 pl-4 sm:pl-5`}>Vendedor</th>
                  {MESES.map((m) => <th key={m} className={`${cabecalhoTabela} text-center`}>{m}</th>)}
                </tr>
              </thead>
              <tbody>
                {vendedores.map((v) => (
                  <tr key={v.id} className="border-t border-border/70">
                    <td className="sticky left-0 whitespace-nowrap bg-card py-2.5 pl-4 pr-3 font-medium sm:pl-5">{v.nome}</td>
                    {MESES.map((_, idx) => {
                      const m = metas.find((mt) => mt.usuario_id === v.id && mt.mes === idx + 1);
                      const pct = m && m.meta_total_brl > 0 ? Math.round((m.realizado_brl / m.meta_total_brl) * 100) : null;
                      const cor = pct !== null ? faixa(pct) : null;
                      return (
                        <td key={idx} className="px-2 py-2.5 text-center">
                          {pct !== null && cor ? (
                            <span className={`rounded-md px-1.5 py-0.5 text-caption font-medium tabular-nums ${cor.fundo} ${cor.texto}`}>{pct}%</span>
                          ) : (
                            <span className="text-caption text-muted-foreground">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {editando && vendedorEditando && (
        <Janela titulo={`Editar meta — ${vendedorEditando.nome} · ${MESES[mesSel - 1]}/${anoAtual}`} aoFechar={() => setEditando(null)} largura="max-w-xl">
          <EditarMetaForm vendedorId={vendedorEditando.id} meta={getMetaVendedor(vendedorEditando.id) ?? null} mes={mesSel} ano={anoAtual} onClose={() => setEditando(null)} />
        </Janela>
      )}
    </div>
  );
}
