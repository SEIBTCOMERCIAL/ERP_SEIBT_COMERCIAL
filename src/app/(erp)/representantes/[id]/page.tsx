import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight, MapPin, Phone, Mail } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { STATUS_LABELS, TIPO_LABELS } from "@/lib/propostas/crm";
import { Marcador } from "@/components/ui/marcador";
import { cabecalhoTabela, linhaTabela } from "@/components/ui/tabela-base";

export const dynamic = "force-dynamic";

const bloco = "rounded-xl border border-border bg-card";

interface PropostaRep {
  id: string;
  numero_completo: string;
  status: string;
  tipo: string;
  valor_total: number | null;
  criado_em: string;
  cliente: { razao_social: string } | null;
}

export default async function RepresentanteDetailPage({ params }: { params: { id: string } }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;

  const [{ data: rep }, { data: regioes }, { data: propostas }] = await Promise.all([
    supabase.from("representantes").select("*").eq("id", params.id).single(),
    supabase.from("regioes_representante").select("*").eq("representante_id", params.id),
    supabase
      .from("propostas")
      .select("id, numero_completo, status, tipo, valor_total, criado_em, atualizado_em, cliente:cliente_id(razao_social)")
      .eq("representante_id", params.id)
      .is("deleted_at", null)
      .order("criado_em", { ascending: false })
      .limit(20),
  ]);

  if (!rep) notFound();

  const estados = (regioes ?? []).map((r: { estado: string | null }) => r.estado).filter(Boolean) as string[];

  const propAll = (propostas ?? []) as PropostaRep[];
  const vendidas = propAll.filter((p) => p.status === "vendida");
  const totalVendido = vendidas.reduce((a, p) => a + (p.valor_total ?? 0), 0);
  const abertas = propAll.filter((p) => !["vendida", "perdida", "desistencia"].includes(p.status)).length;
  const valor = (p: PropostaRep) => (p.valor_total ? formatCurrency(p.valor_total) : "—");

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      <nav aria-label="Caminho" className="flex items-center gap-1.5 text-small text-muted-foreground">
        <Link href="/representantes" className="text-seibt-blue hover:underline">Representantes</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <span className="truncate text-foreground">{rep.nome}</span>
      </nav>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <section className={`${bloco} p-5`}>
            <div className="mb-4 flex flex-col items-center text-center">
              <span className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-muted text-title text-foreground">
                {rep.nome.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <h1 className="text-title text-foreground">{rep.nome}</h1>
              {rep.empresa && <p className="text-small text-muted-foreground">{rep.empresa}</p>}
              <span className="mt-1.5"><Marcador tom={rep.ativo ? "positivo" : "neutro"}>{rep.ativo ? "Ativo" : "Inativo"}</Marcador></span>
            </div>
            <div className="flex flex-col gap-2.5 text-small">
              {rep.email && (
                <p className="flex min-w-0 items-center gap-2"><Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /><a href={`mailto:${rep.email}`} className="truncate text-seibt-blue hover:underline">{rep.email}</a></p>
              )}
              {rep.telefone && <p className="flex items-center gap-2 text-foreground"><Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />{rep.telefone}</p>}
              {estados.length > 0 && (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="flex flex-wrap gap-1">{estados.map((e) => <span key={e} className="rounded-md bg-muted px-2 py-0.5 text-caption font-medium text-foreground">{e}</span>)}</div>
                </div>
              )}
            </div>
          </section>

          <section className={`${bloco} p-5`} aria-label="Desempenho">
            <h2 className="mb-2 text-label text-foreground">Desempenho</h2>
            <dl className="divide-y divide-border/70 text-small">
              {[
                { label: "Total vendido", value: formatCurrency(totalVendido) },
                { label: "Propostas abertas", value: String(abertas) },
                { label: "Propostas totais", value: String(propAll.length) },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between gap-3 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-caption text-muted-foreground">Considera as 20 propostas mais recentes.</p>
          </section>

          {rep.observacoes && (
            <section className={`${bloco} p-5`} aria-label="Observações">
              <h2 className="mb-1.5 text-label text-foreground">Observações</h2>
              <p className="whitespace-pre-line text-small text-foreground">{rep.observacoes}</p>
            </section>
          )}
        </div>

        <section className="min-w-0" aria-label="Propostas vinculadas">
          <h2 className="mb-3 text-label text-foreground">Propostas vinculadas <span className="text-muted-foreground">({propAll.length})</span></h2>
          {propAll.length === 0 ? (
            <p className={`${bloco} p-6 text-center text-small text-muted-foreground`}>Nenhuma proposta vinculada.</p>
          ) : (
            <>
              <ul className={`${bloco} divide-y divide-border/70 md:hidden`}>
                {propAll.map((p) => (
                  <li key={p.id} className="p-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <Link href={`/propostas/${p.id}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{p.numero_completo}</Link>
                      <span className="text-small tabular-nums text-foreground">{valor(p)}</span>
                    </div>
                    <p className="truncate text-small text-foreground">{p.cliente?.razao_social ?? "—"}</p>
                    <p className="text-caption text-muted-foreground">{STATUS_LABELS[p.status] ?? p.status} · {TIPO_LABELS[p.tipo] ?? p.tipo} · {formatDate(p.criado_em)}</p>
                  </li>
                ))}
              </ul>
              <div className={`${bloco} hidden overflow-x-auto md:block`}>
                <table className="w-full min-w-[640px] text-body">
                  <thead><tr>{["Nº", "Cliente", "Tipo", "Valor", "Situação", "Data"].map((h) => <th key={h} className={`${cabecalhoTabela} ${h === "Valor" ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
                  <tbody>
                    {propAll.map((p) => (
                      <tr key={p.id} className={linhaTabela}>
                        <td className="whitespace-nowrap px-3 py-2.5"><Link href={`/propostas/${p.id}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{p.numero_completo}</Link></td>
                        <td className="max-w-[16rem] truncate px-3 py-2.5 text-small">{p.cliente?.razao_social ?? "—"}</td>
                        <td className="px-3 py-2.5 text-small text-muted-foreground">{TIPO_LABELS[p.tipo] ?? p.tipo}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-small tabular-nums">{valor(p)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-small text-muted-foreground">{STATUS_LABELS[p.status] ?? p.status}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-caption text-muted-foreground">{formatDate(p.criado_em)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
