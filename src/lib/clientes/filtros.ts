// Filtros da carteira de clientes: leitura e montagem do endereço (vale no navegador e no servidor).
import { apenasDigitos, semAcento } from "@/lib/texto/maiusculas";

export const TAMANHOS_PAGINA = [25, 50, 100] as const;
export type Ordem = "nome" | "cidade" | "contato" | "abertas";
export const ORDENS: Record<Ordem, string> = { nome: "Nome", cidade: "Cidade", contato: "Último contato", abertas: "Propostas abertas" };

export interface FiltrosCarteira {
  q: string;
  estado: string;
  pais: string;
  responsavel: string;
  representante: string;
  situacao: "" | "prospect" | "ativo" | "inativo";
  abertas: boolean;
  atrasado: boolean;
  ordem: Ordem;
  pagina: number;
  tamanho: (typeof TAMANHOS_PAGINA)[number];
}

type Bruto = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function lerFiltros(sp: Bruto): FiltrosCarteira {
  const tamanho = Number(um(sp.tamanho));
  const situacao = um(sp.situacao);
  const ordem = um(sp.ordem) as Ordem;
  return {
    q: um(sp.q).slice(0, 80),
    estado: um(sp.estado).slice(0, 40),
    pais: um(sp.pais).slice(0, 60),
    responsavel: UUID.test(um(sp.responsavel)) ? um(sp.responsavel) : "",
    representante: UUID.test(um(sp.representante)) ? um(sp.representante) : "",
    situacao: situacao === "prospect" || situacao === "ativo" || situacao === "inativo" ? situacao : "",
    abertas: um(sp.abertas) === "1",
    atrasado: um(sp.atrasado) === "1",
    ordem: ordem in ORDENS ? ordem : "nome",
    pagina: Math.max(1, Math.floor(Number(um(sp.pagina))) || 1),
    tamanho: (TAMANHOS_PAGINA as readonly number[]).includes(tamanho) ? (tamanho as FiltrosCarteira["tamanho"]) : 25,
  };
}

export function montarQuery(f: Partial<FiltrosCarteira>): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.estado) p.set("estado", f.estado);
  if (f.pais) p.set("pais", f.pais);
  if (f.responsavel) p.set("responsavel", f.responsavel);
  if (f.representante) p.set("representante", f.representante);
  if (f.situacao) p.set("situacao", f.situacao);
  if (f.abertas) p.set("abertas", "1");
  if (f.atrasado) p.set("atrasado", "1");
  if (f.ordem && f.ordem !== "nome") p.set("ordem", f.ordem);
  if (f.tamanho && f.tamanho !== 25) p.set("tamanho", String(f.tamanho));
  if (f.pagina && f.pagina > 1) p.set("pagina", String(f.pagina));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Filtros complementares ativos (o estado tem atalho próprio e a busca não conta). */
export function filtrosAtivos(f: FiltrosCarteira): number {
  return [f.pais, f.responsavel, f.representante, f.situacao, f.abertas, f.atrasado].filter(Boolean).length;
}

/** Palavras da busca, sem acento, em minúsculas e sem caracteres que quebram o filtro do banco.
 * Cada palavra precisa aparecer (em qualquer campo); palavras numéricas também procuram no CNPJ sem pontuação. */
export function termosDeBusca(texto: string): Array<{ texto: string; digitos: string }> {
  return semAcento(texto)
    .replace(/[,()%*\\"'`;:]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((t) => ({ texto: t, digitos: /^[\d./-]+$/.test(t) ? apenasDigitos(t) : "" }));
}

/** Documento fiscal: CNPJ brasileiro com máscara; outros países como foram cadastrados. */
export function rotuloDocumento(cnpj: string | null, pais: string | null): string | null {
  if (!cnpj) return null;
  const d = apenasDigitos(cnpj);
  const brasil = !pais || semAcento(pais) === "brasil";
  if (brasil && d.length === 14) return `CNPJ ${d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}`;
  if (brasil && d.length === 11) return `CPF ${d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")}`;
  return `${brasil ? "Documento" : "ID fiscal"} ${cnpj}`;
}

export function localizacao(c: { cidade: string | null; estado: string | null; pais: string | null }): string {
  const cidadeUf = [c.cidade, c.estado].filter(Boolean).join(" · ");
  const pais = c.pais && semAcento(c.pais) !== "brasil" ? c.pais : null;
  return [cidadeUf, pais].filter(Boolean).join(" · ") || "—";
}
