"use client";

import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { UserPlus, Pencil, Power, Mail, Phone } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  criarRepresentante,
  atualizarRepresentante,
  toggleAtivoRepresentante,
  type RepresentanteFormState,
} from "@/app/actions/representantes";
import { Janela } from "@/components/ui/janela";
import { Aviso } from "@/components/ui/aviso";
import { Marcador } from "@/components/ui/marcador";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { useConfirmar } from "@/components/ui/confirmar";
import { areaCls, botaoPrimario, botaoSecundario, campoCls, campoErroCls } from "@/components/ui/estilos";
import { CabecalhoPagina, CampoForm, blocoCls, paginaCls, useAvisoRapido } from "@/components/ui/pagina";

interface Representante {
  id: string;
  nome: string;
  tipo: string;
  empresa: string | null;
  telefone: string | null;
  email: string | null;
  ativo: boolean;
  observacoes: string | null;
}

interface Props {
  representantes: Representante[];
  regioes: { representante_id: string; estado: string | null; pais: string | null }[];
  propostas: { representante_id: string; status: string; valor_total: number | null; cliente_id: string | null }[];
}

type ModalState = { type: "criar" } | { type: "editar"; rep: Representante };

const TIPOS: Record<string, string> = { externo: "Externo", interno_duplo: "Interno/Duplo" };
const botaoPequeno = "inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-border bg-card px-2.5 text-caption text-foreground hover:bg-muted disabled:opacity-50";

function SubmitBtn({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? pendingLabel : label}</button>;
}

const inp = (state: RepresentanteFormState, field: string) =>
  state.errors?.[field as keyof typeof state.errors]?.[0];

