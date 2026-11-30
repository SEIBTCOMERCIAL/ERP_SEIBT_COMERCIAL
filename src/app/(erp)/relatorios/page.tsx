import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import { buscarTodos } from "@/lib/supabase/buscar-todos";
import { STATUS_ABERTOS, STATUS_LABELS, TIPO_LABELS } from "@/lib/propostas/crm";
import { indicadoresRelatorio, type PropostaRelatorio, type Resumo } from "@/lib/relatorios/indicadores";

export const dynamic = "force-dynamic";

const bloco = "rounded-xl border border-border bg-card p-4 sm:p-5";
const th = "px-3 py-2 text-left text-caption font-medium text-muted-foreground";

function TabelaResumo({ titulo, rotulo, linhas }: { titulo: string; rotulo: string; linhas: Array<[string, Resumo]> }) {
  return (
    <section className={bloco} aria-label={titulo}>
      <h2 className="mb-3 text-label text-foreground">{titulo}</h2>
      <div className="-mx-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[300px] text-body">
          <thead><tr className="border-b border-border"><th className={`${th} pl-4 sm:pl-5`}>{rotulo}</th><th className={`${th} text-right`}>Qtd</th><th className={`${th} pr-4 text-right sm:pr-5`}>Volume</th></tr></thead>
          <tbody>
            {linhas.map(([chave, dados]) => (
              <tr key={chave} className="border-b border-border/70 last:border-0">
                <td className="py-2 pl-4 pr-3 text-small sm:pl-5">{chave}</td>
                <td className="px-3 py-2 text-right font-medium tabular-nums">{dados.qtd}</td>
                <td className="whitespace-nowrap py-2 pl-3 pr-4 text-right text-small tabular-nums sm:pr-5">{formatCurrency(dados.valor)}{dados.valorUsd > 0 && <span className="block text-caption text-muted-foreground">+ {formatCurrency(dados.valorUsd, "USD")}</span>}</td>
              </tr>
            ))}
            {linhas.length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-small text-muted-foreground">Sem propostas no período.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function RelatoriosPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;

  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const ano = hoje.slice(0, 4);
  const inicioAno = `${ano}-01-01`;

  // Abertas (para o pipeline, igual ao Dashboard) + criadas ou fechadas no ano.
  const base = "id, status, tipo, valor_total, moeda, criado_em, fechada_em, responsavel:responsavel_id(nome), cliente:cliente_id(razao_social, estado)";
  const filtro = `status.in.(${Array.from(STATUS_ABERTOS).join(",")}),criado_em.gte.${inicioAno},fechada_em.gte.${inicioAno}`;
  const consulta = (campos: string) => buscarTodos((de, ate) => supabase.from("propostas").select(campos).is("deleted_at", null).or(filtro).order("id").range(de, ate));
  let propostas: PropostaRelatorio[];
  try {
    propostas = (await consulta(`${base}, papel, proposta_principal_id`)) as PropostaRelatorio[];
  } catch {
    // Antes do arquivo 022 (sem alternativas), cada proposta conta como um negócio.
    propostas = (await consulta(base)) as PropostaRelatorio[];
  }

  const r = indicadoresRelatorio(propostas, ano, hoje.slice(0, 7));
  const usd = (v: number) => (v > 0 ? ` + ${formatCurrency(v, "USD")}` : "");

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Relatórios {ano}</h1>
        <p className="mt-0.5 text-small text-muted-foreground">Mesma regra de Propostas e do Dashboard: cada negócio conta uma vez, dólar à parte, vendas pela data de fechamento.</p>
      </header>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Pipeline aberto", value: formatCurrency(r.pipeline), apoio: `${r.negociosAbertos} ${r.negociosAbertos === 1 ? "negócio" : "negócios"}${usd(r.pipelineUsd)}` },
          { label: "Vendido no ano", value: formatCurrency(r.vendidoAno), apoio: usd(r.vendidoAnoUsd).replace(" + ", "+ ") || "pela data de fechamento" },
          { label: "Vendido no mês", value: formatCurrency(r.vendidoMes), apoio: usd(r.vendidoMesUsd).replace(" + ", "+ ") || "pela data de fechamento" },
          { label: "Conversão", value: `${r.conversao}%`, apoio: `${r.ganhos} ganhos · ${r.perdidos} perdidos (por negócio)` },
        ].map(({ label, value, apoio }) => (
          <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-title tabular-nums text-foreground">{value}</dd>
            <dd className="text-caption text-muted-foreground">{apoio}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TabelaResumo titulo="Propostas do ano por situação" rotulo="Situação" linhas={r.porStatus.map(([k, v]) => [STATUS_LABELS[k] ?? k, v])} />
        <TabelaResumo titulo="Propostas do ano por tipo" rotulo="Tipo" linhas={r.porTipo.map(([k, v]) => [TIPO_LABELS[k] ?? k, v])} />

        <section className={bloco} aria-label="Ranking de vendedores">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-label text-foreground">Ranking de vendedores (vendas no ano)</h2>
            <Link href="/metas" className="text-small text-seibt-blue hover:underline">Ver metas</Link>
          </div>
          {r.ranking.length === 0 ? (
            <p className="py-3 text-center text-small text-muted-foreground">Sem vendas no período.</p>
          ) : (
            <ol className="divide-y divide-border/70">
              {r.ranking.map((v, i) => (
                <li key={v.nome} className="flex items-center gap-3 py-2">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption font-semibold ${i === 0 ? "bg-warning-bg text-warning-text dark:bg-amber-950 dark:text-amber-300" : "bg-muted text-foreground"}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-body font-medium">{v.nome}</span>
                  <span className="text-right">
                    <span className="block text-small font-medium tabular-nums text-foreground">{formatCurrency(v.valor)}{usd(v.valorUsd)}</span>
                    <span className="block text-caption text-muted-foreground">{v.vendidas} {v.vendidas === 1 ? "venda" : "vendas"}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={bloco} aria-label="Distribuição por estado">
          <h2 className="mb-3 text-label text-foreground">Vendas no ano por estado</h2>
          {r.estados.length === 0 ? (
            <p className="py-3 text-center text-small text-muted-foreground">Sem dados no período.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {r.estados.map(([estado, qtd]) => {
                const maxQtd = r.estados[0]?.[1] ?? 1;
                return (
                  <li key={estado}>
                    <div className="mb-1 flex justify-between text-small">
                      <span className="font-medium text-foreground">{estado}</span>
                      <span className="text-muted-foreground">{qtd} {qtd === 1 ? "venda" : "vendas"}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div className="h-full rounded-full bg-seibt-navy dark:bg-seibt-blue" style={{ width: `${(qtd / maxQtd) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
