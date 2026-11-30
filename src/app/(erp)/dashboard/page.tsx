import { createClient } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/buscar-todos";
import { STATUS_ABERTOS, calcularIndicadores } from "@/lib/propostas/crm";
import { emPartes, montarAcompanhamentos, type FollowupResumo } from "@/lib/propostas/alertas";
import { compromissos, desempenhoEquipe, indicadoresGerais, pct, type Meta, type PropostaDashboard } from "@/lib/dashboard/indicadores";
import { DashboardAdmin, DashboardVendedor, type AlertaDashboard } from "@/components/dashboard/DashboardAdmin";

export const dynamic = "force-dynamic";

const CAMPOS = "id, numero_completo, tipo, status, valor_total, moeda, responsavel_id, cliente_id, atualizado_em, validade_proposta, fechada_em";
const CAMPOS_CRM = "papel, proposta_principal_id, retomada_prevista";

const hojeSaoPaulo = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function carregarPropostas(supabase: any, responsavel?: string): Promise<PropostaDashboard[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const consulta = (campos: string) => buscarTodos((de, ate) => {
    let q = supabase.from("propostas").select(campos).is("deleted_at", null);
    if (responsavel) q = q.eq("responsavel_id", responsavel);
    return q.order("id").range(de, ate);
  });
  try {
    return (await consulta(`${CAMPOS}, ${CAMPOS_CRM}`)) as PropostaDashboard[];
  } catch {
    // Antes do arquivo 022 (sem alternativas/retomada), cada proposta conta como um negócio.
    return (await consulta(CAMPOS)) as PropostaDashboard[];
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function carregarFollowups(supabase: any, propostas: PropostaDashboard[]): Promise<FollowupResumo[]> {
  const ids = propostas.filter((p) => STATUS_ABERTOS.has(p.status)).map((p) => p.id);
  const partes = await Promise.all(emPartes(ids, 150).map((parte) =>
    supabase.from("followups").select("proposta_id, data_contato, proxima_acao_data, proxima_acao_tipo, proxima_acao_notas, criado_em").in("proposta_id", parte)));
  return partes.flatMap((r: { data: FollowupResumo[] | null }) => r.data ?? []);
}

export default async function DashboardPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const { data: { user } } = await supabase.auth.getUser();
  const { data: eu } = await supabase.from("usuarios").select("perfil, nome").eq("id", user?.id).single();
  const perfil = eu?.perfil ?? "vendedor_interno";

  const hoje = hojeSaoPaulo();
  const mesAtual = hoje.slice(0, 7);
  const [ano, mes] = [Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))];
  const rotuloMes = new Date(Date.UTC(ano, mes - 1, 15)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

  if (perfil === "admin") {
    const [propostas, { data: vendedores }, { data: precificacao }, { data: metasRaw }, { data: prazosRaw }] = await Promise.all([
      carregarPropostas(supabase),
      supabase.from("usuarios").select("id, nome").eq("perfil", "vendedor_interno").eq("ativo", true).order("nome"),
      supabase.from("solicitacoes_precificacao").select("id").in("status", ["pendente", "em_analise"]),
      supabase.from("metas").select("usuario_id, meta_total_brl, realizado_brl").eq("mes", mes).eq("ano", ano),
      supabase.from("configuracoes_inatividade_proposta").select("tipo, dias_alerta"),
    ]);
    const followups = await carregarFollowups(supabase, propostas);
    const prazos = new Map<string, number>(((prazosRaw ?? []) as Array<{ tipo: string; dias_alerta: number }>).map((p) => [p.tipo, p.dias_alerta]));
    const metas = (metasRaw ?? []) as Meta[];
    const g = indicadoresGerais(propostas, followups, prazos, mesAtual);
    const metaTotal = metas.reduce((s, m) => s + Number(m.meta_total_brl), 0);
    const metaPct = metaTotal > 0 ? pct(metas.reduce((s, m) => s + Number(m.realizado_brl), 0), metaTotal) : null;
    const pendentes = (precificacao ?? []).length;

    const alertas: AlertaDashboard[] = [
      ...(g.atrasados ? [{ texto: `${g.atrasados} ${g.atrasados === 1 ? "follow-up atrasado" : "follow-ups atrasados"}`, tom: "negativo" as const, link: "/propostas?alerta=atrasado" }] : []),
      ...(g.parados ? [{ texto: `${g.parados} ${g.parados === 1 ? "proposta sem movimentação" : "propostas sem movimentação"}`, tom: "atencao" as const, link: "/propostas?alerta=parado" }] : []),
      ...(g.semAcao ? [{ texto: `${g.semAcao} em acompanhamento sem próxima ação`, tom: "atencao" as const, link: "/propostas?alerta=sem_acao" }] : []),
      ...(g.vencendo ? [{ texto: `${g.vencendo} com validade próxima`, tom: "atencao" as const, link: "/propostas?alerta=vencendo" }] : []),
      ...(pendentes ? [{ texto: `${pendentes} ${pendentes === 1 ? "precificação pendente" : "precificações pendentes"}`, tom: "atencao" as const, link: "/precificacao" }] : []),
      ...(metaPct !== null && metaPct < 50 ? [{ texto: `Equipe em ${metaPct}% da meta do mês`, tom: "atencao" as const, link: "/metas" }] : []),
    ];

    return (
      <DashboardAdmin mes={rotuloMes}
        funilAtivo={g.funilAtivo} funilAtivoUsd={g.funilAtivoUsd} negociosAbertos={g.negociosAbertos}
        vendidoMes={g.vendidoMes} vendidoMesUsd={g.vendidoMesUsd} vendidasMes={g.vendidasMes}
        metaPct={metaPct} conversao={g.conversao} ganhos={g.ganhos} perdidos={g.perdidos}
        funil={g.funil} equipe={desempenhoEquipe(propostas, (vendedores ?? []) as Array<{ id: string; nome: string }>, metas)} alertas={alertas} />
    );
  }

  // Vendedor e representante: só as próprias propostas (e o banco continua filtrando pelo que cada um pode ver).
  const [propostas, { data: meta }] = await Promise.all([
    carregarPropostas(supabase, user?.id),
    supabase.from("metas").select("meta_total_brl, realizado_brl").eq("usuario_id", user?.id).eq("mes", mes).eq("ano", ano).maybeSingle(),
  ]);
  const followups = await carregarFollowups(supabase, propostas);
  const acompanhamentos = montarAcompanhamentos([...followups].sort((a, b) => b.data_contato.localeCompare(a.data_contato) || b.criado_em.localeCompare(a.criado_em)));
  const ind = calcularIndicadores(propostas.filter((p) => p.moeda !== "USD"));
  const recentesBase = [...propostas].sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em)).slice(0, 8);
  const idsClientes = Array.from(new Set(recentesBase.map((p) => p.cliente_id).filter((v): v is string => Boolean(v))));
  const { data: clientes } = idsClientes.length ? await supabase.from("clientes").select("id, razao_social, nome_fantasia").in("id", idsClientes) : { data: [] };
  const nomes = new Map<string, string>(((clientes ?? []) as Array<{ id: string; razao_social: string; nome_fantasia: string | null }>).map((c) => [c.id, (c.nome_fantasia ?? "").trim() || c.razao_social]));

  return (
    <DashboardVendedor mes={rotuloMes}
      metaPct={meta && Number(meta.meta_total_brl) > 0 ? pct(Number(meta.realizado_brl), Number(meta.meta_total_brl)) : null}
      metaRealizado={meta ? Number(meta.realizado_brl) : null} metaTotal={meta ? Number(meta.meta_total_brl) : null}
      abertos={calcularIndicadores(propostas).negociosAbertos} funilAtivo={ind.funilAtivo}
      compromissos={compromissos(propostas, acompanhamentos, hoje)}
      recentes={recentesBase.map((p) => ({ id: p.id, numero_completo: p.numero_completo, status: p.status, valor_total: p.valor_total, moeda: p.moeda, cliente: p.cliente_id ? nomes.get(p.cliente_id) ?? null : null, atualizado_em: p.atualizado_em }))} />
  );
}
