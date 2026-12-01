"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { excluirCliente } from "@/app/actions/clientes";
import { Janela } from "@/components/ui/janela";
import { Aviso } from "@/components/ui/aviso";
import { botaoPerigo, botaoSecundario } from "@/components/ui/estilos";

/** Exclusão de cliente: só aparece para o administrador (a regra também é conferida no servidor). */
export function ExcluirClienteBtn({ clienteId, nome, propostas }: { clienteId: string; nome: string; propostas: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  function excluir() {
    setErro(null);
    startTransition(async () => {
      const r = await excluirCliente(clienteId);
      if (r.error) { setErro(r.error); return; }
      router.push("/clientes");
      router.refresh();
    });
  }

  const fechar = () => { if (!pendente) { setAberto(false); setErro(null); } };

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-card px-3 text-[12px] font-medium text-danger-text hover:bg-danger-bg dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950">
        <Trash2 className="h-3.5 w-3.5" aria-hidden />Excluir
      </button>
      {aberto && (
        <Janela titulo="Excluir cliente" aoFechar={fechar} largura="max-w-md" bloqueado={pendente}>
          <div className="flex flex-col gap-4 p-5">
            {propostas > 0 ? (
              <Aviso tipo="alerta">
                <strong className="font-medium">{nome}</strong> tem {propostas} {propostas === 1 ? "proposta" : "propostas"}. Cliente com propostas não pode ser excluído: exclua ou transfira as propostas antes.
              </Aviso>
            ) : (
              <p className="text-body text-foreground">
                Excluir <strong className="font-medium">{nome}</strong>? O cliente some das listas, buscas e da escolha de cliente nas propostas. Os dados ficam guardados no banco.
              </p>
            )}
            {erro && <Aviso>{erro}</Aviso>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={fechar} disabled={pendente} className={botaoSecundario}>{propostas > 0 ? "Fechar" : "Cancelar"}</button>
              {propostas === 0 && (
                <button type="button" onClick={excluir} disabled={pendente} className={botaoPerigo}>
                  {pendente && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Excluir cliente
                </button>
              )}
            </div>
          </div>
        </Janela>
      )}
    </>
  );
}
