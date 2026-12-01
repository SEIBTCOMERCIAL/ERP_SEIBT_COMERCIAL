// Duplicidade de cliente pela identificação fiscal (sem banco: conexão de mentira). Rodar: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { verificarDuplicidade, mensagemDuplicidade } from "../src/lib/clientes/duplicidade.ts";

/** Conexão de mentira: `visiveis` = clientes que o usuário enxerga; `existeNoBanco` = resposta da função do banco. */
function banco({ visiveis = [], porDigitos = [], existeNoBanco = false, semFuncao = false } = {}) {
  const consultas = [];
  const cadeia = (resultado) => {
    const q = { in: (_c, v) => { consultas.push(v); return q; }, eq: () => q, is: () => q, limit: async () => ({ data: resultado, error: null }) };
    return q;
  };
  return {
    consultas,
    from: (tabela) => ({ select: () => cadeia(tabela === "clientes" ? visiveis : porDigitos) }),
    rpc: async () => (semFuncao ? { data: null, error: { message: "function does not exist" } } : { data: existeNoBanco, error: null }),
  };
}

test("cliente visível: aponta o cadastro existente", async () => {
  const sb = banco({ visiveis: [{ id: "c1", razao_social: "TESTE LTDA", nome_fantasia: "TESTE" }] });
  const r = await verificarDuplicidade(sb, "11222333000181");
  assert.deepEqual(r, { situacao: "existe", cliente: { id: "c1", nome: "TESTE" } });
  assert.deepEqual(sb.consultas[0], ["11222333000181", "11.222.333/0001-81"], "procura com e sem máscara");
  assert.match(mensagemDuplicidade(r), /Abra o cadastro existente/);
});

test("cliente de outra carteira: avisa sem revelar nada", async () => {
  const r = await verificarDuplicidade(banco({ existeNoBanco: true }), "11.222.333/0001-81");
  assert.deepEqual(r, { situacao: "existe_sem_acesso" });
  assert.doesNotMatch(mensagemDuplicidade(r), /TESTE/);
});

test("sem duplicidade, documento vazio ou CNPJ inválido", async () => {
  assert.deepEqual(await verificarDuplicidade(banco(), "11.222.333/0001-81"), { situacao: "livre" });
  assert.deepEqual(await verificarDuplicidade(banco({ existeNoBanco: true }), ""), { situacao: "livre" });
  assert.deepEqual(await verificarDuplicidade(banco({ existeNoBanco: true }), "11.111.111/1111-11"), { situacao: "livre" });
  assert.deepEqual(await verificarDuplicidade(banco({ semFuncao: true }), "11.222.333/0001-81"), { situacao: "nao_verificado" });
});

test("identificação estrangeira compara o texto", async () => {
  const sb = banco({ existeNoBanco: true });
  assert.deepEqual(await verificarDuplicidade(sb, "12-3456789"), { situacao: "existe_sem_acesso" });
  assert.deepEqual(sb.consultas[0], ["12-3456789", "12-3456789"]);
});
