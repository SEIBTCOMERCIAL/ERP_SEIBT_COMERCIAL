// Regras de dinheiro, numeração e permissões das propostas (sem banco). Rodar: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { totalDaProposta, totalDoItem } from "../src/lib/propostas/totais.ts";
import { ajusteDoPreco, numeroComRevisao, precoComAjuste, precoComDesconto, proximaRevisao } from "../src/lib/propostas/revisao.ts";
import { podeConfigurar } from "../src/lib/permissoes.ts";
import { gruposVisiveis } from "../src/components/layout/nav-config.ts";
import { exigirAdmin } from "../src/lib/reajuste/servidor.ts";

// ─── Totais e impostos ──────────────────────────────────────────────────────────
test("total do item: quantidade × preço × (1 + IPI)", () => {
  assert.equal(totalDoItem(2, 1000, 0), 2000);
  assert.equal(totalDoItem(2, 1000, 5.2), 2104);
  assert.equal(totalDoItem(3, 100, null), 300);
  assert.equal(totalDoItem(1, 100, undefined), 100);
});

test("total da proposta: soma dos itens; item sem total conta zero", () => {
  assert.equal(totalDaProposta([{ total: 2104 }, { total: 300 }, { total: null }, { total: undefined }]), 2404);
  assert.equal(totalDaProposta([]), 0);
});

// ─── Descontos e acréscimos ─────────────────────────────────────────────────────
test("desconto: arredonda em centavos e fica entre 0% e 100%", () => {
  assert.equal(precoComDesconto(1000, 10), 900);
  assert.equal(precoComDesconto(99.99, 15), 84.99);
  assert.equal(precoComDesconto(1000, -5), 1000);
  assert.equal(precoComDesconto(1000, 150), 0);
  assert.equal(precoComDesconto(1000, null), 1000);
});

test("acréscimo e desconto juntos: aplica o acréscimo e depois o desconto", () => {
  assert.equal(precoComAjuste(1000, 0, 10), 1100);
  assert.equal(precoComAjuste(1000, 10, 10), 990);
  assert.equal(precoComAjuste(1000, null, -5), 1000);
});

test("desconto/acréscimo recuperado do preço gravado", () => {
  assert.deepEqual(ajusteDoPreco(1000, 900), { desconto: 10, acrescimo: 0 });
  assert.deepEqual(ajusteDoPreco(1000, 1125), { desconto: 0, acrescimo: 12.5 });
  assert.deepEqual(ajusteDoPreco(0, 50), { desconto: 0, acrescimo: 0 });
});

test("item com desconto e IPI: o imposto incide sobre o preço já com desconto", () => {
  const preco = precoComAjuste(1000, 10, 0);
  // O banco grava em centavos; a conta pode ter resíduo de casas decimais antes de gravar.
  assert.equal(Math.round(totalDoItem(2, preco, 5.2) * 100) / 100, 1893.6);
});

// ─── Numeração de revisões ──────────────────────────────────────────────────────
test("revisões seguem A, B, … Z, AA, AB", () => {
  assert.equal(proximaRevisao(null), "A");
  assert.equal(proximaRevisao(""), "A");
  assert.equal(proximaRevisao("A"), "B");
  assert.equal(proximaRevisao("z"), "AA");
  assert.equal(proximaRevisao("AZ"), "BA");
  assert.equal(proximaRevisao("ZZ"), "AAA");
  assert.equal(proximaRevisao("1"), "A");
});

test("número com revisão troca a letra anterior", () => {
  assert.equal(numeroComRevisao("SB01/2026", "A"), "SB01/2026 A");
  assert.equal(numeroComRevisao("SB01/2026 A", "B"), "SB01/2026 B");
});

// ─── Permissões ─────────────────────────────────────────────────────────────────
test("telas de sistema: administrador ou quem tem acesso às Configurações", () => {
  assert.equal(podeConfigurar({ perfil: "admin" }), true);
  assert.equal(podeConfigurar({ perfil: "vendedor_interno", pode_configurar: true }), true);
  assert.equal(podeConfigurar({ perfil: "vendedor_interno", pode_configurar: false }), false);
  assert.equal(podeConfigurar(null), false);
});

const rotulos = (u) => gruposVisiveis(u).map((g) => g.label);
const hrefs = (u) => gruposVisiveis(u).flatMap((g) => g.items.map((i) => i.href));

test("menu: cada perfil vê só os seus grupos", () => {
  assert.deepEqual(rotulos({ perfil: "admin", pode_configurar: true }), ["INÍCIO", "VENDAS", "CATÁLOGO", "GESTÃO", "ENGENHARIA", "SISTEMA"]);
  assert.deepEqual(rotulos({ perfil: "vendedor_interno", pode_configurar: false }), ["INÍCIO", "VENDAS", "CATÁLOGO"]);
  assert.deepEqual(rotulos({ perfil: "engenharia", pode_configurar: false }), ["INÍCIO", "VENDAS", "CATÁLOGO", "ENGENHARIA"]);
  // Regra atual: o grupo SISTEMA exige administrador E "Acesso às Configurações".
  assert.ok(!rotulos({ perfil: "admin", pode_configurar: false }).includes("SISTEMA"));
  assert.ok(!rotulos({ perfil: "vendedor_interno", pode_configurar: true }).includes("SISTEMA"));
});

test("menu: páginas escolhidas no cadastro limitam os itens (vazio = padrão do perfil)", () => {
  assert.deepEqual(hrefs({ perfil: "representante", pode_configurar: false, paginas_visiveis: ["/propostas", "/clientes"] }), ["/propostas", "/clientes"]);
  // Página de um grupo que o perfil não vê continua escondida.
  assert.deepEqual(hrefs({ perfil: "representante", pode_configurar: false, paginas_visiveis: ["/metas"] }), []);
  assert.ok(hrefs({ perfil: "representante", pode_configurar: false, paginas_visiveis: [] }).includes("/dashboard"));
});

// Conexão de mentira: só responde ao que exigirAdmin consulta.
const falso = (user, linha) => ({
  auth: { getUser: async () => ({ data: { user } }) },
  from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: linha }) }) }) }),
});

test("reajuste de preços: só administrador ativo", async () => {
  assert.deepEqual(await exigirAdmin(falso({ id: "u1" }, { perfil: "admin", ativo: true, deleted_at: null })), { id: "u1" });
  assert.equal(await exigirAdmin(falso({ id: "u1" }, { perfil: "vendedor_interno", ativo: true, deleted_at: null })), null);
  assert.equal(await exigirAdmin(falso({ id: "u1" }, { perfil: "admin", ativo: false, deleted_at: null })), null);
  assert.equal(await exigirAdmin(falso({ id: "u1" }, { perfil: "admin", ativo: true, deleted_at: "2026-01-01" })), null);
  assert.equal(await exigirAdmin(falso(null, null)), null);
});
