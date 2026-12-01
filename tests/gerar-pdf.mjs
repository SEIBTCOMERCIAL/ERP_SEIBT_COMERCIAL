// Gera PDFs simples de texto para os testes (fonte Helvetica, acentos do português). Sem dependências.
// paginas: array de páginas; cada página é uma lista de { x, y, texto, tamanho? } (y a partir de baixo, folha A4).

const WIN = { "á": 0xe1, "à": 0xe0, "â": 0xe2, "ã": 0xe3, "é": 0xe9, "ê": 0xea, "í": 0xed, "ó": 0xf3, "ô": 0xf4, "õ": 0xf5, "ú": 0xfa, "ç": 0xe7,
  "Á": 0xc1, "À": 0xc0, "Â": 0xc2, "Ã": 0xc3, "É": 0xc9, "Ê": 0xca, "Í": 0xcd, "Ó": 0xd3, "Ô": 0xd4, "Õ": 0xd5, "Ú": 0xda, "Ç": 0xc7, "º": 0xba, "ª": 0xaa, "–": 0x96 };

function textoPdf(s) {
  let out = "";
  for (const ch of s) {
    const c = WIN[ch] ?? ch.charCodeAt(0);
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (c < 32 || c > 126) out += "\\" + c.toString(8).padStart(3, "0");
    else out += ch;
  }
  return out;
}

export function gerarPdf(paginas) {
  const objetos = [];
  const add = (s) => { objetos.push(s); return objetos.length; };
  const catalogo = add(null);
  const raizPaginas = add(null);
  const fonte = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const filhos = [];
  for (const pagina of paginas) {
    const conteudo = pagina.map((t) => `BT /F1 ${t.tamanho ?? 10} Tf ${t.x} ${t.y} Td (${textoPdf(t.texto)}) Tj ET`).join("\n");
    const stream = add(`<< /Length ${Buffer.byteLength(conteudo, "latin1")} >>\nstream\n${conteudo}\nendstream`);
    filhos.push(add(`<< /Type /Page /Parent ${raizPaginas} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fonte} 0 R >> >> /Contents ${stream} 0 R >>`));
  }
  objetos[catalogo - 1] = `<< /Type /Catalog /Pages ${raizPaginas} 0 R >>`;
  objetos[raizPaginas - 1] = `<< /Type /Pages /Kids [${filhos.map((f) => `${f} 0 R`).join(" ")}] /Count ${filhos.length} >>`;
  let corpo = "%PDF-1.4\n";
  const posicoes = [];
  objetos.forEach((o, i) => { posicoes.push(Buffer.byteLength(corpo, "latin1")); corpo += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(corpo, "latin1");
  corpo += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posicoes.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  corpo += `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(corpo, "latin1"));
}

/** Página com linhas de cima para baixo (uma lista de textos ou de [textoEsquerda, textoDireita] em duas colunas). */
export function pagina(linhas, { inicio = 800, passo = 18 } = {}) {
  const out = [];
  linhas.forEach((l, i) => {
    const y = inicio - i * passo;
    if (Array.isArray(l)) { if (l[0]) out.push({ x: 50, y, texto: l[0] }); if (l[1]) out.push({ x: 320, y, texto: l[1] }); }
    else if (l) out.push({ x: 50, y, texto: l });
  });
  return out;
}