/** Formulário de criar e editar (mesmos campos; na edição vem preenchido). */
function RepresentanteForm({ rep, onClose }: { rep?: Representante; onClose: () => void }) {
  const [state, action] = useFormState<RepresentanteFormState, FormData>(rep ? atualizarRepresentante : criarRepresentante, {});

  useEffect(() => {
    if (state.success) onClose();
  }, [state.success, onClose]);

  const erroNome = inp(state, "nome");
  const erroEmail = inp(state, "email");
  return (
    <form action={action} className="flex flex-col gap-4 p-5">
      {rep && <input type="hidden" name="id" value={rep.id} />}
      {state.message && <Aviso>{state.message}</Aviso>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoForm rotulo="Nome" obrigatorio htmlFor="rep-nome">
          <input id="rep-nome" name="nome" required defaultValue={rep?.nome} className={erroNome ? campoErroCls : campoCls} aria-invalid={Boolean(erroNome)} />
          {erroNome && <span className="text-caption text-danger-text dark:text-red-300">{erroNome}</span>}
        </CampoForm>
        <CampoForm rotulo="Tipo" obrigatorio htmlFor="rep-tipo">
          <select id="rep-tipo" name="tipo" required defaultValue={rep?.tipo} className={campoCls}>
            <option value="externo">Externo</option>
            <option value="interno_duplo">Interno/Duplo</option>
          </select>
        </CampoForm>
      </div>
      <CampoForm rotulo="Empresa" htmlFor="rep-empresa">
        <input id="rep-empresa" name="empresa" defaultValue={rep?.empresa ?? ""} className={campoCls} />
      </CampoForm>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoForm rotulo="Telefone" htmlFor="rep-telefone">
          <input id="rep-telefone" name="telefone" defaultValue={rep?.telefone ?? ""} className={campoCls} />
        </CampoForm>
        <CampoForm rotulo="E-mail" htmlFor="rep-email">
          <input id="rep-email" name="email" type="email" defaultValue={rep?.email ?? ""} className={erroEmail ? campoErroCls : campoCls} aria-invalid={Boolean(erroEmail)} />
          {erroEmail && <span className="text-caption text-danger-text dark:text-red-300">{erroEmail}</span>}
        </CampoForm>
      </div>
      <CampoForm rotulo="Observações" htmlFor="rep-obs">
        <textarea id="rep-obs" name="observacoes" rows={2} defaultValue={rep?.observacoes ?? ""} className={`${areaCls} resize-y`} />
      </CampoForm>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button type="button" onClick={onClose} className={botaoSecundario}>Cancelar</button>
        <SubmitBtn label={rep ? "Salvar" : "Criar representante"} pendingLabel="Salvando..." />
      </div>
    </form>
  );
}

export function RepresentantesView({ representantes, regioes, propostas }: Props) {
  const [modal, setModal] = useState<ModalState | null>(null);
  const [isPending, startTransition] = useTransition();
  const aviso = useAvisoRapido();
  const confirmar = useConfirmar();

  const handleToggle = async (rep: Representante) => {
    if (rep.ativo && !(await confirmar({ titulo: "Desativar representante", texto: `${rep.nome} ficará inativo. As propostas e regiões dele continuam guardadas e ele pode ser ativado de novo.`, confirmar: "Desativar", perigo: true }))) return;
    startTransition(async () => {
      const result = await toggleAtivoRepresentante(rep.id, rep.ativo);
      if (result.error) aviso.mostrar("Erro: " + result.error, true);
      else aviso.mostrar(rep.ativo ? "Representante desativado." : "Representante ativado.");
    });
  };

  const fechar = () => setModal(null);

  return (
    <div className={paginaCls}>
      {aviso.elemento}
      <CabecalhoPagina
        titulo="Representantes"
        descricao={`${representantes.length} ${representantes.length === 1 ? "representante cadastrado" : "representantes cadastrados"}`}
        acoes={<button onClick={() => setModal({ type: "criar" })} className={botaoPrimario}><UserPlus className="h-4 w-4" aria-hidden /> Novo representante</button>}
      />

      {representantes.length === 0 && <EstadoVazio titulo="Nenhum representante cadastrado" />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {representantes.map((rep) => {
          const regsRep = regioes.filter((r) => r.representante_id === rep.id);
          const estados = regsRep.map((r) => r.estado).filter(Boolean).slice(0, 6) as string[];
          const propRep = propostas.filter((p) => p.representante_id === rep.id);
          const realizado = propRep
            .filter((p) => p.status === "vendida")
            .reduce((a, p) => a + (p.valor_total ?? 0), 0);

          return (
            <article key={rep.id} className={`${blocoCls} flex flex-col ${rep.ativo ? "" : "opacity-70"}`}>
              <div className="flex items-start justify-between gap-3 border-b border-border p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-semibold text-foreground">
                    {rep.nome.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <Link href={`/representantes/${rep.id}`} className="block truncate text-body font-medium text-foreground hover:underline">{rep.nome}</Link>
                    <p className="truncate text-caption text-muted-foreground">{[rep.empresa, TIPOS[rep.tipo] ?? rep.tipo].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
                <Marcador tom={rep.ativo ? "positivo" : "neutro"}>{rep.ativo ? "Ativo" : "Inativo"}</Marcador>
              </div>

              <dl className="grid grid-cols-3 border-b border-border py-3 text-center">
                {[
                  { label: "Vendido no mês", value: formatCurrency(realizado) },
                  { label: "Propostas no mês", value: String(propRep.length) },
                  { label: "Clientes", value: String(new Set(propRep.map((p) => p.cliente_id).filter(Boolean)).size) },
                ].map(({ label, value }) => (
                  <div key={label} className="px-1">
                    <dd className="text-label tabular-nums text-foreground">{value}</dd>
                    <dt className="text-caption text-muted-foreground">{label}</dt>
                  </div>
                ))}
              </dl>

              <div className="flex flex-1 flex-col gap-2 p-4 text-small">
                {estados.length > 0 && (
                  <div className="flex flex-wrap gap-1" aria-label="Estados cobertos">
                    {estados.map((e) => <span key={e} className="rounded-md bg-muted px-2 py-0.5 text-caption font-medium text-foreground">{e}</span>)}
                  </div>
                )}
                {rep.email && <p className="flex min-w-0 items-center gap-2 text-muted-foreground"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="truncate">{rep.email}</span></p>}
                {rep.telefone && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="h-3.5 w-3.5 shrink-0" aria-hidden />{rep.telefone}</p>}
              </div>

              <div className="flex gap-2 border-t border-border px-4 py-3">
                <button onClick={() => setModal({ type: "editar", rep })} className={botaoPequeno}><Pencil className="h-3.5 w-3.5" aria-hidden /> Editar</button>
                <button onClick={() => handleToggle(rep)} disabled={isPending} className={`${botaoPequeno} ${rep.ativo ? "text-danger-text dark:text-red-300" : "text-success-text dark:text-green-300"}`}>
                  <Power className="h-3.5 w-3.5" aria-hidden /> {rep.ativo ? "Desativar" : "Ativar"}
                </button>
                <Link href={`/representantes/${rep.id}`} className={`${botaoPequeno} ml-auto`}>Ver detalhes</Link>
              </div>
            </article>
          );
        })}
      </div>

      {modal && (
        <Janela titulo={modal.type === "criar" ? "Novo representante" : "Editar representante"} aoFechar={fechar} largura="max-w-lg">
          <RepresentanteForm key={modal.type === "editar" ? modal.rep.id : "novo"} rep={modal.type === "editar" ? modal.rep : undefined} onClose={fechar} />
        </Janela>
      )}
    </div>
  );
}
