"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFormState, useFormStatus } from "react-dom";
import { ArrowDown, ArrowUp, Pencil, GitBranch, ListChecks, Plus, Power, Trash2 } from "lucide-react";
import {
  alternarMotivo,
  atualizarEtapaFunil,
  criarEtapaFunil,
  criarFunil,
  criarMotivo,
  excluirEtapaFunil,
  renomearMotivo,
  reordenarEtapaFunil,
  reordenarMotivo,
  toggleEtapaFunil,
  type EtapaState,
  type MotivoState,
} from "@/app/actions/configuracoes";
import { CATEGORIAS_MOTIVO, TIPOS_ETAPA } from "@/lib/propostas/crm";
import { useConfirmar } from "@/components/ui/confirmar";
import { Janela } from "@/components/ui/janela";
import { Aviso } from "@/components/ui/aviso";
import { Marcador } from "@/components/ui/marcador";
import { botaoPrimario, botaoSecundario, campoCls } from "@/components/ui/estilos";
import { CampoForm } from "@/components/ui/pagina";
import { SecaoConfig, botaoMini } from "./secao";

export interface FunilConfig { id: string; nome: string }
export interface EtapaConfig {
  id: string; funil_id: string; nome: string; cor: string; ordem: number; ativo: boolean;
  tipo?: string | null; exige_proxima_acao?: boolean | null;
}
export interface MotivoConfig { id: string; categoria: string; codigo: string; nome: string; ordem: number; ativo: boolean }

const erroTexto = "text-caption text-danger-text dark:text-red-300";

function Salvar({ label, pendente }: { label: string; pendente: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? pendente : label}</button>;
}

function Rodape({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <button type="button" onClick={onClose} className={botaoSecundario}>Cancelar</button>
      {children}
    </div>
  );
}

