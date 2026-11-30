// Números da tela de Relatórios com a mesma regra de Propostas e do Dashboard:
// cada negócio conta uma vez (a maior alternativa), dólar separado do real,
// vendas pela data de fechamento e conversão por negócio. Sem banco e sem tela, para poder ser testado.
import { STATUS_ABERTOS, calcularIndicadores, negocioDe, type PropostaCrm } from "@/lib/propostas/crm";

export interface PropostaRelatorio extends PropostaCrm {
  moeda: string;
  criado_em: string;
  fechada_em: string | null;
  responsavel: { nome: string } | null;
  cliente: { estado: string | null } | null;
}

export interface Resumo { qtd: number; valor: number; valorUsd: number }

const emDolar = (p: { moeda: string }) => p.moeda === "USD";

/** Soma por negócio: em cada negócio vale só a maior alternativa (sem somar alternativas duas vezes). */
export function valorPorNegocio(lista: PropostaCrm[]): number {
  const maiores = new Map<string, number>();
  for (const p of lista) {
    const id = negocioDe(p);
    maiores.set(id, Math.max(maiores.get(id) ?? 0, p.valor_total ?? 0));
  }
  let total = 0;
  maiores.forEach((v) => { total += v; });
  return total;
}

/** Quantidade de negócios distintos numa lista. */
export const negocios = (lista: PropostaCrm[]) => new Set(lista.map(negocioDe)).size;

function agrupar<T extends PropostaRelatorio>(lista: T[], chave: (p: T) => string): Array<[string, Resumo]> {
  const grupos = new Map<string, T[]>();
  for (const p of lista) grupos.set(chave(p), [...(grupos.get(chave(p)) ?? []), p]);
  return Array.from(grupos.entries())
    .map(([k, itens]): [string, Resumo] => [k, { qtd: itens.length, valor: valorPorNegocio(itens.filter((p) => !emDolar(p))), valorUsd: valorPorNegocio(itens.filter(emDolar)) }])
    .sort((a, b) => b[1].valor - a[1].valor || b[1].qtd - a[1].qtd);
}

/**
 * `propostas`: todas as abertas + as criadas ou fechadas no ano. `ano` = "AAAA", `mes` = "AAAA-MM" (horário de São Paulo).
 * Pipeline: todas as abertas (igual ao Dashboard). Conversão e tabelas por situação/tipo: propostas criadas no ano.
 * Vendido, ranking e estados: vendas com data de fechamento no período.
 */
export function indicadoresRelatorio(propostas: PropostaRelatorio[], ano: string, mes: string) {
  const abertas = propostas.filter((p) => STATUS_ABERTOS.has(p.status));
  const doAno = propostas.filter((p) => p.criado_em.slice(0, 4) === ano);
  const vendidasAno = propostas.filter((p) => p.status === "vendida" && (p.fechada_em ?? "").slice(0, 4) === ano);
  const vendidasMes = vendidasAno.filter((p) => (p.fechada_em ?? "").slice(0, 7) === mes);
  const conv = calcularIndicadores(doAno);

  const ranking = agrupar(vendidasAno, (p) => p.responsavel?.nome ?? "Sem responsável")
    .map(([nome, r]) => ({ nome, vendidas: negocios(vendidasAno.filter((p) => (p.responsavel?.nome ?? "Sem responsável") === nome)), valor: r.valor, valorUsd: r.valorUsd }));

  const porEstado = new Map<string, PropostaRelatorio[]>();
  for (const p of vendidasAno) {
    const uf = p.cliente?.estado ?? "N/D";
    porEstado.set(uf, [...(porEstado.get(uf) ?? []), p]);
  }
  const estados = Array.from(porEstado.entries()).map(([uf, itens]) => [uf, negocios(itens)] as [string, number])
    .sort((a, b) => b[1] - a[1]).slice(0, 8);

  return {
    pipeline: calcularIndicadores(abertas.filter((p) => !emDolar(p))).funilAtivo,
    pipelineUsd: calcularIndicadores(abertas.filter(emDolar)).funilAtivo,
    negociosAbertos: calcularIndicadores(abertas).negociosAbertos,
    vendidoAno: valorPorNegocio(vendidasAno.filter((p) => !emDolar(p))),
    vendidoAnoUsd: valorPorNegocio(vendidasAno.filter(emDolar)),
    vendidoMes: valorPorNegocio(vendidasMes.filter((p) => !emDolar(p))),
    vendidoMesUsd: valorPorNegocio(vendidasMes.filter(emDolar)),
    conversao: conv.taxaConversao, ganhos: conv.negociosGanhos, perdidos: conv.negociosPerdidos,
    porStatus: agrupar(doAno, (p) => p.status),
    porTipo: agrupar(doAno, (p) => p.tipo),
    ranking,
    estados,
  };
}
