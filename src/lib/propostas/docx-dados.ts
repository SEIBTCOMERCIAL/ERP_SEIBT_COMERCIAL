// Busca no banco tudo o que os modelos de Word da proposta precisam e escolhe o
// modelo: máquina → PROPOSTA MÁQUINA; peças com navalha → PROPOSTA NAVALHAS;
// demais peças (peneiras, rolamentos…) → PROPOSTA PENEIRAS/PEÇAS.
// Só roda no servidor (recebe o cliente do Supabase já criado).

import type { Banco } from "@/lib/supabase/tipos";
import type { DadosDocxProposta, ItemDocx, ModeloProposta } from "./docx-modelo";
import { moagemRotulo } from "./checklist";
import { ehMoinho, removerPainelDoTexto, removerPainelDoTitulo } from "./descritivo-maquina";
import { indiceItemCabecalho } from "./item-principal";

const FUSO = "America/Sao_Paulo";

function dataBR(d: Date): string {
  return d.toLocaleDateString("pt-BR", { timeZone: FUSO });
}

/** "2026-10-09" → dias desde a criação da proposta + data, ex.: "15 dias (até 09/10/2026)". */
function textoValidade(validade: string | null, criadoEm: string): string {
  if (!validade) return "15 dias";
  const [a, m, d] = validade.slice(0, 10).split("-").map(Number);
  const fim = Date.UTC(a!, m! - 1, d!);
  const [ca, cm, cd] = new Date(criadoEm).toLocaleDateString("en-CA", { timeZone: FUSO }).split("-").map(Number);
  const inicio = Date.UTC(ca!, cm! - 1, cd!);
  const dias = Math.round((fim - inicio) / 86_400_000);
  const ate = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${a}`;
  return dias > 0 ? `${dias} dias (até ${ate})` : `até ${ate}`;
}

function limparNomeArquivo(s: string): string {
  return s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
}

export async function carregarDadosDocx(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: Banco,
  propostaId: string
): Promise<{ dados: DadosDocxProposta; nomeArquivo: string; modelo: ModeloProposta } | null> {
  const { data: proposta } = await supabase
    .from("propostas")
    .select("id, numero, numero_completo, revisao, tipo, criado_em, condicao_pagamento, prazo_entrega, validade_proposta, cliente_id, responsavel_id, representante_id, contato_nome, contato_email, contato_telefone")
    .eq("id", propostaId)
    .is("deleted_at", null)
    .single();
  if (!proposta || (proposta.tipo !== "maquina" && proposta.tipo !== "pecas")) return null;

  const [
    { data: cliente },
    { data: contatos },
    { data: itens },
    { data: checklist },
    { data: responsavel },
    { data: representante },
  ] = await Promise.all([
    proposta.cliente_id
      ? supabase.from("clientes").select("razao_social, nome_fantasia, cidade, estado").eq("id", proposta.cliente_id).single()
      : Promise.resolve({ data: null }),
    proposta.cliente_id
      ? supabase.from("contatos_cliente").select("nome, tratamento, telefone, email, principal").eq("cliente_id", proposta.cliente_id).eq("ativo", true).order("principal", { ascending: false }).limit(1)
      : Promise.resolve({ data: [] }),
    (async () => {
      const campos = "descricao, quantidade, preco_tabela, preco_unitario, ipi_pct, total, observacao, produto:produtos(codigo, categoria)";
      const r = await supabase.from("itens_proposta").select(`${campos}, destaque`).eq("proposta_id", propostaId).order("ordem");
      return r.error ? supabase.from("itens_proposta").select(campos).eq("proposta_id", propostaId).order("ordem") : r;
    })(),
    supabase
      .from("checklist_tecnico")
      .select("segmento_aplicacao, produto_final, material, dimensoes, granulometria, moagem_tipo, forma_abastecimento, producao_horaria_kgh, voltagem")
      .eq("proposta_id", propostaId)
      .maybeSingle(),
    proposta.responsavel_id
      ? supabase.from("usuarios").select("nome").eq("id", proposta.responsavel_id).single()
      : Promise.resolve({ data: null }),
    proposta.representante_id
      ? supabase.from("representantes").select("nome").eq("id", proposta.representante_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const contato = contatos?.[0] ?? null;
  const cidade = (cliente?.cidade ?? "").trim();
  const uf = (cliente?.estado ?? "").trim();

  type ItemBanco = {
    descricao: string;
    quantidade: number;
    preco_tabela: number | null;
    preco_unitario: number;
    destaque?: boolean;
    ipi_pct: number | null;
    total: number | null;
    observacao: string | null;
    produto: { codigo: string; categoria: string } | null;
  };

  const itensBancoLista = (itens ?? []) as ItemBanco[];
  const ehEquipamento = (it: ItemBanco) => it.produto?.categoria === "maquina" && !/^painel el[ée]trico/i.test(it.descricao);

  // Com vários itens, o painel e as observações de NR-12 aparecem só no moinho (ou, sem moinho,
  // no primeiro equipamento). Os demais equipamentos saem sem o bloco do painel; o preço do painel
  // escolhido continua no valor do item.
  const equipamentos = itensBancoLista.filter(ehEquipamento);
  const principal = equipamentos.find((it) => ehMoinho(it.produto?.codigo, it.descricao)) ?? equipamentos[0] ?? null;

  const itensDocx: ItemDocx[] = itensBancoLista.map((it): ItemDocx => {
    const ipi = Number(it.ipi_pct ?? 0);
    const equipamento = ehEquipamento(it);
    const ehPrincipal = it === principal;
    const codigo = it.produto?.codigo ?? "";
    const jaTemCodigo = /C[ÓO]D\.?\s/i.test(it.descricao);
    const titulo = !equipamento && codigo && !jaTemCodigo && !it.descricao.includes(codigo)
      ? `${it.descricao} - CÓD. ${codigo}`
      : ehPrincipal || !equipamento ? it.descricao : removerPainelDoTitulo(it.descricao);
    const texto = it.observacao?.trim() || null;
    return {
      titulo,
      texto: texto && equipamento && !ehPrincipal ? removerPainelDoTexto(texto) || null : texto,
      completo: equipamento,
      maquina: ehPrincipal,
      quantidade: it.quantidade,
      precoTabela: it.preco_tabela != null ? Number(it.preco_tabela) : null,
      precoUnitario: Number(it.preco_unitario),
      ipiPct: ipi,
      total: Number(it.total ?? it.quantidade * it.preco_unitario * (1 + ipi / 100)),
    };
  });

  const moagem = moagemRotulo(checklist?.moagem_tipo);
  const nomeCliente = (cliente?.razao_social ?? cliente?.nome_fantasia ?? "").trim();
  const responsavelNome = (responsavel?.nome ?? "Departamento Comercial").trim();

  const itensBanco = itensBancoLista;
  const modelo: ModeloProposta =
    proposta.tipo === "maquina" ? "maquina"
    : itensBanco.some((it) => it.produto?.categoria === "navalha") ? "navalhas"
    : "pecas";

  const dados: DadosDocxProposta = {
    numero: proposta.numero_completo,
    data: dataBR(new Date(proposta.criado_em)),
    cliente: nomeCliente,
    endereco: [cidade, uf].filter(Boolean).join(" - ").toUpperCase(),
    cidade: cidade.toUpperCase(),
    estado: uf.toUpperCase(),
    tratamento: contato?.tratamento === "sra" ? "SRA." : "SR.",
    contato: (proposta.contato_nome ?? contato?.nome ?? "").trim(),
    telefone: (proposta.contato_telefone ?? contato?.telefone ?? "").trim(),
    email: (proposta.contato_email ?? contato?.email ?? "").trim(),
    cc: representante?.nome?.trim() ? `SEIBT – ${representante.nome.trim().toUpperCase()}` : "SEIBT",
    checklist: {
      segmento: checklist?.segmento_aplicacao ?? "",
      produto: checklist?.produto_final ?? "",
      material: checklist?.material ?? "",
      dimensoes: checklist?.dimensoes ?? "",
      granulometria: checklist?.granulometria ?? "",
      moagemSeco: !moagem ? "" : /^a\s*seco$/i.test(moagem) ? "SIM" : `NÃO – ${moagem}`,
      abastecimento: checklist?.forma_abastecimento ?? "",
      producao: checklist?.producao_horaria_kgh != null ? `${Number(checklist.producao_horaria_kgh).toLocaleString("pt-BR")} kg/h` : "",
      voltagem: checklist?.voltagem ?? "",
    },
    itens: itensDocx,
    condicaoPagamento: (proposta.condicao_pagamento ?? "").trim(),
    prazoEntrega: (proposta.prazo_entrega ?? "").trim(),
    validade: textoValidade(proposta.validade_proposta, proposta.criado_em),
    responsavel: responsavelNome,
  };

  const nomeArquivo = montarNomeArquivo({
    cliente: nomeCliente,
    cidade,
    uf,
    tipo: proposta.tipo,
    itens: itensBanco,
    numero: proposta.numero,
    numeroCompleto: proposta.numero_completo,
    revisao: proposta.revisao,
  });

  return { dados, nomeArquivo, modelo };
}

/**
 * Mesmo padrão de nome dos arquivos da SEIBT:
 * "CLIENTE - CIDADE - UF - 01 MGHS 300 A2 10 CV - 1173.docx"
 * "CLIENTE - CIDADE - UF - 09 NAVALHA ROTORA MGHS 800 + 1 ITEM - 1111 A.docx"
 */
export function montarNomeArquivo(p: {
  cliente: string;
  cidade: string;
  uf: string;
  tipo: string;
  itens: { descricao: string; quantidade: number; destaque?: boolean; produto: { codigo: string; categoria: string } | null }[];
  numero: number;
  /** Número completo da proposta (ex.: "SB01/2026" ou "1177/2026 A"); quando informado, vale no lugar de `numero`. */
  numeroCompleto?: string | null;
  revisao: string | null;
}): string {
  const ehMaquina = p.tipo === "maquina";
  const principal = p.itens[indiceItemCabecalho(p.itens)];
  const outros = ehMaquina ? 0 : p.itens.length - 1;
  const equipamento = principal
    ? `${String(principal.quantidade).padStart(2, "0")} ${ehMaquina ? principal.produto?.codigo ?? principal.descricao : principal.descricao}`
      + (outros > 0 ? ` + ${outros} ${outros === 1 ? "ITEM" : "ITENS"}` : "")
    : "";
  // "SB01/2026" → "SB01"; "1177/2026 A" → "1177" (a letra da revisão vem de `revisao`).
  const base = p.numeroCompleto?.replace(/\/.*$/, "").replace(/\s+[A-Z]+$/i, "").trim() || String(p.numero).padStart(4, "0");
  const numero = base + (p.revisao ? ` ${p.revisao}` : "");
  return limparNomeArquivo(
    [p.cliente.trim().toUpperCase(), p.cidade.trim().toUpperCase(), p.uf.trim().toUpperCase(), equipamento.toUpperCase(), numero]
      .filter(Boolean)
      .join(" - ")
  ) + ".docx";
}
