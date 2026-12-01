// Leitura do texto de um PDF com o leitor pdf.js (recebido como parâmetro: no navegador vem de import dinâmico,
// nos testes vem da versão para Node). Nada é enviado para fora: a leitura acontece no próprio aparelho.
import { montarLinhas, type LinhaPdf } from "./pdf-texto";

export const LIMITE_PDF_BYTES = 15 * 1024 * 1024;
export const LIMITE_PAGINAS = 30;

export type ErroLeitura = "grande" | "nao_pdf" | "protegido" | "invalido" | "falha";
export type ResultadoLeitura = { ok: true; linhas: LinhaPdf[]; paginas: number; paginasLidas: number } | { ok: false; erro: ErroLeitura };

export const MENSAGENS_ERRO: Record<ErroLeitura, string> = {
  grande: "O arquivo passa de 15 MB. Use uma versão menor do PDF ou preencha manualmente.",
  nao_pdf: "O arquivo escolhido não é um PDF.",
  protegido: "O PDF está protegido por senha. Gere uma cópia sem senha ou preencha manualmente.",
  invalido: "O arquivo está danificado ou não é um PDF válido.",
  falha: "Não foi possível ler o PDF. Tente novamente.",
};

/** Mínimo que usamos do pdf.js (as versões de navegador e de Node têm a mesma forma). */
export interface LeitorPdf {
  getDocument(p: { data: Uint8Array; isEvalSupported: boolean; disableFontFace?: boolean; useSystemFonts?: boolean; disableWorker?: boolean }): {
    promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }>; destroy?(): Promise<void> }>;
  };
}

/** Confere a assinatura do arquivo: todo PDF começa com "%PDF-" (aceita até 1 KB de lixo antes, como o próprio padrão permite). */
export function pareceSerPdf(bytes: Uint8Array): boolean {
  const inicio = new TextDecoder("latin1").decode(bytes.slice(0, 1024));
  return inicio.includes("%PDF-");
}

export async function extrairLinhasPdf(bytes: Uint8Array, leitor: LeitorPdf): Promise<ResultadoLeitura> {
  if (bytes.byteLength > LIMITE_PDF_BYTES) return { ok: false, erro: "grande" };
  if (!pareceSerPdf(bytes)) return { ok: false, erro: "nao_pdf" };
  let doc;
  try {
    // isEvalSupported: false — o PDF nunca executa código no navegador.
    doc = await leitor.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
  } catch (e) {
    const nome = (e as { name?: string })?.name ?? "";
    if (nome === "PasswordException") return { ok: false, erro: "protegido" };
    if (nome === "InvalidPDFException" || nome === "MissingPDFException") return { ok: false, erro: "invalido" };
    return { ok: false, erro: "falha" };
  }
  try {
    const linhas: LinhaPdf[] = [];
    const paginasLidas = Math.min(doc.numPages, LIMITE_PAGINAS);
    for (let p = 1; p <= paginasLidas; p++) {
      const pagina = await doc.getPage(p);
      const conteudo = await pagina.getTextContent();
      const trechos = (conteudo.items as Array<{ str?: string; transform?: number[]; height?: number }>)
        .filter((i) => typeof i.str === "string" && Array.isArray(i.transform))
        .map((i) => ({ str: i.str!, x: i.transform![4]!, y: i.transform![5]!, altura: i.height || Math.abs(i.transform![3]!) || 10 }));
      linhas.push(...montarLinhas(p, trechos));
    }
    return { ok: true, linhas, paginas: doc.numPages, paginasLidas };
  } catch {
    return { ok: false, erro: "falha" };
  } finally {
    await doc.destroy?.().catch(() => undefined);
  }
}
