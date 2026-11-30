"use client";

import { cartaoCls, campoCls, rotuloCls, TituloPasso } from "../assistente/ui";
import { CHECKLIST_CAMPOS, CHECKLIST_SELECOES } from "./regras";

/** Passo 2: checklist técnico da aplicação (todos os campos obrigatórios). */
export function PassoChecklist({ checklist, aoMudar }: { checklist: Record<string, string>; aoMudar: (campo: string, valor: string) => void }) {
  const obrig = <span className="text-danger"> *</span>;
  return (
    <div>
      <TituloPasso titulo="Checklist técnico da aplicação" texto="Todos os campos são obrigatórios para gerar a proposta." />
      <div className={`${cartaoCls} grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`}>
        {CHECKLIST_CAMPOS.map((f) => (
          <label key={f.name} className={rotuloCls}>
            <span>{f.label}{obrig}</span>
            <input value={checklist[f.name] ?? ""} onChange={(e) => aoMudar(f.name, e.target.value)} placeholder={f.label} className={campoCls} />
          </label>
        ))}
        {CHECKLIST_SELECOES.map((f) => (
          <label key={f.name} className={rotuloCls}>
            <span>{f.label}{obrig}</span>
            <select value={checklist[f.name] ?? ""} onChange={(e) => aoMudar(f.name, e.target.value)} className={campoCls}>
              {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
        ))}
        <label className={rotuloCls}>
          <span>Produção horária{obrig}</span>
          <span className="flex overflow-hidden rounded-lg border border-border focus-within:border-seibt-blue">
            <input type="number" value={checklist.producao_horaria_kgh ?? ""} onChange={(e) => aoMudar("producao_horaria_kgh", e.target.value)} placeholder="Ex.: 500"
              className="h-10 min-w-0 flex-1 bg-background px-3 text-body text-foreground outline-none" />
            <span className="flex items-center border-l border-border bg-muted px-3 text-caption text-muted-foreground">kg/h</span>
          </span>
        </label>
      </div>
    </div>
  );
}
