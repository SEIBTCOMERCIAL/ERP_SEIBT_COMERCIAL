"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, AlertTriangle, CheckCircle2, FileText, RotateCcw } from "lucide-react";
import { Janela } from "@/components/ui/janela";
import { Aviso } from "@/components/ui/aviso";
import { botaoPrimario, botaoSecundario, campoCls } from "@/components/ui/estilos";
import { extrairLinhasPdf, LIMITE_PDF_BYTES, MENSAGENS_ERRO, type ErroLeitura } from "@/lib/clientes/ler-pdf";
import {
  ORDEM_CAMPOS, ROTULOS_CAMPOS, analisarFicha, combinarComFormulario, valorParaFormulario,
  type CampoImportado, type EscolhaConflito, type ResultadoImportacao,
} from "@/lib/clientes/importar-pdf";
import type { LinhaPdf } from "@/lib/clientes/pdf-texto";
import { carregarLeitorPdf } from "./leitor-pdf-navegador";

type Valores = Partial<Record<CampoImportado, string>>;

type Etapa =
  | { tipo: "escolher" }
  | { tipo: "lendo"; nome: string }
  | { tipo: "erro"; mensagem: string; podeTentar: boolean }
  | { tipo: "sem_texto"; nome: string }
  | { tipo: "resultado"; nome: string; linhas: LinhaPdf[]; resultado: ResultadoImportacao; paginas: number; paginasLidas: number };

export interface Importacao { valores: Valores; arquivo: File; guardarPdf: boolean }

/**
 * "Importar dados do PDF": lê a ficha no próprio aparelho, mostra a prévia para conferir e só então preenche o formulário.
 * Nada é gravado aqui; o cliente só é cadastrado ao clicar em "Salvar cliente".
 */
