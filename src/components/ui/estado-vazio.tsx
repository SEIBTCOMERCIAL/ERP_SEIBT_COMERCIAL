import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

/** Tela sem resultados: convite curto, sem pedir desculpas. `acao` é opcional (botão ou link). */
export function EstadoVazio({ titulo, texto, icone: Icone = Inbox, acao }: { titulo: string; texto?: string; icone?: LucideIcon; acao?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-4 py-10 text-center">
      <Icone className="h-6 w-6 text-muted-foreground" aria-hidden />
      <p className="text-label text-foreground">{titulo}</p>
      {texto && <p className="max-w-md text-small text-muted-foreground">{texto}</p>}
      {acao}
    </div>
  );
}
