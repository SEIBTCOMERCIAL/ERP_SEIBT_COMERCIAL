// Regras da carteira de clientes e das MAIÚSCULAS (sem banco).
import test from "node:test";
import assert from "node:assert/strict";
import { paraMaiusculas, maiusculasNosCampos, maiusculasNoFormulario, semAcento, apenasDigitos } from "../src/lib/texto/maiusculas.ts";
import { lerFiltros, montarQuery, termosDeBusca, rotuloDocumento, localizacao, filtrosAtivos } from "../src/lib/clientes/filtros.ts";
import { listarCarteira, buscarParaSeletor } from "../src/lib/clientes/carteira.ts";

test("maiúsculas preservam acentos e só valem para os campos de negócio", () => {
  assert.equal(paraMaiusculas("são paulo – indústria ç"), "SÃO PAULO – INDÚSTRIA Ç");
  const d = maiusculasNosCampos({ razao_social: "Ação Plásticos", cnpj: "12.345.678/0001-90", contato_email: "Compras@Empresa.com", cidade: "jaraguá do sul" }, ["razao_social", "cidade"]);
  assert.deepEqual(d, { razao_social: "AÇÃO PLÁSTICOS", cnpj: "12.345.678/0001-90", contato_email: "Compras@Empresa.com", cidade: "JARAGUÁ DO SUL" });
  const fd = new FormData();
  fd.set("descricao_livre", "moinho mghs 800 com painel 380v"); fd.set("site", "www.Exemplo.com");
  maiusculasNoFormulario(fd, ["descricao_livre", "pais_destino"]);
  assert.equal(fd.get("descricao_livre"), "MOINHO MGHS 800 COM PAINEL 380V");
  assert.equal(fd.get("site"), "www.Exemplo.com"); // exceção preservada
  assert.equal(fd.get("pais_destino"), null);       // campo ausente continua ausente
});

test("digitação em maiúsculas mantém cursor e seleção, inclusive no meio do texto", async () => {
  const campo = { value: "", selectionStart: 0, selectionEnd: 0, setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; } };
  globalThis.document = { activeElement: campo };
  const { aplicarMaiusculas } = await import("../src/components/ui/maiusculas.ts");
  campo.value = "AÇÃO plástico"; campo.selectionStart = 6; campo.selectionEnd = 6; // cursor depois de "AÇÃO p"
  assert.equal(aplicarMaiusculas(campo), "AÇÃO PLÁSTICO");
  assert.deepEqual([campo.selectionStart, campo.selectionEnd], [6, 6]);
  campo.value = "MOINHO mghs 800"; campo.selectionStart = 7; campo.selectionEnd = 11; // trecho selecionado colado
  aplicarMaiusculas(campo);
  assert.equal(campo.value, "MOINHO MGHS 800");
  assert.deepEqual([campo.selectionStart, campo.selectionEnd], [7, 11]);
});

test("busca: sem acento, várias palavras e CNPJ com ou sem pontuação", () => {
  assert.deepEqual(termosDeBusca("São  Paulo"), [{ texto: "sao", digitos: "" }, { texto: "paulo", digitos: "" }]);
  assert.deepEqual(termosDeBusca("12.345.678/0001-90"), [{ texto: "12.345.678/0001-90", digitos: "12345678000190" }]);
  assert.deepEqual(termosDeBusca("12345678"), [{ texto: "12345678", digitos: "12345678" }]);
  assert.ok(termosDeBusca("a,b(c)%").every((t) => !/[,()%]/.test(t.texto))); // nada que quebre o filtro do banco
  assert.equal(semAcento("ÇÃÉÍÕÜ"), "caeiou");
  assert.equal(apenasDigitos("12.345.678/0001-90"), "12345678000190");
});

test("filtros vão e voltam pelo endereço da página, com 25/50/100 por página", () => {
  const f = lerFiltros({ q: "AURORA", estado: "RS", pais: "BRASIL", situacao: "ativo", abertas: "1", atrasado: "1", ordem: "contato", pagina: "3", tamanho: "50", responsavel: "nao-e-uuid" });
  assert.equal(f.tamanho, 50);
  assert.equal(f.responsavel, "");
  assert.equal(filtrosAtivos(f), 4); // país, situação, abertas, atrasado (estado e busca têm atalho próprio)
  assert.deepEqual(lerFiltros(Object.fromEntries(new URLSearchParams(montarQuery(f).slice(1)))), f);
  assert.equal(lerFiltros({ tamanho: "37" }).tamanho, 25);
  assert.equal(montarQuery(lerFiltros({})), "");
});

