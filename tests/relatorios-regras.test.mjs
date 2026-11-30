// Números de Relatórios (sem banco): mesma regra de Propostas e do Dashboard. Rodar: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { indicadoresRelatorio, valorPorNegocio } from "../src/lib/relatorios/indicadores.ts";

const base = { tipo: "maquina", moeda: "BRL", criado_em: "2026-03-10T12:00:00Z", fechada_em: null, papel: null, proposta_principal_id: null, responsavel: { nome: "TESTE Ana" }, cliente: { estado: "RS" } };
const p = (id, status, valor, extra = {}) => ({ ...base, id, status, valor_total: valor, ...extra });
const alt = (id, principal, status, valor, extra = {}) => p(id, status, valor, { papel: "complementar", proposta_principal_id: principal, ...extra });

test("valor por negócio: alternativas não somam duas vezes", () => {
  assert.equal(valorPorNegocio([p("a", "enviada", 100), alt("a2", "a", "enviada", 80), p("b", "enviada", 50)]), 150);
});

test("pipeline conta todas as abertas (inclusive de anos anteriores), só a maior alternativa, dólar à parte", () => {
  const r = indicadoresRelatorio([
    p("a", "enviada", 100000), alt("a2", "a", "enviada", 90000),
    p("b", "em_negociacao", 30000, { criado_em: "2025-11-01T12:00:00Z" }),
    p("c", "enviada", 5000, { moeda: "USD" }),
  ], "2026", "2026-11");
  assert.equal(r.pipeline, 130000);
  assert.equal(r.pipelineUsd, 5000);
  assert.equal(r.negociosAbertos, 3);
});

test("vendido no ano e no mês pela data de fechamento, mesmo se criada no ano anterior", () => {
  const r = indicadoresRelatorio([
    p("a", "vendida", 1000, { fechada_em: "2026-11-05T12:00:00Z" }),
    p("b", "vendida", 2000, { fechada_em: "2026-02-01T12:00:00Z", criado_em: "2025-12-01T12:00:00Z" }),
    p("c", "vendida", 4000, { fechada_em: "2025-12-20T12:00:00Z", criado_em: "2025-12-01T12:00:00Z" }),
    p("d", "vendida", 300, { fechada_em: "2026-11-02T12:00:00Z", moeda: "USD" }),
  ], "2026", "2026-11");
  assert.equal(r.vendidoAno, 3000);
  assert.equal(r.vendidoMes, 1000);
  assert.equal(r.vendidoMesUsd, 300);
});

test("conversão por negócio entre as propostas criadas no ano", () => {
  const r = indicadoresRelatorio([
    p("a", "vendida", 1000, { fechada_em: "2026-05-01T12:00:00Z" }), alt("a2", "a", "perdida", 900),
    p("b", "perdida", 500),
    p("x", "perdida", 1, { criado_em: "2025-01-01T12:00:00Z" }),
  ], "2026", "2026-11");
  assert.deepEqual([r.ganhos, r.perdidos, r.conversao], [1, 1, 50]);
});

test("ranking e estados contam cada negócio vendido uma vez", () => {
  const r = indicadoresRelatorio([
    p("a", "vendida", 1000, { fechada_em: "2026-05-01T12:00:00Z" }),
    alt("a2", "a", "vendida", 800, { fechada_em: "2026-05-01T12:00:00Z" }),
    p("b", "vendida", 3000, { fechada_em: "2026-06-01T12:00:00Z", responsavel: { nome: "TESTE Bruno" }, cliente: { estado: "SP" } }),
  ], "2026", "2026-11");
  assert.deepEqual(r.ranking.map((v) => [v.nome, v.vendidas, v.valor]), [["TESTE Bruno", 1, 3000], ["TESTE Ana", 1, 1000]]);
  assert.deepEqual(r.estados, [["RS", 1], ["SP", 1]]);
});
