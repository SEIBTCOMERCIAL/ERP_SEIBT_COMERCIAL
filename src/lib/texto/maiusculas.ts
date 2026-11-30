// Regra única para textos de negócio em MAIÚSCULAS (nomes, razão social, endereço, cidade, descrições, buscas).
// Vale no navegador e no servidor. Preserva acentos ("são paulo" → "SÃO PAULO").
// NÃO aplicar a e-mails, sites, senhas, identificadores técnicos, nomes de arquivo, números ou campos com máscara.

export function paraMaiusculas(texto: string): string {
  return texto.toLocaleUpperCase("pt-BR");
}

/** Converte só os campos informados de um objeto (os demais ficam como vieram). Valores vazios continuam vazios. */
export function maiusculasNosCampos<T extends Record<string, unknown>>(dados: T, campos: Array<keyof T>): T {
  const copia = { ...dados };
  for (const c of campos) {
    const v = copia[c];
    if (typeof v === "string") (copia as Record<keyof T, unknown>)[c] = paraMaiusculas(v);
  }
  return copia;
}

/** Converte, num FormData, apenas os campos de texto listados (uso nas ações do servidor). */
export function maiusculasNoFormulario(formData: FormData, campos: string[]): void {
  for (const c of campos) {
    const v = formData.get(c);
    if (typeof v === "string") formData.set(c, paraMaiusculas(v));
  }
}

/** Texto sem acentos e em minúsculas, para comparar buscas com registros antigos gravados de qualquer forma. */
export function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export const apenasDigitos = (texto: string | null | undefined): string => (texto ?? "").replace(/\D/g, "");