export function ImportarPdfCliente({ lerAtuais, aoAplicar, aoFechar }: {
  lerAtuais: () => Valores;
  aoAplicar: (i: Importacao) => void;
  aoFechar: () => void;
}) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "escolher" });
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [editados, setEditados] = useState<Valores>({});
  const [escolhas, setEscolhas] = useState<Partial<Record<CampoImportado, EscolhaConflito>>>({});
  const [guardar, setGuardar] = useState(true);
  const [atuais, setAtuais] = useState<Valores>({});
  const entrada = useRef<HTMLInputElement>(null);

  const prepararRevisao = (r: ResultadoImportacao) => {
    const iniciais: Valores = {};
    for (const c of ORDEM_CAMPOS) if (r.campos[c]) iniciais[c] = valorParaFormulario(c, r.campos[c]!.valor);
    setEditados(iniciais);
    setEscolhas({});
    setAtuais(lerAtuais());
  };

  async function ler(f: File) {
    setArquivo(f);
    if (f.size > LIMITE_PDF_BYTES) return setEtapa({ tipo: "erro", mensagem: MENSAGENS_ERRO.grande, podeTentar: false });
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") return setEtapa({ tipo: "erro", mensagem: MENSAGENS_ERRO.nao_pdf, podeTentar: false });
    setEtapa({ tipo: "lendo", nome: f.name });
    try {
      const leitor = await carregarLeitorPdf();
      const r = await extrairLinhasPdf(new Uint8Array(await f.arrayBuffer()), leitor);
      if (!r.ok) return setEtapa({ tipo: "erro", mensagem: MENSAGENS_ERRO[r.erro as ErroLeitura], podeTentar: r.erro === "falha" });
      const resultado = analisarFicha(r.linhas);
      if (resultado.situacao === "sem_texto") return setEtapa({ tipo: "sem_texto", nome: f.name });
      prepararRevisao(resultado);
      setEtapa({ tipo: "resultado", nome: f.name, linhas: r.linhas, resultado, paginas: r.paginas, paginasLidas: r.paginasLidas });
    } catch {
      setEtapa({ tipo: "erro", mensagem: MENSAGENS_ERRO.falha, podeTentar: true });
    }
  }

  const escolherEmpresa = (documento: string) => {
    if (etapa.tipo !== "resultado") return;
    const resultado = analisarFicha(etapa.linhas, { documentoEscolhido: documento });
    prepararRevisao(resultado);
    setEtapa({ ...etapa, resultado });
  };

  const aplicar = () => {
    if (etapa.tipo !== "resultado" || !arquivo) return;
    const { valores } = combinarComFormulario(atuais, editados, escolhas);
    aoAplicar({ valores, arquivo, guardarPdf: guardar });
  };

  const recomecar = () => { setEtapa({ tipo: "escolher" }); setArquivo(null); if (entrada.current) entrada.current.value = ""; };

  return (
    <Janela titulo="Importar dados do PDF" aoFechar={aoFechar} largura="max-w-2xl" bloqueado={etapa.tipo === "lendo"}>
      <div className="flex flex-col gap-4 p-5">
        {etapa.tipo === "escolher" && (
          <>
            <p className="text-small text-muted-foreground">Escolha a ficha cadastral da empresa em PDF. O documento é lido aqui no seu aparelho; você confere os dados antes de preencher o formulário, e nada é salvo até você clicar em &quot;Salvar cliente&quot;.</p>
            <label
              onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => { e.preventDefault(); setArrastando(false); const f = e.dataTransfer.files?.[0]; if (f) void ler(f); }}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors focus-within:border-seibt-blue ${arrastando ? "border-seibt-blue bg-seibt-blue/5" : "border-border hover:bg-muted/40"}`}
            >
              <FileUp className="h-7 w-7 text-muted-foreground" aria-hidden />
              <span className="text-label text-foreground">Selecionar PDF</span>
              <span className="text-small text-muted-foreground">ou arraste o arquivo para cá · até 15 MB</span>
              <input ref={entrada} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); }} />
            </label>
          </>
        )}

        {etapa.tipo === "lendo" && (
          <div className="flex flex-col items-center gap-3 py-10 text-center" role="status" aria-live="polite">
            <Loader2 className="h-7 w-7 animate-spin text-seibt-blue" aria-hidden />
            <p className="text-label text-foreground">Lendo o PDF…</p>
            <p className="max-w-sm truncate text-small text-muted-foreground">{etapa.nome}</p>
          </div>
        )}

        {etapa.tipo === "erro" && (
          <>
            <Aviso>{etapa.mensagem}</Aviso>
            <p className="text-small text-muted-foreground">O que você já digitou no formulário continua lá.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={recomecar} className={botaoSecundario}>Escolher outro arquivo</button>
              {etapa.podeTentar && arquivo && <button type="button" onClick={() => void ler(arquivo)} className={botaoPrimario}><RotateCcw className="h-4 w-4" aria-hidden />Tentar novamente</button>}
            </div>
          </>
        )}

        {etapa.tipo === "sem_texto" && (
          <>
            <Aviso tipo="alerta">
              <strong className="font-medium">Este PDF é uma imagem (documento escaneado ou foto).</strong> Ele não tem texto que o sistema consiga ler, então os dados precisam ser preenchidos manualmente.
            </Aviso>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={recomecar} className={botaoSecundario}>Escolher outro arquivo</button>
              <button type="button" onClick={aoFechar} className={botaoPrimario}>Preencher manualmente</button>
            </div>
          </>
        )}

        {etapa.tipo === "resultado" && etapa.resultado.situacao === "escolher_empresa" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-label text-foreground">O documento tem mais de uma empresa. Qual será cadastrada?</legend>
            {etapa.resultado.candidatas.map((c) => (
              <button key={c.documento} type="button" onClick={() => escolherEmpresa(c.documento)} className="flex flex-col items-start rounded-lg border border-border px-4 py-3 text-left hover:border-seibt-blue hover:bg-muted/40">
                <span className="text-body font-medium text-foreground">{c.nome ?? "Empresa sem nome identificado"}</span>
                <span className="font-mono text-small text-muted-foreground">{c.documento} · pág. {c.pagina}</span>
              </button>
            ))}
          </fieldset>
        )}

        {etapa.tipo === "resultado" && etapa.resultado.situacao !== "escolher_empresa" && (
          <Revisao
            etapa={etapa} editados={editados} setEditados={setEditados} atuais={atuais} escolhas={escolhas} setEscolhas={setEscolhas}
            guardar={guardar} setGuardar={setGuardar} aoDescartar={aoFechar} aoAplicar={aplicar} aoTrocar={recomecar}
          />
        )}
      </div>
    </Janela>
  );
}

function Revisao({ etapa, editados, setEditados, atuais, escolhas, setEscolhas, guardar, setGuardar, aoDescartar, aoAplicar, aoTrocar }: {
  etapa: Extract<Etapa, { tipo: "resultado" }>;
  editados: Valores; setEditados: (f: (v: Valores) => Valores) => void;
  atuais: Valores;
  escolhas: Partial<Record<CampoImportado, EscolhaConflito>>; setEscolhas: (f: (v: Partial<Record<CampoImportado, EscolhaConflito>>) => Partial<Record<CampoImportado, EscolhaConflito>>) => void;
  guardar: boolean; setGuardar: (v: boolean) => void;
  aoDescartar: () => void; aoAplicar: () => void; aoTrocar: () => void;
}) {
  const { resultado } = etapa;
  const encontrados = ORDEM_CAMPOS.filter((c) => resultado.campos[c]);
  const faltando = ORDEM_CAMPOS.filter((c) => !resultado.campos[c] && c !== "pais");
  const { conflitos } = combinarComFormulario(atuais, editados, escolhas);
  const paraRevisar = encontrados.filter((c) => resultado.campos[c]?.revisar).length;

  return (
    <>
      <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-medium text-foreground">{etapa.nome}</p>
          <p className="text-caption text-muted-foreground">
            {etapa.paginas} {etapa.paginas === 1 ? "página" : "páginas"}{etapa.paginasLidas < etapa.paginas ? ` (lidas as ${etapa.paginasLidas} primeiras)` : ""} · {encontrados.length} {encontrados.length === 1 ? "campo encontrado" : "campos encontrados"}
          </p>
        </div>
        <button type="button" onClick={aoTrocar} className="shrink-0 text-small text-seibt-blue hover:underline">Trocar arquivo</button>
      </div>

      {resultado.situacao === "insuficiente" ? (
        <Aviso tipo="alerta">O documento não traz razão social nem CNPJ identificáveis. {encontrados.length ? "Confira o pouco que foi encontrado abaixo ou preencha manualmente." : "Preencha o formulário manualmente."}</Aviso>
      ) : paraRevisar > 0 ? (
        <Aviso tipo="alerta">{paraRevisar === 1 ? "1 campo precisa" : `${paraRevisar} campos precisam`} de revisão (marcados abaixo).</Aviso>
      ) : (
        <Aviso tipo="sucesso">Leitura concluída. Confira os dados antes de aplicar.</Aviso>
      )}

      {encontrados.length > 0 && (
        <ul className="flex flex-col divide-y divide-border/70 rounded-lg border border-border">
          {encontrados.map((c) => {
            const achado = resultado.campos[c]!;
            const conflito = conflitos.includes(c);
            const id = `imp-${c}`;
            return (
              <li key={c} className={`flex flex-col gap-1.5 px-3 py-3 ${achado.revisar || conflito ? "bg-warning-bg/40 dark:bg-amber-950/30" : ""}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={id} className="text-caption font-medium text-muted-foreground">{ROTULOS_CAMPOS[c]}</label>
                  <span className="text-caption text-muted-foreground">pág. {achado.pagina}</span>
                </div>
                <input id={id} value={editados[c] ?? ""} onChange={(e) => { const v = e.target.value; setEditados((x) => ({ ...x, [c]: v })); }} className={campoCls} />
                {achado.revisar && (
                  <p className="flex items-start gap-1.5 text-caption text-warning-text dark:text-amber-300"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{achado.revisar}</p>
                )}
                {conflito && (
                  <fieldset className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-4">
                    <legend className="mb-1 text-caption text-foreground">O formulário já tem outro valor neste campo. Qual manter?</legend>
                    <label className="flex cursor-pointer items-center gap-2 text-small text-foreground">
                      <input type="radio" name={`conf-${c}`} checked={(escolhas[c] ?? "atual") === "atual"} onChange={() => setEscolhas((x) => ({ ...x, [c]: "atual" }))} className="h-4 w-4 accent-seibt-navy" />
                      Manter o digitado: <span className="font-medium">{atuais[c]}</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-small text-foreground">
                      <input type="radio" name={`conf-${c}`} checked={escolhas[c] === "pdf"} onChange={() => setEscolhas((x) => ({ ...x, [c]: "pdf" }))} className="h-4 w-4 accent-seibt-navy" />
                      Usar o do PDF
                    </label>
                  </fieldset>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {faltando.length > 0 && encontrados.length > 0 && (
        <p className="text-small text-muted-foreground">Não encontrados no documento (ficam como estão no formulário): {faltando.map((c) => ROTULOS_CAMPOS[c].toLowerCase()).join(", ")}.</p>
      )}

      {(resultado.ignorados.length > 0 || resultado.avisos.length > 0) && (
        <details className="rounded-lg border border-border px-3 py-2">
          <summary className="cursor-pointer text-small text-foreground">O que foi lido e não usado ({resultado.ignorados.length + resultado.avisos.length})</summary>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-small text-muted-foreground">
            {resultado.ignorados.map((t) => <li key={t}>{t}: dados de terceiros, não entram no cadastro.</li>)}
            {resultado.avisos.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </details>
      )}

      <label className="flex cursor-pointer items-start gap-2 text-body text-foreground">
        <input type="checkbox" checked={guardar} onChange={(e) => setGuardar(e.target.checked)} className="mt-0.5 h-4 w-4 accent-seibt-navy" />
        <span>Guardar PDF na ficha do cliente <span className="block text-caption text-muted-foreground">O arquivo só é guardado quando o cadastro for salvo.</span></span>
      </label>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={aoDescartar} className={botaoSecundario}>Descartar importação</button>
        <button type="button" onClick={aoAplicar} disabled={encontrados.length === 0} className={botaoPrimario}><CheckCircle2 className="h-4 w-4" aria-hidden />Aplicar ao formulário</button>
      </div>
    </>
  );
}
