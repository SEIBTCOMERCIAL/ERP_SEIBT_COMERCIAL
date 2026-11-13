import { Loader2 } from "lucide-react";

/** Tela de carregamento padrão: aparece ao trocar de página, enquanto os dados chegam. */
export default function Carregando() {
  return (
    <div className="flex flex-1 items-center justify-center p-10" role="status" aria-live="polite">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" aria-hidden />
      <span className="text-small text-muted-foreground">Carregando…</span>
    </div>
  );
}
