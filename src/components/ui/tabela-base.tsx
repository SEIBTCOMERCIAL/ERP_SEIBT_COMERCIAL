/** Tabela padrão: cabeçalho fixo, linhas com divisória sutil, rolagem horizontal contida na própria tabela. */
export function TabelaBase({ children, rotulo, altura = true, largura = 720 }: { children: React.ReactNode; rotulo: string; altura?: boolean; largura?: number }) {
  return (
    <div className={`overflow-auto rounded-xl border border-border bg-card ${altura ? "max-h-[70vh]" : ""}`}>
      <table className="w-full text-body" style={{ minWidth: largura }} aria-label={rotulo}>{children}</table>
    </div>
  );
}

export const cabecalhoTabela = "bg-muted px-3 py-2.5 text-left text-caption font-medium text-muted-foreground";
export const celulaTabela = "px-3 py-3";
export const linhaTabela = "border-t border-border/70 hover:bg-muted/40";