test("documento e localização: CNPJ formatado e clientes de outros países sem UF", () => {
  assert.equal(rotuloDocumento("12345678000190", "BRASIL"), "CNPJ 12.345.678/0001-90");
  assert.equal(rotuloDocumento("30-71234567-8", "Argentina"), "ID fiscal 30-71234567-8");
  assert.equal(rotuloDocumento(null, "Brasil"), null);
  assert.equal(localizacao({ cidade: "Caxias do Sul", estado: "RS", pais: "Brasil" }), "Caxias do Sul · RS");
  assert.equal(localizacao({ cidade: "Córdoba", estado: null, pais: "Argentina" }), "Córdoba · Argentina");
});

// ─── Consulta no servidor (cliente de banco simulado) ───────────────────────────────────────

function banco({ visao = true, linhas = [], total = 0 } = {}) {
  const chamadas = [];
  const from = (tabela) => {
    const passos = [];
    chamadas.push({ tabela, passos });
    const proxy = new Proxy({}, { get(_, m) {
      if (m === "then") return (res) => res(tabela === "clientes_carteira" && !visao
        ? { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.clientes_carteira'" }, count: null }
        : { data: tabela === "followups" || tabela === "propostas" ? [] : linhas, error: null, count: total });
      return (...a) => { passos.push([m, ...a]); return proxy; };
    } });
    return proxy;
  };
  return { chamadas, from };
}
const passos = (c, nome) => c.passos.filter((p) => p[0] === nome);

test("carteira: busca, filtros, ordem estável e paginação acontecem no banco", async () => {
  const db = banco({ linhas: [{ id: "1", razao_social: "AURORA", nome_exibicao: "AURORA", propostas_abertas: "2", retorno_atrasado: true }], total: 532 });
  const f = lerFiltros({ q: "são 12.345", estado: "rs", abertas: "1", atrasado: "1", pagina: "3", tamanho: "25" });
  const r = await listarCarteira(db, f);
  assert.equal(r.ok, true);
  assert.equal(r.total, 532);
  assert.equal(r.itens[0].propostas_abertas, 2);
  const c = db.chamadas[0];
  assert.equal(c.tabela, "clientes_carteira");
  const ors = passos(c, "or").map((p) => p[1]);
  assert.deepEqual(ors, ["busca.ilike.%sao%", "busca.ilike.%12.345%,cnpj_digitos.ilike.%12345%"]);
  assert.ok(passos(c, "gt").some((p) => p[1] === "propostas_abertas"));
  assert.ok(passos(c, "eq").some((p) => p[1] === "retorno_atrasado" && p[2] === true));
  assert.deepEqual(passos(c, "range")[0].slice(1), [50, 74]);
  assert.deepEqual(passos(c, "order").map((p) => p[1]).slice(-2), ["ordem_nome", "id"]); // desempate estável
  assert.equal(db.chamadas.length, 1); // nenhuma consulta por linha
});

test("sem a atualização do banco: lista pela tabela, sem filtros de indicadores e com indicadores calculados em lote", async () => {
  const db = banco({ visao: false, linhas: [{ id: "a", razao_social: "X", nome_fantasia: null }, { id: "b", razao_social: "Y", nome_fantasia: "Ypsilon" }], total: 2 });
  const r = await listarCarteira(db, lerFiltros({ abertas: "1" }));
  assert.equal(r.ok, true);
  assert.equal(r.indicadoresDisponiveis, false);
  assert.equal(r.itens[1].nome, "Ypsilon");
  const tabela = db.chamadas.find((c) => c.tabela === "clientes");
  assert.equal(passos(tabela, "gt").length, 0);
  assert.equal(db.chamadas.filter((c) => c.tabela === "propostas").length, 1); // um lote só para a página
});

test("seletor: 10 por vez e indica se há mais resultados", async () => {
  const db = banco({ linhas: Array.from({ length: 10 }, (_, i) => ({ id: String(i), razao_social: `R${i}`, nome_exibicao: `N${i}` })), total: 37 });
  const r = await buscarParaSeletor(db, "plast", 2);
  assert.deepEqual([r.ok, r.itens.length, r.total, r.temMais], [true, 10, 37, true]);
  assert.deepEqual(passos(db.chamadas[0], "range")[0].slice(1), [10, 19]);
});
