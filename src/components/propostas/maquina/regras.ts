// Regras do assistente de proposta de máquina (painel, checklist, textos padrão). Sem tela, sem banco.
import { rotulosPainel } from "@/lib/produtos/painel";
import { ROTULOS_MOAGEM } from "@/lib/propostas/checklist";
import type { ProdutoComDetalhes } from "@/types/database";

export const PASSOS_MAQUINA = [
  { num: 1, rotulo: "Cliente" },
  { num: 2, rotulo: "Checklist" },
  { num: 3, rotulo: "Máquina" },
  { num: 4, rotulo: "Itens" },
  { num: 5, rotulo: "Finalizar" },
];

export const CHECKLIST_CAMPOS = [
  { name: "segmento_aplicacao", label: "Segmento de aplicação" },
  { name: "produto_final", label: "Produto final" },
  { name: "material", label: "Material" },
  { name: "dimensoes", label: "Dimensões" },
  { name: "granulometria", label: "Granulometria" },
];

export const CHECKLIST_SELECOES = [
  { name: "moagem_tipo", label: "Tipo de moagem", options: ROTULOS_MOAGEM },
  { name: "forma_abastecimento", label: "Abastecimento", options: ["Esteira transportadora", "Manual", "Silo", "Pneumático"] },
  { name: "voltagem", label: "Voltagem", options: ["380V 60Hz", "220V 60Hz", "440V 60Hz", "Outro"] },
];

export const CHECKLIST_INICIAL: Record<string, string> = {
  segmento_aplicacao: "", produto_final: "", material: "", dimensoes: "", granulometria: "", moagem_tipo: "A seco",
  forma_abastecimento: "Esteira transportadora", producao_horaria_kgh: "", voltagem: "380V 60Hz",
};

// Textos padrão do modelo "PROPOSTA MÁQUINA 2026".
export const CONDICAO_PADRAO = "35% no pedido;\n15% a 30 dias do pedido;\n15% a 60 dias do pedido;\nSaldo em 28/56 ddl.";
export const PRAZO_PADRAO = "120/130 dias da confirmação do pedido, aprovação do projeto e quitação da parcela de sinal*";

export type OpcaoPainel = "sem" | "220" | "380";

/** Equipamento escolhido na proposta: quantidade e painel de cada um. */
export interface MaquinaEscolhida {
  id: string;
  /** null = ainda não escolheu o painel (obrigatório quando o item tem preço de painel). */
  painel: OpcaoPainel | null;
  quantidade: number;
}

export const OPCOES_PAINEL: { valor: OpcaoPainel; label: string }[] = [
  { valor: "sem", label: "Sem painel" },
  { valor: "220", label: "Com painel 220V" },
  { valor: "380", label: "Com painel 380V" },
];

/** Exaustor: o painel é compartilhado (campo 220V do cadastro) ou dedicado (campo 380V); sem voltagem. */
export function tipoPainelDe(m: ProdutoComDetalhes, opcao: OpcaoPainel | null): "compartilhado" | "dedicado" | undefined {
  if (!rotulosPainel(m.linha).compartilhado) return undefined;
  return opcao === "220" ? "compartilhado" : opcao === "380" ? "dedicado" : undefined;
}

/** Texto da opção de painel na tela, conforme o equipamento. */
export function rotuloOpcaoPainel(m: ProdutoComDetalhes, op: { valor: OpcaoPainel; label: string }): string {
  if (op.valor === "sem") return op.label;
  const r = rotulosPainel(m.linha);
  if (!r.compartilhado) return op.label;
  return `Com ${r.p220.toLowerCase().replace("compartilhado", op.valor === "220" ? "compartilhado" : "dedicado")}`;
}

/** Preço do painel na voltagem pedida; null quando não há preço cadastrado. */
export function precoPainel(m: ProdutoComDetalhes, voltagem: "220" | "380"): number | null {
  const p = voltagem === "220" ? m.preco_painel_220 : m.preco_painel_380;
  return p != null && p > 0 ? p : null;
}

export function temPainel(m: ProdutoComDetalhes): boolean {
  return precoPainel(m, "220") != null || precoPainel(m, "380") != null;
}
