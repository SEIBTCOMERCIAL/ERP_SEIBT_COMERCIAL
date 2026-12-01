// Monta as linhas de texto de um PDF a partir dos trechos que o leitor de PDF devolve (com posição na página).
// Sem dependência do leitor: recebe os trechos já extraídos, para poder ser testado.

export interface TrechoPdf { str: string; x: number; y: number; altura: number }
export interface LinhaPdf { pagina: number; texto: string }

/** Agrupa os trechos pela altura na página (de cima para baixo) e junta da esquerda para a direita. */
export function montarLinhas(pagina: number, trechos: TrechoPdf[]): LinhaPdf[] {
  const validos = trechos.filter((t) => t.str.trim() !== "");
  const ordenados = [...validos].sort((a, b) => b.y - a.y || a.x - b.x);
  const grupos: TrechoPdf[][] = [];
  for (const t of ordenados) {
    const tol = Math.max(2, t.altura * 0.45);
    const g = grupos.find((gr) => Math.abs(gr[0]!.y - t.y) <= tol);
    if (g) g.push(t); else grupos.push([t]);
  }
  return grupos
    .sort((a, b) => b[0]!.y - a[0]!.y)
    .map((g) => {
      const pecas = g.sort((a, b) => a.x - b.x);
      let texto = "";
      for (const p of pecas) texto += (texto && !texto.endsWith(" ") && !p.str.startsWith(" ") ? " " : "") + p.str;
      return { pagina, texto: texto.replace(/\s+/g, " ").trim() };
    })
    .filter((l) => l.texto !== "");
}
