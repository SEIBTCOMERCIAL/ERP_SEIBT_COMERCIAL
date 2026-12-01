"use client";

// Carrega o leitor de PDF só quando o usuário escolhe um arquivo (não pesa na abertura da tela).
// O processamento pesado roda num "worker" servido pelo próprio sistema (public/pdfjs, mesma versão do pdfjs-dist).
import type { LeitorPdf } from "@/lib/clientes/ler-pdf";

let carregando: Promise<LeitorPdf> | null = null;

export function carregarLeitorPdf(): Promise<LeitorPdf> {
  carregando ??= import("pdfjs-dist/build/pdf")
    .then((m) => {
      const pdfjs = ((m as { default?: unknown }).default ?? m) as LeitorPdf & { GlobalWorkerOptions: { workerSrc: string } };
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.js";
      return pdfjs;
    })
    .catch((e) => { carregando = null; throw e; });
  return carregando;
}
