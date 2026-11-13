import { AlertTriangle, CheckCircle2 } from "lucide-react";

const cores = {
  erro: "border-red-200 bg-danger-bg text-danger-text dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  info: "border-border bg-muted text-foreground",
  sucesso: "border-green-200 bg-success-bg text-success-text dark:border-green-900 dark:bg-green-950 dark:text-green-200",
  alerta: "border-amber-200 bg-warning-bg text-warning-text dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
} as const;

/** Aviso em linha: erro, informação, sucesso ou alerta. */
export function Aviso({ tipo = "erro", children }: { tipo?: keyof typeof cores; children: React.ReactNode }) {
  const Icone = tipo === "sucesso" ? CheckCircle2 : AlertTriangle;
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={`flex gap-2 rounded-lg border px-3 py-2 text-body ${cores[tipo]}`}>
      <Icone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><div className="min-w-0">{children}</div>
    </div>
  );
}
