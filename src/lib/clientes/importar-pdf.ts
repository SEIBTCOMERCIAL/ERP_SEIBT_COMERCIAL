// Leitura de fichas cadastrais em PDF: identifica a empresa principal e separa o que é de terceiros
// (referências bancárias, clientes, fornecedores, sócios, endereços de cobrança e entrega).
// Regra geral: só preenche o que está escrito no documento; nada é deduzido nem inventado.
// O texto do PDF é tratado só como dado (nunca como instrução). Sem banco e sem tela, para poder ser testado.
import type { LinhaPdf } from "./pdf-texto";

export type CampoImportado =
  | "razao_social" | "nome_fantasia" | "cnpj" | "inscricao_estadual"
  | "logradouro" | "numero" | "complemento" | "bairro" | "cidade" | "estado" | "cep" | "pais"
  | "telefones" | "email" | "site" | "contato_nome" | "contato_cargo";

export const ROTULOS_CAMPOS: Record<CampoImportado, string> = {
  razao_social: "Razão social", nome_fantasia: "Nome fantasia", cnpj: "CNPJ / identificação fiscal",
  inscricao_estadual: "Inscrição estadual", logradouro: "Logradouro", numero: "Número", complemento: "Complemento",
  bairro: "Bairro", cidade: "Cidade", estado: "Estado (UF)", cep: "CEP", pais: "País", telefones: "Telefones",
  email: "E-mail", site: "Site", contato_nome: "Contato", contato_cargo: "Função do contato",
};

export const ORDEM_CAMPOS = Object.keys(ROTULOS_CAMPOS) as CampoImportado[];

export interface ValorEncontrado { valor: string; pagina: number; revisar?: string }

export interface EmpresaCandidata { documento: string; nome: string | null; pagina: number }

export interface ResultadoImportacao {
  /** ok: há dados para revisar · sem_texto: o PDF é imagem · insuficiente: não achou razão social nem CNPJ ·
   *  escolher_empresa: há mais de uma empresa possível e o usuário precisa escolher. */
  situacao: "ok" | "sem_texto" | "insuficiente" | "escolher_empresa";
  campos: Partial<Record<CampoImportado, ValorEncontrado>>;
  candidatas: EmpresaCandidata[];
  /** Trechos que foram lidos e NÃO usados no cadastro (ex.: "Referência bancária (pág. 1)"). */
  ignorados: string[];
  avisos: string[];
}

export const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];

// ─── Utilidades ───────────────────────────────────────────────────────────────

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");
const chave = (t: string) => semAcento(t).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const digitos = (t: string) => t.replace(/\D/g, "");

/** Uniformiza o que o leitor de PDF separa: traços, espaços em volta de hífen entre números, "E - MAIL", ":" soltos. */
export function normalizarLinha(t: string): string {
  return t
    .replace(/[‐-―−]/g, "-")
    .replace(/ /g, " ")
    .replace(/(\d)\s*-\s*(\d)/g, "$1-$2")
    .replace(/(\d)\s*\.\s*(\d)/g, "$1.$2")
    .replace(/(\d)\s*\/\s*(\d)/g, "$1/$2")
    .replace(/\bE\s*-\s*MAIL\b/gi, "E-MAIL")
    .replace(/\s+:/g, ":")
    .replace(/\s+/g, " ")
    .trim();
}

