// Números do Dashboard (sem banco): mesma regra da tela de Propostas. Rodar: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { indicadoresGerais, desempenhoEquipe, compromissos, pct } from "../src/lib/dashboard/indicadores.ts";
import { montarAcompanhamentos } from "../src/lib/propostas/alertas.ts";

const base = { tipo: "nacional", moeda: "BRL", responsavel_id: "u1", cliente_id: null, atualizado_em: "2026-11-20T10:00:00Z", validade_proposta: null, fechada_em: null, papel: null, proposta_principal_id: null };
const p = (id, status, valor, extra = {}) => ({ ...base, id, numero_completo: `TESTE-${id}`, status, valor_total: valor, ...extra });
const semPrazos = new Map();

test("funil ativo conta só a maior alternativa de cada negócio", () => {
  const lista = [
    p("a", "enviada", 100000),
    p("a2", "enviada", 80000, { papel: "complementar", proposta_principal_id: "a" }),
    p("b", "em_negociacao", 50000),
  ];
  const g = indicadoresGerais(lista, [], semPrazos, "2026-11");
  assert.equal(g.funilAtivo, 150000);
  assert.equal(g.negociosAbertos, 2);
  const enviada = g.funil.find((e) => e.status === "enviada");
  assert.equal(enviada.quantidade, 2);
  assert.equal(enviada.valor, 100000);
});

test("dólar fica separado do valor em reais", () => {
  const g = indicadoresGerais([p("a", "enviada", 1000), p("b", "enviada", 500, { moeda: "USD" })], [], semPrazos, "2026-11");
  assert.equal(g.funilAtivo, 1000);
  assert.equal(g.funilAtivoUsd, 500);
});

test("vendido no mês usa a data de fechamento, não todas as vendas", () => {
  const lista = [
    p("a", "vendida", 1000, { fechada_em: "2026-11-05T12:00:00Z" }),
    p("b", "vendida", 2000, { fechada_em: "2026-10-30T12:00:00Z" }),
    p("c", "vendida", 3000, { fechada_em: null }),
    p("d", "vendida", 400, { fechada_em: "2026-11-10", moeda: "USD" }),
  ];
  const g = indicadoresGerais(lista, [], semPrazos, "2026-11");
  assert.equal(g.vendidoMes, 1000);
  assert.equal(g.vendidoMesUsd, 400);
  assert.equal(g.vendidasMes, 2);
});

test("conversão é por negócio: alternativa perdida não conta perda se outra foi vendida", () => {
  const lista = [
    p("a", "vendida", 1000),
    p("a2", "perdida", 900, { papel: "complementar", proposta_principal_id: "a" }),
    p("b", "perdida", 500),
  ];
  const g = indicadoresGerais(lista, [], semPrazos, "2026-11");
  assert.equal(g.ganhos, 1);
  assert.equal(g.perdidos, 1);
  assert.equal(g.conversao, 50);
});

test("equipe: funil sem duplicar alternativas e % da meta", () => {
  const lista = [
    p("a", "enviada", 100, { responsavel_id: "u1" }),
    p("a2", "enviada", 90, { responsavel_id: "u1", papel: "complementar", proposta_principal_id: "a" }),
    p("b", "enviada", 300, { responsavel_id: "u2" }),
  ];
  const eq = desempenhoEquipe(lista, [{ id: "u1", nome: "Ana" }, { id: "u2", nome: "Bruno" }], [{ usuario_id: "u1", meta_total_brl: 1000, realizado_brl: 250 }]);
  assert.deepEqual(eq.map((e) => [e.nome, e.abertos, e.funil, e.metaPct]), [["Bruno", 1, 300, null], ["Ana", 1, 100, 25]]);
  assert.equal(pct(1, 0), 0);
});

test("compromissos: só a próxima ação vigente; congelada usa a retomada prevista", () => {
  const lista = [p("a", "enviada", 1), p("b", "stand_by", 1, { retomada_prevista: "2026-11-30" }), p("c", "vendida", 1)];
  const f = (proposta_id, data_contato, proxima_acao_data, proxima_acao_tipo) => ({ proposta_id, data_contato, proxima_acao_data, proxima_acao_tipo, proxima_acao_notas: null, criado_em: data_contato });
  // Ordem decrescente: o contato mais novo (com ação em 02/12) substitui o antigo (ação em 20/11).
  const acomp = montarAcompanhamentos([f("a", "2026-11-25", "2026-12-02", "Ligar"), f("a", "2026-11-10", "2026-11-20", "E-mail"), f("c", "2026-11-01", "2026-11-02", "Visita")]);
  const c = compromissos(lista, acomp, "2026-11-30");
  assert.deepEqual(c.map((x) => [x.propostaId, x.data, x.tipo, x.atrasado, x.hoje]), [
    ["b", "2026-11-30", "Retomar proposta congelada", false, true],
    ["a", "2026-12-02", "Ligar", false, false],
  ]);
});