function CamposEtapa({ etapa }: { etapa?: EtapaConfig }) {
  const [tipo, setTipo] = useState(etapa?.tipo ?? "intermediaria");
  const ajuda = TIPOS_ETAPA.find((t) => t.value === tipo)?.ajuda;
  return (
    <>
      <CampoForm rotulo="Nome" obrigatorio htmlFor="etapa-nome">
        <input id="etapa-nome" type="text" name="nome" required defaultValue={etapa?.nome} placeholder="ex: Proposta enviada" className={campoCls} />
      </CampoForm>
      <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
        <CampoForm rotulo="Cor" htmlFor="etapa-cor">
          <input id="etapa-cor" type="color" name="cor" defaultValue={etapa?.cor ?? "#2074B9"} className="h-10 w-full cursor-pointer rounded-lg border border-border bg-background p-1" />
        </CampoForm>
        <CampoForm rotulo="Tipo da etapa" htmlFor="etapa-tipo">
          <select id="etapa-tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={campoCls}>
            {TIPOS_ETAPA.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </CampoForm>
      </div>
      {ajuda && <p className="text-small text-muted-foreground">{ajuda}</p>}
      <label className="flex cursor-pointer items-start gap-2 text-body text-foreground">
        <input type="checkbox" name="exige_proxima_acao" defaultChecked={Boolean(etapa?.exige_proxima_acao)} className="mt-0.5 h-4 w-4 accent-seibt-navy" />
        Exigir próxima ação ao mover uma proposta para esta etapa
      </label>
    </>
  );
}

function FormEtapa({ funilId, etapa, onClose }: { funilId: string; etapa?: EtapaConfig; onClose: () => void }) {
  const router = useRouter();
  const [state, action] = useFormState<EtapaState, FormData>(etapa ? atualizarEtapaFunil : criarEtapaFunil, {});
  useEffect(() => {
    if (state.success) { router.refresh(); onClose(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);
  return (
    <form action={action} className="flex flex-col gap-4 p-5">
      {etapa ? <input type="hidden" name="id" value={etapa.id} /> : <input type="hidden" name="funil_id" value={funilId} />}
      {state.error && <Aviso>{state.error}</Aviso>}
      <CamposEtapa etapa={etapa} />
      <Rodape onClose={onClose}><Salvar label={etapa ? "Salvar" : "Criar etapa"} pendente="Salvando..." /></Rodape>
    </form>
  );
}

function FormFunil({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [state, action] = useFormState<EtapaState, FormData>(criarFunil, {});
  useEffect(() => {
    if (state.success) { router.refresh(); onClose(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);
  return (
    <form action={action} className="flex flex-col gap-4 p-5">
      {state.error && <Aviso>{state.error}</Aviso>}
      <CampoForm rotulo="Nome do funil" obrigatorio htmlFor="funil-nome">
        <input id="funil-nome" type="text" name="nome" required placeholder="ex: Funil Comercial" className={campoCls} />
      </CampoForm>
      <Rodape onClose={onClose}><Salvar label="Criar funil" pendente="Criando..." /></Rodape>
    </form>
  );
}

export function FunilSection({ funis, etapas, ehAdmin, estruturaPendente }: { funis: FunilConfig[]; etapas: EtapaConfig[]; ehAdmin: boolean; estruturaPendente: boolean }) {
  const confirmar = useConfirmar();
  const router = useRouter();
  const [funilId, setFunilId] = useState(funis[0]?.id ?? "");
  const [modal, setModal] = useState<{ tipo: "etapa"; etapa?: EtapaConfig } | { tipo: "funil" } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();
  const lista = etapas.filter((e) => e.funil_id === funilId).sort((a, b) => a.ordem - b.ordem);
  const rotuloTipo = (t?: string | null) => TIPOS_ETAPA.find((x) => x.value === (t ?? "intermediaria"))?.label ?? "Intermediária";

  function executar(fn: () => Promise<{ error?: string } | undefined>) {
    setAviso(null);
    startTransition(async () => {
      const r = await fn();
      if (r?.error) setAviso(r.error);
      else router.refresh();
    });
  }

  return (
    <SecaoConfig
      icone={GitBranch}
      titulo="Funil de vendas"
      descricao={ehAdmin ? "Etapas do Kanban de propostas — somente o administrador altera" : "Etapas do Kanban de propostas (somente leitura)"}
      acoes={ehAdmin ? (
        funis.length === 0
          ? <button onClick={() => setModal({ tipo: "funil" })} className={botaoSecundario}><Plus className="h-4 w-4" aria-hidden /> Criar funil</button>
          : <button onClick={() => setModal({ tipo: "etapa" })} className={botaoPrimario}><Plus className="h-4 w-4" aria-hidden /> Nova etapa</button>
      ) : undefined}
    >
      {(estruturaPendente || aviso) && (
        <div className="flex flex-col gap-2 px-4 pt-4 sm:px-5">
          {estruturaPendente && <Aviso tipo="alerta">Tipo de etapa, regra de próxima ação e propostas organizadas por etapa dependem da atualização do banco de dados do CRM (arquivo 024).</Aviso>}
          {aviso && <Aviso>{aviso}</Aviso>}
        </div>
      )}

      {funis.length === 0 ? (
        <p className="px-4 py-10 text-center text-small text-muted-foreground">Nenhum funil criado. {ehAdmin ? "Crie o primeiro funil para gerenciar as etapas." : "O administrador precisa criar o funil."}</p>
      ) : (
        <>
          {funis.length > 1 && (
            <div className="flex flex-wrap gap-1 border-b border-border px-4 py-3 sm:px-5" role="tablist" aria-label="Funis">
              {funis.map((f) => (
                <button key={f.id} role="tab" aria-selected={funilId === f.id} onClick={() => setFunilId(f.id)}
                  className={`h-8 rounded-lg px-3 text-label ${funilId === f.id ? "bg-seibt-navy text-white dark:bg-seibt-blue" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{f.nome}</button>
              ))}
            </div>
          )}
          <ul className="divide-y divide-border/70">
            {lista.map((e, i) => (
              <li key={e.id} className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5 ${e.ativo ? "" : "opacity-60"}`}>
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="h-3 w-3 shrink-0 rounded" style={{ background: e.cor }} aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-body font-medium text-foreground">{e.nome}</p>
                    <p className="flex flex-wrap gap-x-3 text-caption text-muted-foreground">
                      <span>{rotuloTipo(e.tipo)}</span>
                      {e.exige_proxima_acao && <span className="text-warning-text dark:text-amber-300">Próxima ação obrigatória</span>}
                      <Marcador tom={e.ativo ? "positivo" : "neutro"}>{e.ativo ? "Ativa" : "Inativa"}</Marcador>
                    </p>
                  </div>
                </div>
                {ehAdmin && (
                  <div className="flex flex-wrap gap-1.5">
                    <button disabled={pendente || i === 0} onClick={() => executar(() => reordenarEtapaFunil(e.id, "subir"))} className={botaoMini} aria-label={`Subir ${e.nome}`}><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button disabled={pendente || i === lista.length - 1} onClick={() => executar(() => reordenarEtapaFunil(e.id, "descer"))} className={botaoMini} aria-label={`Descer ${e.nome}`}><ArrowDown className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setModal({ tipo: "etapa", etapa: e })} className={botaoMini}><Pencil className="h-3.5 w-3.5" aria-hidden /> Editar</button>
                    <button disabled={pendente} onClick={() => executar(() => toggleEtapaFunil(e.id, !e.ativo))} className={botaoMini}>
                      <Power className="h-3.5 w-3.5" aria-hidden />{e.ativo ? "Desativar" : "Ativar"}
                    </button>
                    <button disabled={pendente} onClick={async () => { if (await confirmar({ texto: `Excluir a etapa "${e.nome}"?`, perigo: true, confirmar: "Excluir" })) executar(() => excluirEtapaFunil(e.id)); }} className={`${botaoMini} text-danger-text dark:text-red-300`} aria-label={`Excluir ${e.nome}`}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </li>
            ))}
            {lista.length === 0 && <li className="px-4 py-8 text-center text-small text-muted-foreground">Nenhuma etapa cadastrada.</li>}
          </ul>
          <p className="border-t border-border px-4 py-3 text-small text-muted-foreground sm:px-5">
            Etapas do tipo <strong className="font-medium text-foreground">Ganho</strong>, <strong className="font-medium text-foreground">Perda</strong> e <strong className="font-medium text-foreground">Congelamento</strong> também mudam o status da proposta ao receber um card. Propostas nunca ficam sem etapa: uma etapa com propostas só pode ser desativada.
          </p>
        </>
      )}

      {modal?.tipo === "etapa" && (
        <Janela titulo={modal.etapa ? "Editar etapa" : "Nova etapa"} aoFechar={() => setModal(null)} largura="max-w-md">
          <FormEtapa funilId={funilId} etapa={modal.etapa} onClose={() => setModal(null)} />
        </Janela>
      )}
      {modal?.tipo === "funil" && <Janela titulo="Novo funil" aoFechar={() => setModal(null)} largura="max-w-md"><FormFunil onClose={() => setModal(null)} /></Janela>}
    </SecaoConfig>
  );
}

function NovoMotivo({ categoria, rotulo }: { categoria: string; rotulo: string }) {
  const router = useRouter();
  const [state, action] = useFormState<MotivoState, FormData>(criarMotivo, {});
  const [chave, setChave] = useState(0);
  useEffect(() => {
    if (state.success) { router.refresh(); setChave((c) => c + 1); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);
  return (
    <form key={chave} action={action} className="mt-2 flex flex-wrap gap-2">
      <input type="hidden" name="categoria" value={categoria} />
      <input name="nome" required placeholder="Novo motivo..." aria-label={`Novo motivo: ${rotulo}`} className={`${campoCls} min-w-[180px] flex-1`} />
      <Salvar label="Adicionar" pendente="Adicionando..." />
      {state.error && <span className={`basis-full ${erroTexto}`}>{state.error}</span>}
    </form>
  );
}

function LinhaMotivo({ motivo, primeiro, ultimo, ehAdmin }: { motivo: MotivoConfig; primeiro: boolean; ultimo: boolean; ehAdmin: boolean }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(motivo.nome);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  function executar(fn: () => Promise<{ error?: string } | undefined>, aoTerminar?: () => void) {
    setErro(null);
    startTransition(async () => {
      const r = await fn();
      if (r?.error) setErro(r.error);
      else { aoTerminar?.(); router.refresh(); }
    });
  }

  return (
    <li className={`flex flex-wrap items-center gap-2 py-2 ${motivo.ativo ? "" : "opacity-60"}`}>
      {editando ? (
        <input value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Nome do motivo" className={`${campoCls} min-w-[180px] flex-1`} />
      ) : (
        <span className="min-w-[160px] flex-1 text-body text-foreground">{motivo.nome}{!motivo.ativo && <span className="ml-1.5 text-caption text-muted-foreground">(inativo)</span>}</span>
      )}
      {ehAdmin && (
        <div className="flex flex-wrap gap-1.5">
          {editando ? (
            <>
              <button disabled={pendente} onClick={() => executar(() => renomearMotivo(motivo.id, nome), () => setEditando(false))} className={`${botaoMini} border-transparent bg-seibt-navy text-white hover:bg-seibt-navy-dark`}>Salvar</button>
              <button onClick={() => { setEditando(false); setNome(motivo.nome); }} className={botaoMini}>Cancelar</button>
            </>
          ) : (
            <>
              <button disabled={pendente || primeiro} onClick={() => executar(() => reordenarMotivo(motivo.id, "subir"))} className={botaoMini} aria-label={`Subir ${motivo.nome}`}><ArrowUp className="h-3.5 w-3.5" /></button>
              <button disabled={pendente || ultimo} onClick={() => executar(() => reordenarMotivo(motivo.id, "descer"))} className={botaoMini} aria-label={`Descer ${motivo.nome}`}><ArrowDown className="h-3.5 w-3.5" /></button>
              <button onClick={() => setEditando(true)} className={botaoMini}><Pencil className="h-3.5 w-3.5" aria-hidden /> Editar</button>
              <button disabled={pendente} onClick={() => executar(() => alternarMotivo(motivo.id, !motivo.ativo))} className={botaoMini}>{motivo.ativo ? "Desativar" : "Ativar"}</button>
            </>
          )}
        </div>
      )}
      {erro && <span className={`basis-full ${erroTexto}`}>{erro}</span>}
    </li>
  );
}

export function MotivosSection({ motivos, ehAdmin, estruturaPendente }: { motivos: MotivoConfig[]; ehAdmin: boolean; estruturaPendente: boolean }) {
  return (
    <SecaoConfig
      icone={ListChecks}
      titulo="Motivos padrão"
      descricao={ehAdmin ? "Listas usadas ao perder, congelar ou marcar uma proposta como complementar" : "Listas de motivos (somente leitura)"}
    >
      {estruturaPendente ? (
        <div className="p-4 sm:p-5"><Aviso tipo="alerta">As listas de motivos ficam editáveis depois da atualização do banco de dados do CRM (arquivo 024). Até lá, valem os motivos padrão do sistema.</Aviso></div>
      ) : (
        <div className="flex flex-col gap-6 p-4 sm:p-5">
          {CATEGORIAS_MOTIVO.map((cat) => {
            const lista = motivos.filter((m) => m.categoria === cat.value).sort((a, b) => a.ordem - b.ordem);
            return (
              <div key={cat.value}>
                <h3 className="text-label text-foreground">{cat.label}</h3>
                <p className="mb-1.5 text-small text-muted-foreground">{cat.descricao}</p>
                <ul className="divide-y divide-border/70 border-t border-border/70">
                  {lista.map((m, i) => <LinhaMotivo key={m.id} motivo={m} primeiro={i === 0} ultimo={i === lista.length - 1} ehAdmin={ehAdmin} />)}
                </ul>
                {ehAdmin && <NovoMotivo categoria={cat.value} rotulo={cat.label} />}
              </div>
            );
          })}
          <p className="text-small text-muted-foreground">Motivos já usados em propostas não são apagados: ao desativar, ele só deixa de aparecer para novas escolhas e continua no histórico.</p>
        </div>
      )}
    </SecaoConfig>
  );
}
