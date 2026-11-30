"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Moldura padrão das telas: margens, largura máxima e espaçamento entre blocos. */
export const paginaCls = "mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6";
/** Bloco (cartão) de conteúdo. */
export const blocoCls = "rounded-xl border border-border bg-card";

/** Cabeçalho da tela: um título, uma linha de apoio e as ações principais à direita. */
export function CabecalhoPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{titulo}</h1>
        {descricao && <p className="mt-0.5 text-small text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}

/** Campo de formulário com rótulo acima (o campo vai em children). */
export function CampoForm({ rotulo, obrigatorio, dica, htmlFor, children }: { rotulo: string; obrigatorio?: boolean; dica?: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={htmlFor} className="text-caption font-medium text-muted-foreground">
        {rotulo}{obrigatorio && <span className="text-danger" aria-hidden> *</span>}
      </label>
      {children}
      {dica && <p className="text-caption text-muted-foreground">{dica}</p>}
    </div>
  );
}

/** Mensagem curta que some sozinha (ex.: "Salvo."). */
export function useAvisoRapido(duracao = 3000) {
  const [texto, setTexto] = useState<{ msg: string; erro: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const mostrar = useCallback((msg: string, erro = false) => {
    clearTimeout(timer.current);
    setTexto({ msg, erro });
    timer.current = setTimeout(() => setTexto(null), duracao);
  }, [duracao]);
  const elemento = texto ? (
    <div role="status" className={`fixed bottom-4 left-4 right-4 z-[70] rounded-lg px-4 py-3 text-label shadow-lg sm:left-auto sm:right-6 sm:max-w-sm ${texto.erro ? "bg-danger text-white" : "bg-seibt-navy text-white"}`}>
      {texto.msg}
    </div>
  ) : null;
  return { mostrar, elemento };
}
