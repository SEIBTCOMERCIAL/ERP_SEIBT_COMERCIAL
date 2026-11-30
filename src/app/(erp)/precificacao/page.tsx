import { createClient } from "@/lib/supabase/server";
import { PrecificacaoFila } from "@/components/propostas/PrecificacaoFila";

export const dynamic = "force-dynamic";

export default async function PrecificacaoPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;

  const { data: solicitacoes } = await supabase
    .from("solicitacoes_precificacao")
    .select(`
      *,
      proposta:proposta_id(numero_completo, cliente_id, responsavel_id, responsavel:responsavel_id(nome)),
      solicitante:solicitante_id(nome)
    `)
    .order("criado_em", { ascending: false });

  const all = solicitacoes ?? [];
  const pendentes = all.filter((s: { status: string }) => s.status === "pendente");
  const em_analise = all.filter((s: { status: string }) => s.status === "em_analise");
  const respondidas = all.filter((s: { status: string }) => s.status === "respondida");
  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Fila de precificação</h1>
        <p className="mt-0.5 text-small text-muted-foreground">Solicitações de preço aguardando análise da engenharia.</p>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Pendentes", value: pendentes.length },
          { label: "Em análise", value: em_analise.length },
          { label: "Respondidas hoje", value: respondidas.filter((s: { respondido_em: string }) => s.respondido_em?.startsWith(hoje)).length },
          { label: "Urgentes em aberto", value: all.filter((s: { urgente: boolean; status: string }) => s.urgente && s.status !== "respondida").length },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-border bg-card px-4 py-3">
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-title tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <PrecificacaoFila solicitacoes={all} />
    </div>
  );
}
