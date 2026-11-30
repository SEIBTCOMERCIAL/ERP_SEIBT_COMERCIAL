"use client";

import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { salvarChecklist, type ChecklistFormState } from "@/app/actions/checklist";
import { ROTULOS_MOAGEM, moagemRotulo } from "@/lib/propostas/checklist";
import type { ChecklistTecnico } from "@/types/database";
import { Aviso } from "@/components/ui/aviso";
import { botaoPrimario } from "@/components/ui/estilos";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? "Salvando…" : "Salvar checklist"}</button>;
}

const campoBase = "h-10 w-full rounded-lg border bg-background px-3 text-body text-foreground outline-none focus:border-seibt-blue";

const FIELD = (label: string, name: string, type: "text" | "number" | "select", options?: string[], error?: string, defaultValue?: string | number) => (
  <label key={name} className="flex flex-col gap-1 text-caption font-medium text-muted-foreground">
    <span>{label}<span className="text-danger"> *</span></span>
    {type === "select" ? (
      <select name={name} defaultValue={defaultValue as string} className={`${campoBase} ${error ? "border-danger" : "border-border"}`}>
        {options?.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    ) : (
      <input type={type} name={name} defaultValue={defaultValue} placeholder={label} className={`${campoBase} ${error ? "border-danger" : "border-border"}`} />
    )}
    {error && <span className="font-normal text-danger-text dark:text-red-300">{error}</span>}
  </label>
);

interface Props {
  propostaId: string;
  checklist?: ChecklistTecnico | null;
}

export function ChecklistTecnicoForm({ propostaId, checklist }: Props) {
  const [state, action] = useFormState<ChecklistFormState, FormData>(salvarChecklist, {});

  if (state.success || checklist?.completo) {
    const resumo: [string, string][] = checklist ? [
      ["Segmento", checklist.segmento_aplicacao ?? ""],
      ["Produto final", checklist.produto_final ?? ""],
      ["Material", checklist.material ?? ""],
      ["Dimensões", checklist.dimensoes ?? ""],
      ["Granulometria", checklist.granulometria ?? ""],
      ["Moagem", moagemRotulo(checklist.moagem_tipo)],
      ["Abastecimento", checklist.forma_abastecimento ?? ""],
      ["Produção", checklist.producao_horaria_kgh != null ? `${checklist.producao_horaria_kgh} kg/h` : ""],
      ["Voltagem", checklist.voltagem ?? ""],
    ] : [];
    return (
      <div className="rounded-lg border border-green-200 bg-success-bg px-4 py-3 dark:border-green-900 dark:bg-green-950">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-5 w-5 text-green-600" aria-hidden />
          <div>
            <p className="text-label text-success-text dark:text-green-200">Checklist técnico completo</p>
            {checklist?.preenchido_em && <p className="text-caption text-muted-foreground">Preenchido em {new Date(checklist.preenchido_em).toLocaleDateString("pt-BR")}</p>}
          </div>
          {checklist && (
            // Alterar o checklist depois de preenchido é uma edição da proposta (gera revisão).
            <Link href={`/propostas/${propostaId}/editar`} className="ml-auto text-small text-seibt-blue hover:underline">Editar</Link>
          )}
        </div>
        {resumo.length > 0 && (
          <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 border-t border-green-200 pt-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-green-900">
            {resumo.map(([rotulo, valor]) => (
              <div key={rotulo} className="text-small"><dt className="inline text-muted-foreground">{rotulo}: </dt><dd className="inline font-medium text-foreground">{valor || "—"}</dd></div>
            ))}
          </dl>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!checklist?.completo && <Aviso tipo="alerta">Todos os campos são obrigatórios para gerar o documento da proposta.</Aviso>}
      {state.message && <Aviso tipo="erro">{state.message}</Aviso>}

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="proposta_id" value={propostaId} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FIELD("Segmento de aplicação", "segmento_aplicacao", "text", undefined, state.errors?.segmento_aplicacao, checklist?.segmento_aplicacao)}
          {FIELD("Produto final", "produto_final", "text", undefined, state.errors?.produto_final, checklist?.produto_final)}
          {FIELD("Material", "material", "text", undefined, state.errors?.material, checklist?.material)}
          {FIELD("Dimensões do material", "dimensoes", "text", undefined, state.errors?.dimensoes, checklist?.dimensoes)}
          {FIELD("Granulometria desejada", "granulometria", "text", undefined, state.errors?.granulometria, checklist?.granulometria)}
          {FIELD("Tipo de moagem", "moagem_tipo", "select", ROTULOS_MOAGEM, state.errors?.moagem_tipo, checklist?.moagem_tipo ? moagemRotulo(checklist.moagem_tipo) : "A seco")}
          {FIELD("Forma de abastecimento", "forma_abastecimento", "select", ["Esteira transportadora", "Manual", "Silo", "Pneumático"], state.errors?.forma_abastecimento, checklist?.forma_abastecimento ?? "Esteira transportadora")}
          <label className="flex flex-col gap-1 text-caption font-medium text-muted-foreground">
            <span>Produção horária (kg/h)<span className="text-danger"> *</span></span>
            <span className={`flex overflow-hidden rounded-lg border focus-within:border-seibt-blue ${state.errors?.producao_horaria_kgh ? "border-danger" : "border-border"}`}>
              <input type="number" name="producao_horaria_kgh" defaultValue={checklist?.producao_horaria_kgh} placeholder="Ex.: 500" className="h-10 min-w-0 flex-1 bg-background px-3 text-body text-foreground outline-none" />
              <span className="flex items-center border-l border-border bg-muted px-3 text-caption text-muted-foreground">kg/h</span>
            </span>
            {state.errors?.producao_horaria_kgh && <span className="font-normal text-danger-text dark:text-red-300">{state.errors.producao_horaria_kgh}</span>}
          </label>
          {FIELD("Voltagem", "voltagem", "select", ["380V 60Hz", "220V 60Hz", "440V 60Hz", "Outro"], state.errors?.voltagem, checklist?.voltagem ?? "380V 60Hz")}
        </div>
        <div className="flex justify-end"><SubmitBtn /></div>
      </form>
    </div>
  );
}
