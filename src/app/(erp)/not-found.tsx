import Link from "next/link";
import { SearchX } from "lucide-react";
import { botaoPrimario } from "@/components/ui/estilos";

export default function NaoEncontrado() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-10 text-center">
        <SearchX className="h-6 w-6 text-muted-foreground" aria-hidden />
        <h1 className="text-title text-foreground">Página não encontrada</h1>
        <p className="text-small text-muted-foreground">O endereço pode estar errado ou o cadastro foi removido.</p>
        <Link href="/dashboard" className={`${botaoPrimario} mt-2`}>Ir para o início</Link>
      </div>
    </div>
  );
}
