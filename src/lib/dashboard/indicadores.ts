// Números do Dashboard: mesma regra da tela de Propostas (por negócio, sem somar alternativas duas vezes).
// Sem banco e sem tela, para poder ser testado.
import { STATUS_ABERTOS, STATUS_LABELS, calcularIndicadores, type PropostaCrm } from "@/lib/propostas/crm";
import { calcularAlertas, montarAcompanhamentos, type FollowupResumo } from "@/lib/propostas/alertas";

export interface PropostaDashboard extends PropostaCrm {
  numero_completo: string;
  moeda: string;
  responsavel_id: string | null;
  cliente_id: string | null;
  atualizado_em: string;
  validade_proposta: string | null;
  fechada_em: string | null;
  retomada_prevista?: string | null;
}

export interface Meta { usuario_id: string; meta_total_brl: number; realizado_brl: number }

export const pct = (realizado: number, total: number) => (total > 0 ? Math.round((realizado / total) * 100) : 0);
const emReais = (p: { moeda: string }) => p.moeda !== "USD";

/** Status em aberto, na ordem do funil, com rótulo da tela de Propostas. */
const ETAPAS_FUNIL = ["rascunho", "elaboracao", "aguardando_precificacao", "enviada", "em_negociacao", "stand_by"];

export function indicadoresGerais(propostas: PropostaDashboard[], followups: FollowupResumo[], prazos: Map<string, number>, mes: string) {
  const reais = calcularIndicadores(propostas.filter(emReais));
  const dolar = calcularIndicadores(propostas.filter((p) => !emReais(p)));
  const todas = calcularIndicadores(propostas);

  // Vendido no mês: propostas vendidas com data de fechamento no mês atual (AAAA-MM).
  const vendidasMes = propostas.filter((p) => p.status === "vendida" && (p.fechada_em ?? "").slice(0, 7) === mes);
  const vendidoMes = vendidasMes.filter(emReais).reduce((s, p) => s + (p.valor_total ?? 0), 0);
  const vendidoMesUsd = vendidasMes.filter((p) => !emReais(p)).reduce((s, p) => s + (p.valor_total ?? 0), 0);

  // Funil por etapa: em cada situação, a maior alternativa de cada negócio (sem duplicar).
  const funil = ETAPAS_FUNIL.map((status) => {
    const doStatus = propostas.filter((p) => p.status === status && emReais(p));
    return { status, rotulo: STATUS_LABELS[status] ?? status, quantidade: propostas.filter((p) => p.status === status).length, valor: calcularIndicadores(doStatus).funilAtivo };
  }).filter((e) => e.quantidade > 0);

  // Alertas com a mesma regra do quadro de Propostas.
  const acompanhamentos = montarAcompanhamentos([...followups].sort((a, b) => b.data_contato.localeCompare(a.data_contato) || b.criado_em.localeCompare(a.criado_em)));
  const abertas = propostas.filter((p) => STATUS_ABERTOS.has(p.status));
  const alertas = abertas.map((p) => calcularAlertas(p, acompanhamentos.get(p.id), prazos));
  const contar = (k: keyof (typeof alertas)[number]) => alertas.filter((a) => a[k]).length;

  return {
    funilAtivo: reais.funilAtivo, funilAtivoUsd: dolar.funilAtivo, negociosAbertos: todas.negociosAbertos,
    conversao: todas.taxaConversao, ganhos: todas.negociosGanhos, perdidos: todas.negociosPerdidos,
    vendidoMes, vendidoMesUsd, vendidasMes: vendidasMes.length,
    funil,
    atrasados: contar("atrasado"), parados: contar("parado"), vencendo: contar("vencendo"), semAcao: contar("semAcao"),
    acompanhamentos,
  };
}

/** Desempenho por responsável: negócios em aberto, funil ativo (sem duplicar) e % da meta do mês. */
export function desempenhoEquipe(propostas: PropostaDashboard[], pessoas: Array<{ id: string; nome: string }>, metas: Meta[]) {
  return pessoas.map((u) => {
    const minhas = propostas.filter((p) => p.responsavel_id === u.id);
    const ind = calcularIndicadores(minhas.filter(emReais));
    const meta = metas.find((m) => m.usuario_id === u.id);
    return { id: u.id, nome: u.nome, abertos: calcularIndicadores(minhas).negociosAbertos, funil: ind.funilAtivo, metaPct: meta ? pct(Number(meta.realizado_brl), Number(meta.meta_total_brl)) : null };
  }).sort((a, b) => b.funil - a.funil || a.nome.localeCompare(b.nome, "pt-BR"));
}

export interface Compromisso { propostaId: string; numero: string; data: string; tipo: string; atrasado: boolean; hoje: boolean }

/** Próxima ação vigente de cada proposta aberta (congeladas: retomada prevista), em ordem de data. */
export function compromissos(propostas: PropostaDashboard[], acompanhamentos: ReturnType<typeof montarAcompanhamentos>, hoje: string): Compromisso[] {
  const lista: Compromisso[] = [];
  for (const p of propostas) {
    if (!STATUS_ABERTOS.has(p.status)) continue;
    const data = p.status === "stand_by" ? p.retomada_prevista ?? null : acompanhamentos.get(p.id)?.proximaAcao?.proxima_acao_data ?? null;
    if (!data) continue;
    const tipo = p.status === "stand_by" ? "Retomar proposta congelada" : acompanhamentos.get(p.id)?.proximaAcao?.proxima_acao_tipo ?? "Próxima ação";
    lista.push({ propostaId: p.id, numero: p.numero_completo, data, tipo, atrasado: data < hoje, hoje: data === hoje });
  }
  return lista.sort((a, b) => a.data.localeCompare(b.data));
}
