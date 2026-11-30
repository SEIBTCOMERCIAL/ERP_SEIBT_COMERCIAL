// Totais da proposta: uma única regra usada ao criar, editar, duplicar e ao adicionar/remover itens.
// (O preço unitário já vem com o desconto ou acréscimo aplicado — ver precoComAjuste em ./revisao.)

/** Total do item: quantidade × preço unitário final × (1 + IPI%). */
export function totalDoItem(quantidade: number, precoUnitario: number, ipiPct: number | null | undefined): number {
  return quantidade * precoUnitario * (1 + (Number(ipiPct) || 0) / 100);
}

/** Valor total da proposta: soma dos totais dos itens (item sem total conta como zero). */
export function totalDaProposta(itens: Array<{ total: number | null | undefined }>): number {
  return itens.reduce((soma, i) => soma + (Number(i.total) || 0), 0);
}
