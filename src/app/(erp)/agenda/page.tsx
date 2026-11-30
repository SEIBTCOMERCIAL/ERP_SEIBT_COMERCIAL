import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/supabase/buscar-todos";
import { STATUS_ABERTOS } from "@/lib/propostas/crm";
import { emPartes, montarAcompanhamentos, type FollowupResumo } from "@/lib/propostas/alertas";
import { AgendaVisao, type CompromissoAgenda } from "@/components/agenda/AgendaVisao";

export const metadata: Metadata = { title: "Agenda" };

const mesParam = (a: number, m: number) => `${a}-${String(m).padStart(2, "0")}`;
const hojeSaoPaulo = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

type Followup = FollowupResumo & { id: string; canal: string; motivo: string | null; descricao: string | null; temperatura: string | null };

export default async function AgendaPage({ searchParams }: { searchParams: { m?: string } }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const hoje = hojeSaoPaulo();

  let ano = Number(hoje.slice(0, 4));
  let mes = Number(hoje.slice(5, 7));
  if (searchParams.m && /^\d{4}-\d{2}$/.test(searchParams.m)) [ano, mes] = searchParams.m.split("-").map(Number);
  const inicioMes = `${mesParam(ano, mes)}-01`;
  const fimMes = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
  const seteDiasAtras = new Date(Date.now() - 7 * 86400000).toISOString();
  const quinzeDiasAtras = new Date(Date.now() - 15 * 86400000).toISOString();

  // Compromissos = a próxima ação vigente de cada proposta aberta (mesma regra do funil): um acompanhamento
  // mais novo substitui o anterior. Congeladas usam a retomada prevista. Cada pessoa só vê o que já pode ver.
  const buscarAbertas = (campos: string) => buscarTodos((de, ate) => supabase.from("propostas").select(campos)
    .is("deleted_at", null).in("status", Array.from(STATUS_ABERTOS)).order("id").range(de, ate));
  const [abertas, { data: calendario }, { data: parada7 }, { data: parada15 }] = await Promise.all([
    // Sem o campo de retomada (arquivo 022), a Agenda segue funcionando sem as retomadas das congeladas.
    buscarAbertas("id, numero_completo, cliente_id, status, retomada_prevista").catch(() => buscarAbertas("id, numero_completo, cliente_id, status")),
    supabase.from("followups").select("proxima_acao_data").gte("proxima_acao_data", inicioMes).lte("proxima_acao_data", fimMes),
    supabase.from("propostas").select("id, numero_completo, atualizado_em, cliente_id").is("deleted_at", null)
      .not("status", "in", '("vendida","perdida","desistencia")').lt("atualizado_em", seteDiasAtras).gte("atualizado_em", quinzeDiasAtras).order("atualizado_em").limit(10),
    supabase.from("propostas").select("id, numero_completo, atualizado_em, cliente_id").is("deleted_at", null)
      .not("status", "in", '("vendida","perdida","desistencia")').lt("atualizado_em", quinzeDiasAtras).order("atualizado_em").limit(10),
  ]);

  const propostas = abertas as Array<{ id: string; numero_completo: string; cliente_id: string | null; status: string; retomada_prevista?: string | null }>;
  const followups: Followup[] = [];
  for (const parte of emPartes(propostas.map((p) => p.id), 150)) {
    const { data } = await supabase.from("followups")
      .select("id, proposta_id, data_contato, canal, motivo, descricao, temperatura, proxima_acao_data, proxima_acao_tipo, proxima_acao_notas, criado_em")
      .in("proposta_id", parte).order("data_contato", { ascending: false }).order("criado_em", { ascending: false });
    followups.push(...((data ?? []) as Followup[]));
  }
  followups.sort((a, b) => b.data_contato.localeCompare(a.data_contato) || b.criado_em.localeCompare(a.criado_em));
  const acompanhamentos = montarAcompanhamentos(followups);

  const p7 = (parada7 ?? []) as Array<{ id: string; numero_completo: string; atualizado_em: string; cliente_id: string | null }>;
  const p15 = (parada15 ?? []) as typeof p7;
  const idsClientes = Array.from(new Set([...propostas.map((p) => p.cliente_id), ...p7.map((p) => p.cliente_id), ...p15.map((p) => p.cliente_id)].filter((v): v is string => Boolean(v))));
  const nomes = new Map<string, string>();
  for (const parte of emPartes(idsClientes, 150)) {
    const { data } = await supabase.from("clientes").select("id, razao_social, nome_fantasia").in("id", parte);
    for (const c of data ?? []) nomes.set(c.id, (c.nome_fantasia ?? "").trim() || c.razao_social);
  }

  const compromissos: CompromissoAgenda[] = [];
  for (const p of propostas) {
    const cliente = p.cliente_id ? nomes.get(p.cliente_id) ?? null : null;
    if (p.status === "stand_by") {
      if (p.retomada_prevista) compromissos.push({ chave: `r-${p.id}`, data: p.retomada_prevista, propostaId: p.id, numero: p.numero_completo, cliente, tipo: "Retomar proposta congelada", canal: null, motivo: null, temperatura: null, congelada: true });
      continue;
    }
    const f = acompanhamentos.get(p.id)?.proximaAcao as Followup | null | undefined;
    if (f?.proxima_acao_data) {
      compromissos.push({ chave: f.id, data: f.proxima_acao_data, propostaId: p.id, numero: p.numero_completo, cliente, tipo: f.proxima_acao_tipo ?? "Próxima ação", canal: f.canal, motivo: f.proxima_acao_notas ?? f.motivo, temperatura: f.temperatura, congelada: false });
    }
  }
  compromissos.sort((a, b) => a.data.localeCompare(b.data) || a.numero.localeCompare(b.numero));
  const diasComAcao = ((calendario ?? []) as Array<{ proxima_acao_data: string | null }>).map((f) => f.proxima_acao_data ? Number(f.proxima_acao_data.slice(8, 10)) : null).filter((d): d is number => d !== null);
  const comCliente = (p: (typeof p7)[number]) => ({ id: p.id, numero_completo: p.numero_completo, atualizado_em: p.atualizado_em, cliente: p.cliente_id ? nomes.get(p.cliente_id) ?? null : null });

  return <AgendaVisao hoje={hoje} ano={ano} mes={mes} compromissos={compromissos} diasComAcao={diasComAcao} p7={p7.map(comCliente)} p15={p15.map(comCliente)} />;
}
