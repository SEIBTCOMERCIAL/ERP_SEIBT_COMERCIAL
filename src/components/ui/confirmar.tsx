"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Janela } from "./janela";
import { botaoPerigo, botaoPrimario, botaoSecundario } from "./estilos";

interface Opcoes {
  /** Texto da pergunta. */
  texto: string;
  titulo?: string;
  /** Rótulo do botão de confirmação (padrão: "Confirmar"). */
  confirmar?: string;
  /** Ação destrutiva (excluir, remover): botão vermelho. */
  perigo?: boolean;
}

type Confirmar = (opcoes: Opcoes | string) => Promise<boolean>;

const Contexto = createContext<Confirmar | null>(null);

/** Confirmação no visual do sistema (no lugar da caixinha do navegador): `if (!(await confirmar("..."))) return;` */
export function useConfirmar(): Confirmar {
  const c = useContext(Contexto);
  if (!c) throw new Error("useConfirmar precisa estar dentro de ConfirmarProvider");
  return c;
}

export function ConfirmarProvider({ children }: { children: React.ReactNode }) {
  const [aberta, setAberta] = useState<Opcoes | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirmar = useCallback<Confirmar>((o) => new Promise<boolean>((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setAberta(typeof o === "string" ? { texto: o } : o);
  }), []);

  const fechar = (valor: boolean) => { resolver.current?.(valor); resolver.current = null; setAberta(null); };

  return (
    <Contexto.Provider value={confirmar}>
      {children}
      {aberta && (
        <Janela titulo={aberta.titulo ?? (aberta.perigo ? "Confirmar exclusão" : "Confirmar")} aoFechar={() => fechar(false)} largura="max-w-md">
          <div className="flex flex-col gap-5 p-5">
            <p className="flex gap-3 text-body text-foreground">
              {aberta.perigo && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />}
              <span>{aberta.texto}</span>
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className={botaoSecundario} onClick={() => fechar(false)}>Cancelar</button>
              <button type="button" className={aberta.perigo ? botaoPerigo : botaoPrimario} onClick={() => fechar(true)} data-confirmar>{aberta.confirmar ?? "Confirmar"}</button>
            </div>
          </div>
        </Janela>
      )}
    </Contexto.Provider>
  );
}
