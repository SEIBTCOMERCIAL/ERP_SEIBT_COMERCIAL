"use client";

// Digitação em MAIÚSCULAS sem atrapalhar o cursor: converte durante a digitação e ao colar,
// mantém a posição e a seleção (inclusive editando no meio do texto) e espera o fim da
// composição de teclados móveis/acentos antes de converter.
import { paraMaiusculas } from "@/lib/texto/maiusculas";

type Campo = HTMLInputElement | HTMLTextAreaElement;

/** Converte o valor do campo na hora, preservando cursor e seleção. Retorna o valor final. */
export function aplicarMaiusculas(el: Campo): string {
  const atual = el.value;
  const novo = paraMaiusculas(atual);
  if (novo === atual) return atual;
  const inicio = el.selectionStart;
  const fim = el.selectionEnd;
  el.value = novo;
  // A conversão em português mantém o tamanho do texto, então a posição continua válida.
  if (inicio !== null && fim !== null && document.activeElement === el) {
    try { el.setSelectionRange(Math.min(inicio, novo.length), Math.min(fim, novo.length)); } catch { /* campo sem seleção (ex.: tipo número) */ }
  }
  return novo;
}

const compondo = (e: React.SyntheticEvent) => Boolean((e.nativeEvent as InputEvent).isComposing);

/** Para campos não controlados (formulários enviados direto): `<input {...propsMaiusculas} />`. */
export const propsMaiusculas = {
  onInput: (e: React.FormEvent<Campo>) => { if (!compondo(e)) aplicarMaiusculas(e.currentTarget); },
  onCompositionEnd: (e: React.CompositionEvent<Campo>) => { aplicarMaiusculas(e.currentTarget); },
  autoCapitalize: "characters" as const,
};

/** Para campos controlados: `onChange={(e) => setValor(valorMaiusculo(e))}`. */
export function valorMaiusculo(e: React.ChangeEvent<Campo>): string {
  return compondo(e) ? e.currentTarget.value : aplicarMaiusculas(e.currentTarget);
}
