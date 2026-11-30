import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

const bloco = "rounded-xl border border-border bg-card p-4 sm:p-5";
const th = "px-3 py-2 text-left text-caption font-medium text-muted-foreground";

function TabelaResumo({ titulo, rotulo, linhas }: { titulo: string; rotulo: string; linhas: Array<[string, { qtd: number; valor: number }]> }) {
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
                <td className="whitespace-nowrap py-2 pl-3 pr-4 text-right text-small tabular-nums sm:pr-5">{formatCurrency(dados.valor)}</td>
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

  const hoje = new Date();
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString();
  const inicioAno = new Date(hoje.getFullYear(), 0, 1).toISOString();

  const { data: propostas } = await supabase
    .from("propostas")
    .select("id, status, tipo, valor_total, moeda, criado_em, fechada_em, responsavel:responsavel_id(nome), cliente:cliente_id(razao_social, estado)")
    .is("deleted_at", null)
    .gte("criado_em", inicioAno)
    .order("criado_em", { ascending: false });

  const all = propostas ?? [];

  const totalPipeline = all
    .filter((p: { status: string }) => !["vendida", "perdida", "desistencia"].includes(p.status))
    .reduce((a: number, p: { valor_total: number | null }) => a + (p.valor_total ?? 0), 0);
  const totalVendidoAno = all
    .filter((p: { status: string }) => p.status === "vendida")
    .reduce((a: number, p: { valor_total: number | null }) => a + (p.valor_total ?? 0), 0);
  const totalVendidoMes = all
    .filter((p: { status: string; fechada_em: string | null }) => p.status === "vendida" && p.fechada_em && p.fechada_em >= inicioMes)
    .reduce((a: number, p: { valor_total: number | null }) => a + (p.valor_total ?? 0), 0);
  const taxaConversao = all.length > 0
    ? Math.round((all.filter((p: { status: string }) => p.status === "vendida").length / all.length) * 100)
    : 0;

  // Propostas por status
  const byStatus: Record<string, { qtd: number; valor: number }> = {};
  all.forEach((p: { status: string; valor_total: number | null }) => {
    if (!byStatus[p.status]) byStatus[p.status] = { qtd: 0, valor: 0 };
    byStatus[p.status].qtd++;
    byStatus[p.status].valor += p.valor_total ?? 0;
  });

  // Propostas por tipo
  const byTipo: Record<string, { qtd: number; valor: number }> = {};
  all.forEach((p: { tipo: string; valor_total: number | null }) => {
    if (!byTipo[p.tipo]) byTipo[p.tipo] = { qtd: 0, valor: 0 };
    byTipo[p.tipo].qtd++;
    byTipo[p.tipo].valor += p.valor_total ?? 0;
  });

  // Vendedores ranking
  const byVendedor: Record<string, { nome: string; vendidas: number; valor: number }> = {};
  all
    .filter((p: { status: string }) => p.status === "vendida")
    .forEach((p: { responsavel: { nome: string } | null; valor_total: number | null }) => {
      const nome = p.responsavel?.nome ?? "Desconhecido";
      if (!byVendedor[nome]) byVendedor[nome] = { nome, vendidas: 0, valor: 0 };
      byVendedor[nome].vendidas++;
      byVendedor[nome].valor += p.valor_total ?? 0;
    });

  const rankVendedor = Object.values(byVendedor).sort((a, b) => b.valor - a.valor);

  // Por estado
  const byEstado: Record<string, number> = {};
  all
    .filter((p: { status: string }) => p.status === "vendida")
    .forEach((p: { cliente: { estado: string | null } | null }) => {
      const est = p.cliente?.estado ?? "N/D";
      byEstado[est] = (byEstado[est] ?? 0) + 1;
    });
  const rankEstado = Object.entries(byEstado).sort((a, b) => b[1] - a[1]).slice(0, 8);

  const STATUS_LABEL: Record<string, string> = {
    rascunho: "Rascunho", elaboracao: "Em Elaboração", enviada: "Enviada",
    em_negociacao: "Em Negociação", vendida: "Vendida", perdida: "Perdida",
    desistencia: "Desistência", stand_by: "Stand-by", aguardando_precificacao: "Ag. Precificação",
  };

  const TIPO_LABEL: Record<string, string> = {
    maquina: "Máquina", pecas: "Peças", exportacao: "Exportação",
    sistema: "Sistema", servico: "Serviço", mista: "Mista",
  };

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Relatórios {hoje.getFullYear()}</h1>
        <p className="mt-0.5 text-small text-muted-foreground">Visão consolidada do desempenho comercial (propostas criadas no ano).</p>
      </header>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Pipeline aberto", value: formatCurrency(totalPipeline) },
          { label: "Vendido (ano)", value: formatCurrency(totalVendidoAno) },
          { label: "Vendido (mês)", value: formatCurrency(totalVendidoMes) },
          { label: "Taxa de conversão", value: `${taxaConversao}%` },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-title tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TabelaResumo titulo="Propostas por situação" rotulo="Situação" linhas={Object.entries(byStatus).sort((a, b) => b[1].valor - a[1].valor).map(([k, v]) => [STATUS_LABEL[k] ?? k, v])} />
        <TabelaResumo titulo="Propostas por tipo" rotulo="Tipo" linhas={Object.entries(byTipo).sort((a, b) => b[1].valor - a[1].valor).map(([k, v]) => [TIPO_LABEL[k] ?? k, v])} />

        <section className={bloco} aria-label="Ranking de vendedores">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-label text-foreground">Ranking de vendedores (vendas)</h2>
            <Link href="/metas" className="text-small text-seibt-blue hover:underline">Ver metas</Link>
          </div>
          {rankVendedor.length === 0 ? (
            <p className="py-3 text-center text-small text-muted-foreground">Sem vendas no período.</p>
          ) : (
            <ol className="divide-y divide-border/70">
              {rankVendedor.map((v, i) => (
                <li key={v.nome} className="flex items-center gap-3 py-2">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption font-semibold ${i === 0 ? "bg-warning-bg text-warning-text dark:bg-amber-950 dark:text-amber-300" : "bg-muted text-foreground"}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-body font-medium">{v.nome}</span>
                  <span className="text-right">
                    <span className="block text-small font-medium tabular-nums text-foreground">{formatCurrency(v.valor)}</span>
                    <span className="block text-caption text-muted-foreground">{v.vendidas} {v.vendidas === 1 ? "venda" : "vendas"}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={bloco} aria-label="Distribuição por estado">
          <h2 className="mb-3 text-label text-foreground">Vendas por estado</h2>
          {rankEstado.length === 0 ? (
            <p className="py-3 text-center text-small text-muted-foreground">Sem dados no período.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {rankEstado.map(([estado, qtd]) => {
                const maxQtd = rankEstado[0]?.[1] ?? 1;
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
