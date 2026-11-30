// Formatos únicos de valores e datas (src/lib/utils.ts). Rodar: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { formatCurrency, formatDate, formatDateTime } from "../src/lib/utils.ts";

const semEspacoEspecial = (s) => s.replace(/ /g, " ");

test("valores em reais e em dólar", () => {
  assert.equal(semEspacoEspecial(formatCurrency(1234.5)), "R$ 1.234,50");
  assert.equal(semEspacoEspecial(formatCurrency(0)), "R$ 0,00");
  assert.equal(semEspacoEspecial(formatCurrency(-5000)), "-R$ 5.000,00");
  assert.equal(semEspacoEspecial(formatCurrency(99.5, "USD")), "US$ 99,50");
  assert.equal(formatCurrency(null), "—");
});

test("data sem horário não volta um dia", () => {
  assert.equal(formatDate("2026-11-27"), "27/11/2026");
  assert.equal(formatDate("2026-01-01"), "01/01/2026");
  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("data inválida"), "—");
});

test("data com horário usa o horário de São Paulo", () => {
  // 30/11 às 01:00 no horário universal ainda é 29/11 às 22:00 em São Paulo.
  assert.equal(formatDate("2026-11-30T01:00:00Z"), "29/11/2026");
  assert.equal(formatDateTime("2026-11-30T01:00:00Z"), "29/11/2026 às 22:00");
  assert.equal(formatDateTime("2026-11-30T15:05:00Z"), "30/11/2026 às 12:05");
});