/** CNPJ com dígitos verificadores válidos. */
export function cnpjValido(valor: string): boolean {
  const d = digitos(valor);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (base: string, pesos: number[]) => {
    const s = base.split("").reduce((acc, n, i) => acc + Number(n) * pesos[i]!, 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const p2 = [6, ...p1];
  return calc(d.slice(0, 12), p1) === Number(d[12]) && calc(d.slice(0, 13), p2) === Number(d[13]);
}

export const formatarCnpj = (valor: string) => {
  const d = digitos(valor);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : valor.trim();
};

const RE_CNPJ = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g;
const RE_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const RE_SITE = /\b(?:https?:\/\/[^\s,;]+|www\.[^\s,;@]+)/gi;
const RE_CEP = /\b(\d{2})\.?(\d{3})-?(\d{3})\b/;
const SUFIXO_EMPRESA = /\b(LTDA|LIMITADA|S\.?\s?\/?A\.?|EIRELI|EPP|MEI?|S\/S|SOCIEDADE|COOPERATIVA|INC\.?|LLC|CORP\.?|GMBH|S\.?R\.?L\.?|S\.?A\.?S\.?)\b\.?\)?$/i;

/** Telefones de um texto, no formato "(11) 4681-4344". Números sem DDD herdam o DDD do anterior. */
export function extrairTelefones(texto: string): string[] {
  const t = normalizarLinha(texto);
  const re = /(?:\+?\s*55\s*)?(?:\(\s*(?:0\s*x\s*x\s*)?0?(\d{2})\s*\)|\b0?(\d{2})(?=\s+\d{4,5}-?\d{4}\b))?\s*(\d{4,5})[-.\s]?(\d{4})\b/gi;
  const saida: string[] = [];
  let ddd: string | null = null;
  for (const m of Array.from(t.matchAll(re))) {
    const novoDdd = m[1] ?? m[2] ?? null;
    if (novoDdd) ddd = novoDdd;
    const numero = `${m[3]}-${m[4]}`;
    const f = ddd ? `(${ddd}) ${numero}` : numero;
    if (!saida.includes(f)) saida.push(f);
  }
  return saida;
}

// ─── Rótulos ──────────────────────────────────────────────────────────────────

type Rotulo = CampoImportado | "endereco" | "uf_cidade" | "doc_estrangeiro";

const ROTULOS: Array<{ campo: Rotulo; re: RegExp }> = [
  { campo: "razao_social", re: /RAZ[ÃA]O\s+SOCIAL|NOME\s+EMPRESARIAL|DENOMINA[ÇC][ÃA]O\s+SOCIAL/ },
  { campo: "nome_fantasia", re: /NOME\s+FANTASIA|FANTASIA/ },
  { campo: "cnpj", re: /C\.?\s?N\.?\s?P\.?\s?J\.?(?:\s*\/\s*M\.?\s?F\.?)?|CNPJ(?:\/MF)?/ },
  { campo: "doc_estrangeiro", re: /TAX\s+ID|VAT(?:\s+(?:NUMBER|NO\.?))?|R\.?U\.?T\.?|N\.?I\.?T\.?|R\.?F\.?C\.?|EIN|IDENTIFICA[ÇC][ÃA]O\s+FISCAL/ },
  { campo: "inscricao_estadual", re: /INSCRI[ÇC][ÃA]O\s+ESTADUAL|INSC\.?\s*ESTADUAL|INSC\.?\s*EST\.?|I\.\s?E\./ },
  { campo: "endereco", re: /ENDERE[ÇC]O(?:\s+COMPLETO|\s+COMERCIAL|\s+DA\s+EMPRESA)?|LOGRADOURO/ },
  { campo: "numero", re: /N[ÚU]MERO|N[º°]/ },
  { campo: "complemento", re: /COMPLEMENTO/ },
  { campo: "bairro", re: /BAIRRO/ },
  { campo: "cidade", re: /CIDADE|MUNIC[ÍI]PIO/ },
  { campo: "estado", re: /ESTADO|U\.?F\.?/ },
  { campo: "cep", re: /C\.?E\.?P\.?/ },
  { campo: "pais", re: /PA[ÍI]S/ },
  { campo: "telefones", re: /TELEFONES?|TELS?\.?|FONES?|CELULAR|FAX|WHATSAPP/ },
  { campo: "email", re: /E-?MAILS?|CORREIO\s+ELETR[ÔO]NICO/ },
  { campo: "site", re: /SITE|HOME\s*PAGE|WEBSITE/ },
  { campo: "contato_nome", re: /PESSOA\s+DE\s+CONTATO|CONTATO(?:\s+COMERCIAL|\s+PRINCIPAL)?|COMPRADOR(?:A)?/ },
  { campo: "contato_cargo", re: /CARGO|FUN[ÇC][ÃA]O|DEPARTAMENTO/ },
];

const ROTULO_INICIO = new RegExp(`^(${ROTULOS.map((r) => r.re.source).join("|")})\\s*(?::+|\\.{2,}|-\\s|\\s)`, "i");

interface Rotulado { campo: Rotulo; valor: string }

/** Lê "RÓTULO: valor" (o primeiro rótulo pode vir sem ":"; os seguintes na mesma linha precisam de ":"). */
function lerRotulos(linha: string): Rotulado[] {
  const t = linha;
  if (!ROTULO_INICIO.test(t)) return [];
  const saida: Rotulado[] = [];
  // Quebra a linha em pedaços "RÓTULO: valor" (rótulos com ":" no meio da linha).
  const marcas: Array<{ pos: number; fim: number; campo: Rotulo }> = [];
  const achar = (texto: string, pos: number, exigeDoisPontos: boolean) => {
    for (const r of ROTULOS) {
      const re = new RegExp(`^(${r.re.source})\\s*${exigeDoisPontos ? ":+" : "(?::+|\\.{2,}|-\\s|\\s)"}`, "i");
      const m = texto.slice(pos).match(re);
      if (m) return { pos, fim: pos + m[0].length, campo: r.campo };
    }
    return null;
  };
  const primeira = achar(t, 0, false);
  if (!primeira) return [];
  marcas.push(primeira);
  for (let i = primeira.fim; i < t.length; i++) {
    if (i > 0 && /\S/.test(t[i - 1]!) && !/[\s\-|/]/.test(t[i - 1]!)) continue;
    const m = achar(t, i, true);
    if (m) { marcas.push(m); i = m.fim - 1; }
  }
  for (let k = 0; k < marcas.length; k++) {
    const fim = k + 1 < marcas.length ? marcas[k + 1]!.pos : t.length;
    const valor = t.slice(marcas[k]!.fim, fim).replace(/^[\s:.\-]+/, "").replace(/[\s|\-/]+$/, "").trim();
    saida.push({ campo: marcas[k]!.campo, valor });
  }
  return saida;
}

// ─── Seções ───────────────────────────────────────────────────────────────────

type Secao = "neutra" | "banco" | "clientes" | "fornecedores" | "socios" | "referencias" | "cobranca" | "entrega";

const TITULOS: Array<{ secao: Secao; re: RegExp; nome: string }> = [
  { secao: "banco", re: /^(REFER[ÊE]NCIAS?\s+BANC[ÁA]RIAS?|DADOS\s+BANC[ÁA]RIOS|BANCOS?\s*(?:[:\-]|$)|INFORMA[ÇC][ÕO]ES\s+BANC[ÁA]RIAS)/i, nome: "Referência bancária" },
  { secao: "clientes", re: /^((PRINCIPAIS|REFER[ÊE]NCIAS\s+DE)\s+CLIENTES|CLIENTES\s*(?:[:\-]|$))/i, nome: "Clientes citados" },
  { secao: "fornecedores", re: /^((PRINCIPAIS|REFER[ÊE]NCIAS\s+DE)\s+FORNECEDORES|FORNECEDORES\s*(?:[:\-]|$))/i, nome: "Fornecedores citados" },
  { secao: "referencias", re: /^REFER[ÊE]NCIAS?\s+(COMERCIAIS?|PESSOAIS)/i, nome: "Referências comerciais" },
  { secao: "socios", re: /^(COMPOSI[ÇC][ÃA]O\s+SOCIET[ÁA]RIA|QUADRO\s+SOCIET[ÁA]RIO|QUADRO\s+DE\s+S[ÓO]CIOS|S[ÓO]CIOS?\s*(?:[:\-]|$)|DIRETORIA|ADMINISTRADORES|REPRESENTANTES?\s+LEGAIS?)/i, nome: "Sócios e diretores" },
  { secao: "cobranca", re: /^(ENDERE[ÇC]O\s+(DE|PARA)\s+)?COBRAN[ÇC]A\b/i, nome: "Endereço de cobrança" },
  { secao: "entrega", re: /^(ENDERE[ÇC]O\s+(DE|PARA)\s+)?ENTREGA\b|^LOCAL\s+DE\s+ENTREGA/i, nome: "Endereço de entrega" },
  { secao: "neutra", re: /^((INFORMA[ÇC][ÕO]ES|DADOS)\s+(CADASTRAIS|DA\s+EMPRESA|GERAIS|DO\s+CLIENTE)|FICHA\s+CADASTRAL|CADASTRO\s+DE\s+CLIENTE|PRINCIPAIS\s+ATIVIDADES|ATIVIDADES?\s*(?:[:\-]|$)|RAMO\s+DE\s+ATIVIDADE|OBSERVA[ÇC][ÕO]ES)/i, nome: "" },
];

const SECOES_TERCEIROS: Secao[] = ["banco", "clientes", "fornecedores", "socios", "referencias"];

interface LinhaClassificada { pagina: number; texto: string; secao: Secao; timbre: boolean; indice: number }

/** Marca cada linha com a seção a que pertence; linhas repetidas em várias páginas (timbre) ficam à parte. */
function classificar(linhas: LinhaPdf[], ignorados: string[]): LinhaClassificada[] {
  const norm = linhas.map((l) => ({ ...l, texto: normalizarLinha(l.texto) })).filter((l) => l.texto);
  const paginasPorTexto = new Map<string, Set<number>>();
  for (const l of norm) {
    const k = chave(l.texto);
    paginasPorTexto.set(k, (paginasPorTexto.get(k) ?? new Set()).add(l.pagina));
  }
  const totalPaginas = new Set(norm.map((l) => l.pagina)).size;
  let secao: Secao = "neutra";
  const saida: LinhaClassificada[] = [];
  norm.forEach((l, indice) => {
    const timbre = totalPaginas >= 2 && (paginasPorTexto.get(chave(l.texto))?.size ?? 0) >= 2;
    if (timbre) { saida.push({ ...l, secao: "neutra", timbre: true, indice }); return; }
    const titulo = TITULOS.find((t) => t.re.test(l.texto));
    if (titulo) {
      secao = titulo.secao;
      if (titulo.nome) {
        const desc = `${titulo.nome} (pág. ${l.pagina})`;
        if (!ignorados.includes(desc)) ignorados.push(desc);
      }
    } else if ((secao === "cobranca" || secao === "entrega") && lerRotulos(l.texto).some((r) => ["cnpj", "inscricao_estadual", "razao_social", "nome_fantasia"].includes(r.campo))) {
      // Cobrança/entrega terminam quando volta um dado próprio da empresa.
      secao = "neutra";
    }
    saida.push({ ...l, secao, timbre: false, indice });
  });
  return saida;
}

// ─── Endereço ─────────────────────────────────────────────────────────────────

export interface EnderecoLido { logradouro?: string; numero?: string; complemento?: string; bairro?: string; cidade?: string; estado?: string; cep?: string; incerto?: boolean }

const RE_COMPLEMENTO = /^(?:SALA|SL|APTO|APT|AP|BLOCO|BL|GALP[ÃA]O|LOTE|LT|QUADRA|QD|ANDAR|CONJUNTO|CONJ|CJ|KM|BOX|UNIDADE|LOJA|FUNDOS|T[ÉE]RREO)(?:\.|\s|\d|$)/i;

/** Separa um endereço escrito em uma ou duas linhas: "Rua X, 53 - Centro - CEP 06950-000 - Juquitiba - SP". */
export function lerEndereco(texto: string): EnderecoLido {
  let t = normalizarLinha(texto).replace(/\bS\s*\/\s*N[º°]?\b/gi, "S/N");
  const r: EnderecoLido = {};
  const cep = t.match(RE_CEP);
  if (cep) { r.cep = `${cep[1]}${cep[2]}-${cep[3]}`; t = t.replace(cep[0], " "); }
  t = t.replace(/\bC\.?E\.?P\.?\s*[:.]*\s*/gi, " ");
  let partes = t.split(/\s*(?:\s-\s|,|;|\||\/(?!N\b)|\s-$|^-\s)\s*/).map((p) => p.replace(/^[-.\s]+|[-.\s]+$/g, "").trim()).filter(Boolean);
  // UF: última parte que é só uma sigla de estado (ou termina com ela).
  for (let i = partes.length - 1; i >= 0; i--) {
    const p = partes[i]!;
    if (UFS.includes(p.toUpperCase().replace(/\.$/, ""))) { r.estado = p.toUpperCase().replace(/\.$/, ""); partes.splice(i, 1); break; }
    const fimUf = p.match(/^(.*\S)\s+([A-Z]{2})\.?$/);
    if (fimUf && UFS.includes(fimUf[2]!) && i === partes.length - 1) { r.estado = fimUf[2]; partes[i] = fimUf[1]!; break; }
  }
  if (partes.length === 0) return r;
  // Logradouro e número.
  let primeira = partes.shift()!;
  const numNoFim = primeira.match(/^(.*?\D)[\s,]+(?:N[º°o]?\.?\s*)?(\d+[A-Z]?|S\/N)$/i);
  if (numNoFim && /[A-Z]/i.test(numNoFim[1]!)) { primeira = numNoFim[1]!.trim(); r.numero = numNoFim[2]!.toUpperCase(); }
  r.logradouro = primeira;
  // Número sozinho ("53") ou seguido de complemento ("s/n Quadra 01").
  const num = !r.numero && partes[0] ? partes[0].match(/^(?:N[º°o]?\.?\s*)?(\d+[A-Z]?|S\/N)(?:\s+(.+))?$/i) : null;
  if (num && (!num[2] || RE_COMPLEMENTO.test(num[2]))) {
    partes.shift();
    r.numero = num[1]!.toUpperCase();
    if (num[2]) r.complemento = num[2];
  }
  partes = partes.filter((p) => {
    if (RE_COMPLEMENTO.test(p)) { r.complemento = r.complemento ? `${r.complemento} - ${p}` : p; return false; }
    return true;
  });
  // O que sobra: bairro e cidade (a cidade é a mais próxima da UF).
  if (partes.length >= 2) { r.cidade = partes[partes.length - 1]; r.bairro = partes[partes.length - 2]; if (partes.length > 2) r.incerto = true; }
  else if (partes.length === 1) { if (r.estado) r.cidade = partes[0]; else { r.bairro = partes[0]; r.incerto = true; } }
  return r;
}

const ehLinhaDeEndereco = (t: string) => /^(R\.|RUA|AV\.?|AVENIDA|ROD\.?|RODOVIA|ESTRADA|EST\.|ALAMEDA|AL\.|TRAVESSA|TV\.|PRA[ÇC]A|P[ÇC]\.|LARGO|VIA|SETOR|QUADRA|SQN|SHN|LOTEAMENTO)\s/i.test(t);

// ─── Análise principal ────────────────────────────────────────────────────────

interface Achado { valor: string; pagina: number; fonte: "rotulo" | "timbre" | "texto" }

export function analisarFicha(linhas: LinhaPdf[], opcoes: { documentoEscolhido?: string } = {}): ResultadoImportacao {
  const ignorados: string[] = [];
  const avisos: string[] = [];
  const totalTexto = linhas.reduce((s, l) => s + l.texto.replace(/\s/g, "").length, 0);
  if (totalTexto < 20) return { situacao: "sem_texto", campos: {}, candidatas: [], ignorados, avisos };

  const todas = classificar(linhas, ignorados);
  const elegiveis = todas.filter((l) => !SECOES_TERCEIROS.includes(l.secao));
  const proprias = elegiveis.filter((l) => l.secao === "neutra");

  // Rótulos (com continuação na linha seguinte quando o valor quebra ou vem vazio).
  const rotulados: Array<Rotulado & { pagina: number; timbre: boolean; secao: Secao; indice: number }> = [];
  for (let i = 0; i < elegiveis.length; i++) {
    const l = elegiveis[i]!;
    const lidos = lerRotulos(l.texto);
    for (let k = 0; k < lidos.length; k++) {
      const r = lidos[k]!;
      const ultimo = k === lidos.length - 1;
      const prox = elegiveis[i + 1];
      const proxLivre = prox && prox.pagina === l.pagina && prox.secao === l.secao && !prox.timbre && lerRotulos(prox.texto).length === 0 && !TITULOS.some((t) => t.re.test(prox.texto));
      if (ultimo && proxLivre && (r.valor === "" || (r.campo === "endereco" && /^-\s?/.test(prox!.texto)))) {
        r.valor = `${r.valor} ${prox!.texto}`.trim();
        i++;
      }
      rotulados.push({ ...r, pagina: l.pagina, timbre: l.timbre, secao: l.secao, indice: l.indice });
    }
  }

  // Empresas possíveis: CNPJs válidos fora das seções de terceiros.
  const cnpjs: Array<{ documento: string; pagina: number; indice: number; rotulado: boolean }> = [];
  for (const l of proprias) {
    for (const m of Array.from(l.texto.matchAll(RE_CNPJ))) {
      if (!cnpjValido(m[0])) continue;
      const doc = formatarCnpj(m[0]);
      const rotulado = lerRotulos(l.texto).some((r) => r.campo === "cnpj" && r.valor.includes(m[0]));
      if (!cnpjs.some((c) => c.documento === doc)) cnpjs.push({ documento: doc, pagina: l.pagina, indice: l.indice, rotulado });
      else if (rotulado) cnpjs.find((c) => c.documento === doc)!.rotulado = true;
    }
  }
  const nomePerto = (indice: number): string | null => {
    const pos = todas.findIndex((l) => l.indice === indice);
    for (let j = pos; j >= Math.max(0, pos - 4); j--) {
      const t = todas[j]!.texto;
      const rot = lerRotulos(t).find((r) => r.campo === "razao_social" && r.valor);
      if (rot) return rot.valor;
      if (SUFIXO_EMPRESA.test(t) && lerRotulos(t).length === 0) return t;
    }
    return null;
  };
  const candidatas: EmpresaCandidata[] = cnpjs.map((c) => ({ documento: c.documento, nome: nomePerto(c.indice), pagina: c.pagina }));

  const campos: Partial<Record<CampoImportado, ValorEncontrado>> = {};
  const por = (c: CampoImportado, a: Achado | undefined, revisar?: string) => {
    if (!a || !a.valor.trim()) return;
    campos[c] = { valor: a.valor.trim(), pagina: a.pagina, ...(revisar ? { revisar } : {}) };
  };

  // Qual empresa é a principal.
  let escolhido: string | null = null;
  let blocoRestrito: { de: number; ate: number } | null = null;
  const comRotulo = cnpjs.filter((c) => c.rotulado);
  if (opcoes.documentoEscolhido) {
    escolhido = formatarCnpj(opcoes.documentoEscolhido);
  } else if (comRotulo.length === 1) {
    escolhido = comRotulo[0]!.documento;
  } else if (cnpjs.length === 1) {
    escolhido = cnpjs[0]!.documento;
  } else if (cnpjs.length > 1) {
    return { situacao: "escolher_empresa", campos: {}, candidatas, ignorados, avisos: [`O documento tem ${cnpjs.length} empresas com CNPJ. Escolha qual será cadastrada.`] };
  }
  // Quando o usuário escolheu entre várias, usa só o trecho daquela empresa (até o CNPJ seguinte).
  if (opcoes.documentoEscolhido && cnpjs.length > 1) {
    const ordem = [...cnpjs].sort((a, b) => a.indice - b.indice);
    const i = ordem.findIndex((c) => c.documento === escolhido);
    if (i >= 0) {
      const inicioNome = todas.findIndex((l) => l.indice === ordem[i]!.indice);
      let de = ordem[i]!.indice;
      // Nome da empresa: a linha com nome de empresa mais próxima acima do CNPJ (para no primeiro achado).
      for (let j = inicioNome; j >= Math.max(0, inicioNome - 4); j--) if (SUFIXO_EMPRESA.test(todas[j]!.texto) || lerRotulos(todas[j]!.texto).some((r) => r.campo === "razao_social")) { de = todas[j]!.indice; break; }
      const ate = i + 1 < ordem.length ? ordem[i + 1]!.indice - 1 : Number.MAX_SAFE_INTEGER;
      // O fim do bloco é antes do nome da empresa seguinte.
      let fim = ate;
      if (i + 1 < ordem.length) {
        const posProx = todas.findIndex((l) => l.indice === ordem[i + 1]!.indice);
        for (let j = posProx; j >= Math.max(0, posProx - 4); j--) if (SUFIXO_EMPRESA.test(todas[j]!.texto) || lerRotulos(todas[j]!.texto).some((r) => r.campo === "razao_social")) { fim = todas[j]!.indice - 1; break; }
      }
      blocoRestrito = { de, ate: fim };
    }
  }
  const noBloco = (indice: number) => !blocoRestrito || (indice >= blocoRestrito.de && indice <= blocoRestrito.ate);
  const rotuladosUteis = rotulados.filter((r) => noBloco(r.indice) && (!blocoRestrito || !r.timbre));
  const doCampoUtil = (c: Rotulo, secoes: Secao[] = ["neutra"]) => rotuladosUteis.filter((r) => r.campo === c && secoes.includes(r.secao) && r.valor);

  // CNPJ / identificação fiscal.
  if (escolhido) {
    const c = cnpjs.find((x) => x.documento === escolhido);
    por("cnpj", { valor: escolhido, pagina: c?.pagina ?? 1, fonte: "rotulo" },
      cnpjs.length > 1 && !opcoes.documentoEscolhido ? `O documento cita outros CNPJs (${cnpjs.filter((x) => x.documento !== escolhido).map((x) => x.documento).join(", ")}). Confira se este é o da empresa.` : undefined);
  } else {
    const rotCnpj = doCampoUtil("cnpj")[0];
    if (rotCnpj && digitos(rotCnpj.valor).length >= 8) por("cnpj", { valor: rotCnpj.valor, pagina: rotCnpj.pagina, fonte: "rotulo" }, "CNPJ com dígitos verificadores inválidos. Confira no documento.");
    const estrangeiro = doCampoUtil("doc_estrangeiro")[0];
    if (!campos.cnpj && estrangeiro) por("cnpj", { valor: estrangeiro.valor, pagina: estrangeiro.pagina, fonte: "rotulo" });
  }

  // Razão social: rótulo > nome junto do CNPJ > timbre.
  const razoes = doCampoUtil("razao_social");
  const razaoRot = razoes.find((r) => !r.timbre) ?? razoes[0];
  const candidataEscolhida = candidatas.find((c) => c.documento === escolhido);
  const timbreNome = blocoRestrito ? undefined : todas.find((l) => l.timbre && SUFIXO_EMPRESA.test(l.texto) && lerRotulos(l.texto).length === 0);
  if (razaoRot) {
    const outras = Array.from(new Set(razoes.map((r) => r.valor).filter((v) => chave(v) !== chave(razaoRot.valor))));
    const timbreDiferente = timbreNome && chave(timbreNome.texto) !== chave(razaoRot.valor) && !chave(razaoRot.valor).includes(chave(timbreNome.texto)) ? timbreNome.texto : null;
    const conflito = [...outras, ...(timbreDiferente ? [timbreDiferente] : [])];
    por("razao_social", { valor: razaoRot.valor, pagina: razaoRot.pagina, fonte: "rotulo" }, conflito.length ? `O documento também mostra: ${conflito.join("; ")}.` : undefined);
  } else if (candidataEscolhida?.nome) {
    por("razao_social", { valor: candidataEscolhida.nome, pagina: candidataEscolhida.pagina, fonte: "texto" }, "Nome encontrado junto do CNPJ, sem o rótulo \"Razão social\". Confira.");
  } else if (timbreNome) {
    por("razao_social", { valor: timbreNome.texto, pagina: timbreNome.pagina, fonte: "timbre" }, "Nome encontrado no cabeçalho do documento, sem o rótulo \"Razão social\". Confira.");
  }

  // Campos com rótulo próprio.
  const simples: Array<[CampoImportado, Rotulo]> = [["nome_fantasia", "nome_fantasia"], ["inscricao_estadual", "inscricao_estadual"], ["pais", "pais"], ["contato_nome", "contato_nome"], ["contato_cargo", "contato_cargo"]];
  for (const [campo, rot] of simples) {
    const achados = doCampoUtil(rot);
    if (!achados.length) continue;
    const distintos = Array.from(new Set(achados.map((a) => a.valor)));
    por(campo, { valor: achados[0]!.valor, pagina: achados[0]!.pagina, fonte: "rotulo" }, distintos.length > 1 ? `Valores diferentes no documento: ${distintos.join("; ")}.` : undefined);
  }
  if (campos.contato_nome && /S[ÓO]CIO|DIRETOR|PROPRIET[ÁA]RI/i.test(campos.contato_nome.valor)) {
    campos.contato_nome.revisar = "O contato parece ser sócio ou diretor. Confirme se é o contato comercial.";
  }

  // Endereço: rótulo "Endereço" (e campos separados) > linha de endereço do timbre.
  const endRot = doCampoUtil("endereco").find((r) => !r.timbre) ?? doCampoUtil("endereco")[0];
  const linhaEndTimbre = blocoRestrito ? undefined : todas.find((l) => l.timbre && ehLinhaDeEndereco(l.texto));
  const linhaEndTexto = !endRot ? proprias.find((l) => noBloco(l.indice) && !l.timbre && ehLinhaDeEndereco(l.texto)) : undefined;
  const fonteEnd = endRot ? { texto: endRot.valor, pagina: endRot.pagina } : linhaEndTexto ? { texto: linhaEndTexto.texto, pagina: linhaEndTexto.pagina } : linhaEndTimbre ? { texto: linhaEndTimbre.texto, pagina: linhaEndTimbre.pagina } : null;
  if (fonteEnd) {
    const e = lerEndereco(fonteEnd.texto);
    const comparar = endRot && linhaEndTimbre ? lerEndereco(linhaEndTimbre.texto) : null;
    const divergente = comparar && ((comparar.cep && e.cep && comparar.cep !== e.cep) || (comparar.numero && e.numero && comparar.numero !== e.numero) || (comparar.cidade && e.cidade && chave(comparar.cidade) !== chave(e.cidade)))
      ? `O cabeçalho do documento mostra outro endereço: ${linhaEndTimbre!.texto}.` : undefined;
    const incerto = e.incerto ? "Não foi possível separar com certeza bairro e cidade. Confira." : undefined;
    for (const c of ["logradouro", "numero", "complemento", "bairro", "cidade", "estado", "cep"] as const) {
      const v = e[c];
      if (v) por(c, { valor: v, pagina: fonteEnd.pagina, fonte: endRot ? "rotulo" : "texto" }, (c === "bairro" || c === "cidade") ? incerto ?? divergente : divergente);
    }
  }
  for (const c of ["numero", "complemento", "bairro", "cidade", "cep"] as const) {
    const r = doCampoUtil(c)[0];
    if (!r) continue;
    const valor = c === "cep" ? (lerEndereco(r.valor).cep ?? r.valor) : r.valor;
    const anterior = campos[c];
    // Complementos se somam (ex.: "Sala 12" no endereço e "Bloco B" no campo próprio).
    if (c === "complemento" && anterior && !chave(anterior.valor).includes(chave(valor))) {
      por(c, { valor: `${anterior.valor} - ${valor}`, pagina: r.pagina, fonte: "rotulo" });
      continue;
    }
    por(c, { valor, pagina: r.pagina, fonte: "rotulo" }, anterior && chave(anterior.valor) !== chave(valor) ? `O endereço completo diz "${anterior.valor}".` : undefined);
  }
  const ufRot = doCampoUtil("estado")[0];
  if (ufRot) {
    const uf = ufRot.valor.toUpperCase().match(/\b[A-Z]{2}\b/)?.[0];
    if (uf && UFS.includes(uf)) por("estado", { valor: uf, pagina: ufRot.pagina, fonte: "rotulo" }, campos.estado && campos.estado.valor !== uf ? `O endereço completo diz "${campos.estado.valor}".` : undefined);
  }

  // Telefones, e-mail e site da empresa (rótulos e timbre; nunca de terceiros).
  const telefones: string[] = [];
  let pagTel = 0;
  for (const r of doCampoUtil("telefones")) for (const t of extrairTelefones(r.valor)) if (!telefones.includes(t)) { telefones.push(t); pagTel ||= r.pagina; }
  if (telefones.length) por("telefones", { valor: telefones.join(" / "), pagina: pagTel, fonte: "rotulo" }, telefones.some((t) => !t.startsWith("(")) ? "Há telefone sem DDD no documento." : undefined);

  const emails: Array<{ v: string; pagina: number }> = [];
  const sites: Array<{ v: string; pagina: number }> = [];
  for (const l of proprias.filter((x) => noBloco(x.indice) && (!blocoRestrito || !x.timbre))) {
    for (const m of Array.from(l.texto.matchAll(RE_EMAIL))) { const v = m[0].toLowerCase(); if (!emails.some((e) => e.v === v)) emails.push({ v, pagina: l.pagina }); }
    for (const m of Array.from(l.texto.matchAll(RE_SITE))) { const v = m[0].replace(/[.)]+$/, "").toLowerCase(); if (!sites.some((e) => e.v === v)) sites.push({ v, pagina: l.pagina }); }
  }
  if (emails.length) por("email", { valor: emails[0]!.v, pagina: emails[0]!.pagina, fonte: "texto" }, emails.length > 1 ? `Outros e-mails no documento: ${emails.slice(1).map((e) => e.v).join(", ")}.` : undefined);
  const siteRot = doCampoUtil("site")[0];
  if (siteRot) por("site", { valor: siteRot.valor.toLowerCase(), pagina: siteRot.pagina, fonte: "rotulo" });
  else if (sites.length) por("site", { valor: sites[0]!.v, pagina: sites[0]!.pagina, fonte: "texto" }, sites.length > 1 ? `Outros sites no documento: ${sites.slice(1).map((e) => e.v).join(", ")}.` : undefined);

  // Cobrança e entrega: não preenchem o cadastro; avisa se trazem outro endereço.
  for (const s of ["cobranca", "entrega"] as const) {
    const linhasS = todas.filter((l) => l.secao === s && !l.timbre);
    const texto = linhasS.map((l) => l.texto.replace(/^(ENDERE[ÇC]O\s+(DE|PARA)\s+)?(COBRAN[ÇC]A|ENTREGA)\s*:?\s*/i, "")).join(" ").trim();
    if (texto && !/^(O\s+MESMO|IDEM|MESMO\s+ENDERE[ÇC]O|MESMO)\b/i.test(texto)) {
      avisos.push(`${s === "cobranca" ? "Endereço de cobrança" : "Endereço de entrega"} diferente encontrado e não usado no cadastro: ${texto}`);
    }
  }

  const situacao = campos.razao_social || campos.cnpj ? "ok" : "insuficiente";
  return { situacao, campos, candidatas: cnpjs.length > 1 ? candidatas : [], ignorados, avisos };
}

