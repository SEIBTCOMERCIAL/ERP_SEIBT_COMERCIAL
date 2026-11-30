import type { Metadata } from "next";
import Link from "next/link";
import { Search, AlertCircle, Check, CheckCircle, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PropostaTipoBadge } from "@/components/propostas/StatusBadge";
import { STATUS_LABELS } from "@/lib/propostas/crm";
import { RegistrarPedidoDEZForm } from "@/components/pedidos/RegistrarPedidoDEZForm";

export const metadata: Metadata = { title: "Confirmar Pedido DEZ" };

export default async function ReconciliarDEZPage({
  searchParams,
}: {
  searchParams: { numero?: string; erro?: string };
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;

  // Busca proposta pelo numero_completo (URL param)
  let proposta: {
    id: string; numero_completo: string; tipo: string; status: string;
    valor_total: number | null; moeda: string; numero_pedido_dez: string | null;
    contato_nome: string | null; cliente_id: string | null;
  } | null = null;

  let clienteNome: string | null = null;

  if (searchParams.numero) {
    const { data: p } = await supabase
      .from("propostas")
      .select("id, numero_completo, tipo, status, valor_total, moeda, numero_pedido_dez, contato_nome, cliente_id, responsavel_id")
      .eq("numero_completo", searchParams.numero.toUpperCase())
      .is("deleted_at", null)
      .single();

    proposta = p ?? null;

    if (proposta?.cliente_id) {
      const { data: c } = await supabase
        .from("clientes")
        .select("razao_social")
        .eq("id", proposta.cliente_id)
        .single();
      clienteNome = c?.razao_social ?? null;
    }
  }

  // Pedidos recentes (últimos 7 dias)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: pedidosRaw } = await supabase
    .from("pedidos")
    .select("id, numero_dez, valor, data_pedido, registrado_em, proposta_id, cliente_id")
    .gte("registrado_em", sevenDaysAgo)
    .eq("estornado", false)
    .order("registrado_em", { ascending: false })
    .limit(10);

  const pedidos = (pedidosRaw ?? []) as Array<{
    id: string; numero_dez: string; valor: number | null;
    data_pedido: string | null; registrado_em: string;
    proposta_id: string | null; cliente_id: string | null;
  }>;

  // Enriquece pedidos com proposta + cliente
  const propIds = pedidos.map((p) => p.proposta_id).filter(Boolean) as string[];
  const clienteIds = pedidos.map((p) => p.cliente_id).filter(Boolean) as string[];

  const [{ data: propostasRaw }, { data: clientesRaw }] = await Promise.all([
    propIds.length
      ? supabase.from("propostas").select("id, numero_completo, tipo, valor_total").in("id", propIds)
      : Promise.resolve({ data: [] }),
    clienteIds.length
      ? supabase.from("clientes").select("id, razao_social").in("id", clienteIds)
      : Promise.resolve({ data: [] }),
  ]);

  const propostas = new Map(
    ((propostasRaw ?? []) as Array<{ id: string; numero_completo: string; tipo: string; valor_total: number | null }>)
      .map((p) => [p.id, p])
  );
  const clientes = new Map(
    ((clientesRaw ?? []) as Array<{ id: string; razao_social: string }>)
      .map((c) => [c.id, c.razao_social])
  );

  const propostaJaVendida = proposta?.numero_pedido_dez != null;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Confirmar pedido DEZ</h1>
          <p className="mt-0.5 text-small text-muted-foreground">
            Vincula o número do pedido DEZ a uma proposta e marca como Vendida — somente Admin
          </p>
        </div>
        <Link href="/propostas" className="flex items-center gap-1.5 text-caption text-seibt-blue hover:underline">
          <ChevronRight className="h-3 w-3 rotate-180" />
          Voltar às propostas
        </Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Coluna principal — form */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          {/* Header do card */}
          <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
              <Check className="h-4 w-4 text-muted-foreground" />
            </span>
            <div>
              <p className="text-label text-foreground">Confirmar pedido no ERP</p>
              <p className="text-caption text-muted-foreground">Informe o número do pedido DEZ e o valor real fechado</p>
            </div>
          </div>

          <div className="flex flex-col gap-5 p-4 sm:p-6">
            {/* Busca por proposta */}
            <div>
              <label htmlFor="busca-numero" className="mb-1.5 block text-caption font-medium text-muted-foreground">Buscar proposta</label>
              <form method="GET" className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    id="busca-numero"
                    name="numero"
                    defaultValue={searchParams.numero}
                    placeholder="Ex: 1124/2026"
                    className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 font-mono text-body text-foreground outline-none placeholder:text-muted-foreground focus:border-seibt-blue"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-seibt-navy px-4 text-label text-white hover:bg-seibt-navy-dark"
                >
                  Buscar
                </button>
              </form>
            </div>

            {/* Proposta encontrada */}
            {searchParams.numero && !proposta && (
              <div role="alert" className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-danger-bg px-4 py-3 text-danger-text dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="text-body">
                  Proposta <strong className="font-mono">{searchParams.numero.toUpperCase()}</strong> não encontrada.
                  Verifique o número e tente novamente.
                </p>
              </div>
            )}

            {proposta && (
              <>
                {/* Info da proposta */}
                <div className="rounded-xl border border-green-200 bg-success-bg p-4 dark:border-green-900 dark:bg-green-950">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle className="h-4 w-4 text-success-text dark:text-green-300 shrink-0" />
                    <p className="text-label text-success-text dark:text-green-300">Proposta encontrada</p>
                  </div>
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                    {[
                      { label: "Proposta", value: <span className="font-mono font-bold">{proposta.numero_completo}</span> },
                      { label: "Tipo",     value: <PropostaTipoBadge tipo={proposta.tipo} /> },
                      { label: "Cliente",  value: clienteNome ?? proposta.contato_nome ?? "—" },
                      { label: "Valor",    value: proposta.valor_total != null ? formatCurrency(proposta.valor_total) : "—" },
                      { label: "Situação", value: STATUS_LABELS[proposta.status] ?? proposta.status },
                    ].map(({ label, value }) => (
                      <div key={label}>
                        <dt className="text-caption text-muted-foreground">{label}</dt>
                        <dd className="mt-0.5 text-body font-medium text-foreground">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {/* Já tem pedido DEZ */}
                {propostaJaVendida ? (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-warning-bg px-4 py-3 text-warning-text dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="text-body font-medium">
                        Proposta já vinculada ao pedido DEZ <strong className="font-mono">{proposta.numero_pedido_dez}</strong>
                      </p>
                      <Link href={`/propostas/${proposta.id}`} className="mt-0.5 block text-small text-seibt-blue hover:underline">
                        Ver proposta
                      </Link>
                    </div>
                  </div>
                ) : (
                  <RegistrarPedidoDEZForm
                    propostaId={proposta.id}
                    valorProposta={proposta.valor_total}
                  />
                )}
              </>
            )}

            {!searchParams.numero && (
              <div className="flex flex-col items-center justify-center py-10 gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted">
                  <Search className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="max-w-[260px] text-center text-small text-muted-foreground">
                  Digite o número da proposta acima para iniciar a confirmação do pedido DEZ.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Coluna direita — confirmações recentes */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
            <h2 className="text-label text-foreground">Confirmações recentes</h2>
            <p className="text-caption text-muted-foreground">Últimos 7 dias</p>
          </div>

          {pedidos.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-caption text-muted-foreground">Nenhuma confirmação nos últimos 7 dias</p>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {pedidos.map((pedido) => {
                const prop = pedido.proposta_id ? propostas.get(pedido.proposta_id) : null;
                const clienteName = pedido.cliente_id ? clientes.get(pedido.cliente_id) : null;
                const valorDiff = prop?.valor_total != null && pedido.valor != null
                  ? pedido.valor - prop.valor_total
                  : null;

                return (
                  <div key={pedido.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {prop && (
                            <Link
                              href={`/propostas/${pedido.proposta_id}`}
                              className="shrink-0 font-mono text-small font-medium text-seibt-blue hover:underline"
                            >
                              {prop.numero_completo}
                            </Link>
                          )}
                          <span className="text-caption font-mono text-muted-foreground">→ {pedido.numero_dez}</span>
                        </div>
                        {clienteName && (
                          <p className="text-caption text-muted-foreground mt-0.5 truncate">{clienteName}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {pedido.valor != null && (
                          <p className="text-caption font-semibold font-mono text-foreground">
                            {formatCurrency(pedido.valor)}
                          </p>
                        )}
                        {valorDiff !== null && (
                          <p className={`text-caption font-mono ${valorDiff === 0 ? "text-success-text dark:text-green-300" : Math.abs(valorDiff) < 1000 ? "text-warning-text dark:text-amber-300" : "text-danger-text dark:text-red-300"}`}>
                            {valorDiff === 0 ? "= valor" : `${valorDiff > 0 ? "+" : ""}${formatCurrency(valorDiff)}`}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {pedido.data_pedido ? formatDate(pedido.data_pedido) : formatDate(pedido.registrado_em)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
