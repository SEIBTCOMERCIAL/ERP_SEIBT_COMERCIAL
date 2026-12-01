// O pdfjs-dist 3 publica os tipos só no pacote principal; o caminho da versão de navegador é declarado aqui.
declare module "pdfjs-dist/build/pdf" {
  export * from "pdfjs-dist";
}