// ─── Aplicação ao formulário ──────────────────────────────────────────────────

/** Campos de texto cadastral que seguem a regra de MAIÚSCULAS (e-mail, site, telefones e documentos ficam como estão). */
export const CAMPOS_MAIUSCULAS: CampoImportado[] = ["razao_social", "nome_fantasia", "logradouro", "numero", "complemento", "bairro", "cidade", "estado", "pais", "contato_nome", "contato_cargo"];

/** Valor no formato que o formulário grava. */
export function valorParaFormulario(campo: CampoImportado, valor: string): string {
  const v = valor.replace(/\s+/g, " ").trim();
  if (CAMPOS_MAIUSCULAS.includes(campo)) return v.toLocaleUpperCase("pt-BR");
  if (campo === "email" || campo === "site") return v.toLowerCase();
  if (campo === "cnpj") return cnpjValido(v) ? formatarCnpj(v) : v;
  return v;
}

export type EscolhaConflito = "atual" | "pdf";

/**
 * Junta o que já está no formulário com o que veio do PDF. Campo vazio no formulário recebe o valor do PDF;
 * campo já preenchido com outro valor só muda se o usuário escolher "pdf". Nada é apagado.
 */
export function combinarComFormulario(
  atuais: Partial<Record<CampoImportado, string>>,
  importados: Partial<Record<CampoImportado, string>>,
  escolhas: Partial<Record<CampoImportado, EscolhaConflito>> = {},
): { valores: Partial<Record<CampoImportado, string>>; conflitos: CampoImportado[] } {
  const valores: Partial<Record<CampoImportado, string>> = {};
  const conflitos: CampoImportado[] = [];
  for (const campo of ORDEM_CAMPOS) {
    const novo = importados[campo]?.trim();
    if (!novo) continue;
    const pdf = valorParaFormulario(campo, novo);
    const atual = (atuais[campo] ?? "").trim();
    if (!atual || chave(atual) === chave(pdf)) { valores[campo] = pdf; continue; }
    conflitos.push(campo);
    if (escolhas[campo] === "pdf") valores[campo] = pdf;
  }
  return { valores, conflitos };
}

/** Endereço numa linha só (para a coluna antiga "endereco", usada nas listas e na busca). */
export function enderecoEmUmaLinha(e: { logradouro?: string | null; numero?: string | null; complemento?: string | null; bairro?: string | null }): string {
  const rua = [e.logradouro, e.numero].filter((x) => x && x.trim()).join(", ");
  return [rua, e.complemento, e.bairro].filter((x) => x && x.trim()).join(" - ");
}
