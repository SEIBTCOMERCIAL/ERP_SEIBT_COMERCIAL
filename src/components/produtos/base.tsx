"use client";

import { useEffect } from "react";
import { SITUACAO_PRODUTO_ROTULO, type SituacaoProduto } from "@/lib/produtos/regras";
import { Marcador, type TomMarcador } from "@/components/ui/marcador";

export { Aviso } from "@/components/ui/aviso";
export { Janela as Modal } from "@/components/ui/janela";
export { areaCls, botaoLeve, botaoPrimario, botaoSecundario, campoCls } from "@/components/ui/estilos";

/** Aviso de saída: enquanto há alterações não salvas, o navegador pergunta antes de fechar ou recarregar a página. */
export function useAvisoSaida(alteracoesPendentes: boolean) {
  useEffect(() => {
    if (!alteracoesPendentes) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [alteracoesPendentes]);
}

export function Campo({ rotulo, dica, children, obrigatorio }: { rotulo: string; dica?: string; children: React.ReactNode; obrigatorio?: boolean }) {
  return (
    <label className="flex flex-col gap-1 text-caption font-medium text-muted-foreground">
      <span>{rotulo}{obrigatorio && <span className="text-danger"> *</span>}</span>
      {children}
      {dica && <span className="text-caption font-normal text-muted-foreground">{dica}</span>}
    </label>
  );
}

const TOM_SITUACAO: Record<SituacaoProduto, TomMarcador> = { ativo: "positivo", descontinuado: "atencao", inativo: "neutro", excluido: "negativo" };

export function SituacaoPill({ situacao }: { situacao: SituacaoProduto }) {
  return <Marcador tom={TOM_SITUACAO[situacao]}>{SITUACAO_PRODUTO_ROTULO[situacao]}</Marcador>;
}
