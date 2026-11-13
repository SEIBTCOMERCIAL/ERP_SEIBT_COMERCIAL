export type TomMarcador = "positivo" | "atencao" | "neutro" | "negativo";

const PONTO: Record<TomMarcador, string> = { positivo: "bg-green-600", atencao: "bg-amber-500", neutro: "bg-slate-400", negativo: "bg-red-500" };

/** Situação discreta: ponto colorido e texto curto. Reserve alertas fortes para o que exige ação. */
export function Marcador({ tom, children, titulo }: { tom: TomMarcador; children: React.ReactNode; titulo?: string }) {
  return (
    <span title={titulo} className="inline-flex items-center gap-1.5 whitespace-nowrap text-caption text-muted-foreground">
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${PONTO[tom]}`} />{children}
    </span>
  );
}
