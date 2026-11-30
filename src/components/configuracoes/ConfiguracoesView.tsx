"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { DollarSign, BellRing } from "lucide-react";
import {
  atualizarCambio,
  salvarPrazosInatividade,
  type CambioState,
  type InatividadeState,
} from "@/app/actions/configuracoes";
import { Aviso } from "@/components/ui/aviso";
import { botaoPrimario, campoCls } from "@/components/ui/estilos";
import { cabecalhoTabela } from "@/components/ui/tabela-base";
import { CabecalhoPagina, CampoForm } from "@/components/ui/pagina";
import { SecaoConfig } from "./secao";
import { FunilSection, MotivosSection, type EtapaConfig, type MotivoConfig } from "./FunilMotivosAdmin";

interface Taxa {
  id: string;
  taxa: number;
  vigente_desde: string;
  criado_em: string;
}

interface Funil {
  id: string;
  nome: string;
}

interface PrazoInatividade {
  tipo: string;
  dias_alerta: number;
  dias_escalonamento_admin: number;
  atualizado_em: string;
}

function SaveBtn({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? pendingLabel : label}</button>;
}

function CambioSection({ taxaAtual, historico }: { taxaAtual: number | null; historico: Taxa[] }) {
  const [state, action] = useFormState<CambioState, FormData>(atualizarCambio, {});
  const [showHistory, setShowHistory] = useState(false);

  return (
    <SecaoConfig icone={DollarSign} titulo="Câmbio USD" descricao="Taxa atual para cotações em dólar">
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        {taxaAtual && (
          <div>
            <p className="text-caption text-muted-foreground">Taxa vigente</p>
            <p className="text-2xl font-semibold tabular-nums text-foreground">R$ {taxaAtual.toFixed(4)}</p>
          </div>
        )}
        {state.success && <Aviso tipo="sucesso">Taxa atualizada com sucesso.</Aviso>}
        {state.error && <Aviso>{state.error}</Aviso>}
        <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="sm:max-w-xs sm:flex-1">
            <CampoForm rotulo="Nova taxa (R$/USD)" obrigatorio htmlFor="taxa-cambio">
              <input id="taxa-cambio" type="number" name="taxa" step="0.0001" min="0.01" placeholder="ex: 5.4500" required className={campoCls} />
            </CampoForm>
          </div>
          <SaveBtn label="Atualizar" pendingLabel="Salvando..." />
        </form>
        {historico.length > 0 && (
          <div>
            <button type="button" onClick={() => setShowHistory(!showHistory)} aria-expanded={showHistory} className="text-small font-medium text-seibt-blue hover:underline">
              {showHistory ? "Ocultar histórico" : `Ver histórico (${historico.length} registros)`}
            </button>
            {showHistory && (
              <div className="mt-2 max-w-sm overflow-hidden rounded-lg border border-border">
                <table className="w-full text-body">
                  <thead><tr><th className={cabecalhoTabela}>Data</th><th className={`${cabecalhoTabela} text-right`}>Taxa (R$/USD)</th></tr></thead>
                  <tbody>
                    {historico.map((t) => (
                      <tr key={t.id} className="border-t border-border/70">
                        <td className="px-3 py-2 text-small text-muted-foreground">{new Date(t.vigente_desde).toLocaleDateString("pt-BR")}</td>
                        <td className="px-3 py-2 text-right text-small font-medium tabular-nums text-foreground">R$ {t.taxa.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </SecaoConfig>
  );
}

const TIPOS_INATIVIDADE = [
  { value: "maquina", label: "Máquinas" },
  { value: "pecas", label: "Peças" },
  { value: "sistema", label: "Sistemas" },
  { value: "servico", label: "Serviços" },
  { value: "mista", label: "Mistas" },
] as const;

function CampoDias({ name, rotulo, valor, desabilitado }: { name: string; rotulo: string; valor: number; desabilitado: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <input name={name} aria-label={rotulo} type="number" min={1} max={365} required disabled={desabilitado} defaultValue={valor} className={campoCls.replace("w-full", "w-20")} />
      <span className="text-small text-muted-foreground">dias</span>
    </div>
  );
}

function InatividadeSection({ prazos, podeEditar, pendente }: { prazos: PrazoInatividade[]; podeEditar: boolean; pendente: boolean }) {
  const [state, action] = useFormState<InatividadeState, FormData>(salvarPrazosInatividade, {});
  const prazoMap = new Map(prazos.map((prazo) => [prazo.tipo, prazo]));
  const desabilitado = !podeEditar || pendente;

  return (
    <SecaoConfig icone={BellRing} titulo="Propostas sem movimentação" descricao="Prazos por tipo; somente o administrador pode alterar">
      <form action={action} className="flex flex-col gap-4 p-4 sm:p-5">
        {state.success && <Aviso tipo="sucesso">Prazos atualizados com sucesso.</Aviso>}
        {state.error && <Aviso>{state.error}</Aviso>}
        {pendente && <Aviso tipo="alerta">Estes prazos passam a valer depois da atualização do banco de dados do CRM (arquivo 022). Até lá, as propostas usam 7 dias para todos os tipos.</Aviso>}
        {!podeEditar && <p className="text-small text-muted-foreground">Somente o administrador pode alterar estes prazos.</p>}

        {/* Uma única lista (campos com nome único): vira tabela no computador e blocos no celular. */}
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="hidden grid-cols-[minmax(0,1fr)_200px_200px] bg-muted sm:grid" aria-hidden>
            {["Tipo", "Alertar responsável após", "Alertar administrador após"].map((h) => <span key={h} className={cabecalhoTabela}>{h}</span>)}
          </div>
          <ul className="divide-y divide-border/70">
            {TIPOS_INATIVIDADE.map((tipo) => {
              const atual = prazoMap.get(tipo.value);
              return (
                <li key={tipo.value} className="grid grid-cols-2 gap-x-3 gap-y-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_200px_200px] sm:items-center sm:py-2.5">
                  <p className="col-span-2 text-label text-foreground sm:col-span-1">{tipo.label}</p>
                  <div><p className="mb-1 text-caption text-muted-foreground sm:hidden">Alertar responsável após</p><CampoDias name={`${tipo.value}_alerta`} rotulo={`${tipo.label}: alertar responsável após`} valor={atual?.dias_alerta ?? 7} desabilitado={desabilitado} /></div>
                  <div><p className="mb-1 text-caption text-muted-foreground sm:hidden">Alertar administrador após</p><CampoDias name={`${tipo.value}_admin`} rotulo={`${tipo.label}: alertar administrador após`} valor={atual?.dias_escalonamento_admin ?? 15} desabilitado={desabilitado} /></div>
                </li>
              );
            })}
          </ul>
        </div>
        {podeEditar && !pendente && <div className="flex justify-end"><SaveBtn label="Salvar prazos" pendingLabel="Salvando..." /></div>}
      </form>
    </SecaoConfig>
  );
}

export function ConfiguracoesView({
  taxaAtual,
  historicoCambio,
  funis,
  etapas,
  prazosInatividade,
  podeEditarPrazos,
  prazosPendentes,
  motivos,
  ehAdmin,
  funilPendente,
  motivosPendentes,
}: {
  taxaAtual: number | null;
  historicoCambio: Taxa[];
  funis: Funil[];
  etapas: EtapaConfig[];
  prazosInatividade: PrazoInatividade[];
  podeEditarPrazos: boolean;
  prazosPendentes: boolean;
  motivos: MotivoConfig[];
  ehAdmin: boolean;
  funilPendente: boolean;
  motivosPendentes: boolean;
}) {
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-5 px-4 py-5 sm:px-6">
      <CabecalhoPagina titulo="Configurações" descricao="Câmbio, prazos de acompanhamento, funil de vendas e motivos padrão." />
      <CambioSection taxaAtual={taxaAtual} historico={historicoCambio} />
      <InatividadeSection prazos={prazosInatividade} podeEditar={podeEditarPrazos} pendente={prazosPendentes} />
      <FunilSection funis={funis} etapas={etapas} ehAdmin={ehAdmin} estruturaPendente={funilPendente} />
      <MotivosSection motivos={motivos} ehAdmin={ehAdmin} estruturaPendente={motivosPendentes} />
    </div>
  );
}
