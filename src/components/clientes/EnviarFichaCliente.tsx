"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";
import { descartarEnvioDocumentoCliente, iniciarEnvioDocumentoCliente, registrarDocumentoCliente } from "@/app/actions/clientes-documentos";
import { LIMITE_PDF_BYTES } from "@/lib/clientes/ler-pdf";
import { createClient } from "@/lib/supabase/client";
import { botaoSecundario } from "@/components/ui/estilos";

/** Guarda (ou reenvia) a ficha cadastral em PDF na ficha do cliente. */
export function EnviarFichaCliente({ clienteId }: { clienteId: string }) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(arquivo: File) {
    setErro(null);
    if (!/\.pdf$/i.test(arquivo.name)) return setErro("Escolha um arquivo PDF.");
    if (arquivo.size > LIMITE_PDF_BYTES) return setErro("O arquivo passa de 15 MB.");
    setEnviando(true);
    try {
      const auth = await iniciarEnvioDocumentoCliente(clienteId, arquivo.name, arquivo.size);
      if (auth.error || !auth.path || !auth.token) return setErro(auth.error ?? "Não foi possível preparar o envio.");
      const { error } = await createClient().storage.from("cliente-documentos").uploadToSignedUrl(auth.path, auth.token, arquivo, { contentType: "application/pdf" });
      if (error) { await descartarEnvioDocumentoCliente(clienteId, auth.path); return setErro("O envio falhou. Verifique a conexão e tente de novo."); }
      const reg = await registrarDocumentoCliente({ clienteId, path: auth.path, nome: arquivo.name, tamanho: arquivo.size });
      if (reg.error) return setErro(reg.error);
      router.refresh();
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <label className={`${botaoSecundario} h-8 cursor-pointer px-3 text-small ${enviando ? "pointer-events-none opacity-60" : ""}`}>
        {enviando ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileUp className="h-3.5 w-3.5" aria-hidden />}
        {enviando ? "Enviando…" : "Enviar ficha (PDF)"}
        <input ref={entrada} type="file" accept="application/pdf,.pdf" className="sr-only" disabled={enviando} onChange={(e) => { const f = e.target.files?.[0]; if (f) void enviar(f); }} />
      </label>
      {erro && <p role="alert" className="max-w-xs text-right text-caption text-danger-text dark:text-red-300">{erro}</p>}
    </div>
  );
}
