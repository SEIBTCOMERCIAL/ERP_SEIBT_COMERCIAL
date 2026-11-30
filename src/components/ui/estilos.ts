// Base visual do ERP: paleta curta e escala de letras. Use SEMPRE estas classes em telas novas ou revisadas.
//
// PALETA (tokens do tema; funcionam nos temas claro e escuro)
//   Azul SEIBT ........ bg-seibt-navy (ação principal) · text-seibt-blue (links)
//   Cinzas ............ bg-background · bg-card · bg-muted · text-muted-foreground · border-border
//   Verde ............. text-success / bg-success-bg   (situação positiva)
//   Âmbar ............. text-warning / bg-warning-bg   (atenção)
//   Vermelho .......... text-danger  / bg-danger-bg    (erro, exclusão)
//
// ESCALA DE LETRAS (somente estas)
//   text-title   18px  títulos de seção e de painéis
//   text-label   14px  rótulos, botões, cabeçalhos de campo
//   text-body    14px  texto corrido e células de tabela
//   text-small   13px  apoio, descrições curtas
//   text-caption 12px  metadados, cabeçalhos de tabela, legendas
//   (título da página: text-2xl font-semibold — um só por tela)

export const campoCls = "h-10 w-full rounded-lg border border-border bg-background px-3 text-body text-foreground outline-none focus:border-seibt-blue disabled:opacity-60";
/** Campo com erro de validação (borda vermelha). */
export const campoErroCls = campoCls.replace("border-border", "border-danger").replace("focus:border-seibt-blue", "focus:border-danger");
export const areaCls = "w-full rounded-lg border border-border bg-background px-3 py-2 text-body text-foreground outline-none focus:border-seibt-blue disabled:opacity-60";
export const botaoPrimario = "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-seibt-navy px-4 text-label text-white hover:bg-seibt-navy-dark disabled:opacity-50";
export const botaoSecundario = "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-4 text-label text-foreground hover:bg-muted disabled:opacity-50";
export const botaoPerigo = "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-danger px-4 text-label text-white hover:opacity-90 disabled:opacity-50";
export const botaoLeve = "inline-flex h-8 items-center justify-center gap-1 rounded-lg px-2 text-caption text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40";
export const linkCls = "text-seibt-blue hover:underline";
export const areaErroCls = areaCls.replace("border-border", "border-danger").replace("focus:border-seibt-blue", "focus:border-danger");
