"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Clock, Zap, ChevronDown } from "lucide-react";
import { responderSolicitacao, type PrecificacaoFormState } from "@/app/actions/precificacao";
import { formatDate } from "@/lib/utils";
import { Aviso } from "@/components/ui/aviso";
import { Marcador, type TomMarcador } from "@/components/ui/marcador";
import { areaCls, areaErroCls, botaoPrimario, botaoSecundario, campoCls, campoErroCls } from "@/components/ui/estilos";
import { CampoForm } from "@/components/ui/pagina";

const STATUS_LABEL: Record<string, { label: string; tom: TomMarcador }> = {
  pendente: { label: "Pendente", tom: "negativo" },
  em_analise: { label: "Em análise", tom: "atencao" },
  respondida: { label: "Respondida", tom: "positivo" },
  cancelada: { label: "Cancelada", tom: "neutro" },
};

function SubmitBtn({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? "Enviando..." : label}</button>;
}

function ResponderForm({ solicitacaoId, onClose }: { solicitacaoId: string; onClose: () => void }) {
  const [state, action] = useFormState<PrecificacaoFormState, FormData>(responderSolicitacao, {});

  if (state.success) {
    return (
      <div className="mt-3 flex flex-col gap-2">
        <Aviso tipo="sucesso">Resposta registrada com sucesso.</Aviso>
        <div><button onClick={onClose} className={botaoSecundario}>Fechar</button></div>
      </div>
    );
  }

  return (
    <form action={action} className="mt-3 flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4">
      <input type="hidden" name="solicitacao_id" value={solicitacaoId} />
      <h3 className="text-label text-foreground">Responder solicitação</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
        <CampoForm rotulo="Preço respondido (R$)" obrigatorio htmlFor={`preco-${solicitacaoId}`}>
          <input id={`preco-${solicitacaoId}`} type="number" name="preco_respondido" step="0.01" placeholder="ex: 8500.00"
            className={`${state.errors?.preco_respondido ? campoErroCls : campoCls} tabular-nums`} />
          {state.errors?.preco_respondido && <span className="text-caption text-danger-text dark:text-red-300">{state.errors.preco_respondido}</span>}
        </CampoForm>
        <CampoForm rotulo="Resposta / justificativa" obrigatorio htmlFor={`resposta-${solicitacaoId}`}>
          <textarea id={`resposta-${solicitacaoId}`} name="resposta_engenharia" rows={2} placeholder="Descreva o preço e as condições técnicas..."
            className={`${state.errors?.resposta_engenharia ? areaErroCls : areaCls} resize-y`} />
          {state.errors?.resposta_engenharia && <span className="text-caption text-danger-text dark:text-red-300">{state.errors.resposta_engenharia}</span>}
        </CampoForm>
      </div>
      {state.message && <Aviso>{state.message}</Aviso>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={botaoSecundario}>Cancelar</button>
        <SubmitBtn label="Registrar resposta" />
      </div>
    </form>
  );
}

const ABAS = [
  { key: "pendente", label: "Pendentes" },
  { key: "em_analise", label: "Em análise" },
  { key: "respondida", label: "Respondidas" },
] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PrecificacaoFila({ solicitacoes }: { solicitacoes: any[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"pendente" | "em_analise" | "respondida">("pendente");

  const filtered = solicitacoes.filter((s) => s.status === activeTab);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex overflow-x-auto border-b border-border" role="tablist" aria-label="Situação">
        {ABAS.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`-mb-px flex-1 shrink-0 whitespace-nowrap border-b-2 px-2 py-3 text-label sm:flex-none sm:px-4 ${activeTab === tab.key ? "border-seibt-navy text-foreground dark:border-seibt-blue" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {tab.label} <span className="text-muted-foreground">({solicitacoes.filter((s) => s.status === tab.key).length})</span>
          </button>
        ))}
      </div>

      <ul className="divide-y divide-border/70">
        {filtered.length === 0 && <li className="px-4 py-10 text-center text-small text-muted-foreground">Nenhuma solicitação nesta situação.</li>}
        {filtered.map((s) => {
          const status = STATUS_LABEL[s.status] ?? STATUS_LABEL.pendente;
          const isExpanded = expanded === s.id;
          const Icone = s.urgente ? Zap : Clock;
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpanded(isExpanded ? null : s.id)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/40 sm:items-center sm:px-5"
              >
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:mt-0 ${s.urgente ? "bg-warning-bg text-warning-text dark:bg-amber-950 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}>
                  <Icone className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-medium text-foreground">{s.item_descricao}</span>
                  <span className="block text-caption text-muted-foreground">
                    Proposta {s.proposta?.numero_completo ?? "—"} · Solicitado por {s.solicitante?.nome ?? "—"} · {formatDate(s.criado_em)}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 sm:hidden">
                    <Marcador tom={status.tom}>{status.label}</Marcador>
                    {s.urgente && <span className="text-caption font-medium text-warning-text dark:text-amber-300">Urgente</span>}
                  </span>
                </span>
                <span className="hidden shrink-0 items-center gap-3 sm:flex">
                  {s.urgente && <span className="text-caption font-medium text-warning-text dark:text-amber-300">Urgente</span>}
                  <Marcador tom={status.tom}>{status.label}</Marcador>
                </span>
                <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform sm:mt-0 ${isExpanded ? "rotate-180" : ""}`} aria-hidden />
              </button>

              {isExpanded && (
                <div className="flex flex-col gap-3 px-4 pb-4 sm:pl-[3.75rem] sm:pr-5">
                  {s.especificacoes && (
                    <div>
                      <p className="text-caption font-medium text-muted-foreground">Especificações</p>
                      <p className="whitespace-pre-wrap text-body text-foreground">{s.especificacoes}</p>
                    </div>
                  )}
                  {s.prazo_desejado && <p className="text-small text-muted-foreground">Prazo desejado: <strong className="font-medium text-foreground">{String(s.prazo_desejado).length === 10 ? String(s.prazo_desejado).split("-").reverse().join("/") : formatDate(s.prazo_desejado)}</strong></p>}
                  {s.status === "respondida" && (
                    <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
                      <p className="text-caption font-medium text-muted-foreground">Resposta da engenharia</p>
                      <p className="text-body text-foreground">{s.resposta_engenharia}</p>
                      {s.preco_respondido && (
                        <p className="mt-1 text-title tabular-nums text-foreground">R$ {Number(s.preco_respondido).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                      )}
                    </div>
                  )}
                  {(s.status === "pendente" || s.status === "em_analise") && (
                    responding === s.id
                      ? <ResponderForm solicitacaoId={s.id} onClose={() => setResponding(null)} />
                      : <div><button onClick={() => setResponding(s.id)} className={botaoPrimario}>Responder solicitação</button></div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
