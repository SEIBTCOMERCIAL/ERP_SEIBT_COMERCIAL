"use client";

import { useState, useTransition, useEffect } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { UserPlus, Pencil, Power, KeyRound, X, CheckCircle2 } from "lucide-react";
import {
  criarUsuario,
  atualizarUsuario,
  toggleAtivoUsuario,
  redefinirSenhaUsuario,
  type UsuarioFormState,
} from "@/app/actions/usuarios";
import { Janela } from "@/components/ui/janela";
import { Aviso } from "@/components/ui/aviso";
import { Marcador } from "@/components/ui/marcador";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { useConfirmar } from "@/components/ui/confirmar";
import { botaoLeve, botaoPrimario, botaoSecundario, campoCls } from "@/components/ui/estilos";
import { cabecalhoTabela, linhaTabela } from "@/components/ui/tabela-base";
import { CabecalhoPagina, CampoForm, blocoCls, paginaCls, useAvisoRapido } from "@/components/ui/pagina";

const PERFIS = [
  { value: "admin", label: "Administrador" },
  { value: "vendedor_interno", label: "Vendedor Interno" },
  { value: "representante", label: "Representante" },
  { value: "engenharia", label: "Engenharia" },
];

const TODAS_PAGINAS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Propostas", href: "/propostas" },
  { label: "Clientes", href: "/clientes" },
  { label: "Agenda", href: "/agenda" },
  { label: "Leads", href: "/leads" },
  { label: "Produtos", href: "/produtos" },
  { label: "Reajuste de Preços", href: "/reajuste" },
  { label: "Proposta Peças", href: "/propostas/pecas/nova" },
  { label: "Proposta Máquina", href: "/propostas/maquinas/nova" },
  { label: "Pedidos DEZ", href: "/pedidos/reconciliar" },
  { label: "Metas", href: "/metas" },
  { label: "Relatórios", href: "/relatorios" },
  { label: "Representantes", href: "/representantes" },
  { label: "Frete", href: "/frete" },
  { label: "Precificação", href: "/precificacao" },
];

const PRESETS: Record<string, string[]> = {
  admin: [],
  vendedor_interno: ["/dashboard", "/propostas", "/clientes", "/agenda", "/leads", "/produtos", "/propostas/pecas/nova", "/propostas/maquinas/nova"],
  representante: ["/dashboard", "/propostas", "/clientes", "/leads", "/propostas/pecas/nova", "/propostas/maquinas/nova"],
  engenharia: ["/dashboard", "/produtos", "/precificacao"],
};

const botaoPequeno = "inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-border bg-card px-2.5 text-caption text-foreground hover:bg-muted disabled:opacity-50";

function PaginasCheckboxes({ defaultChecked }: { defaultChecked?: string[] }) {
  const [checked, setChecked] = useState<string[]>(defaultChecked ?? []);
  const [presetPerfil, setPresetPerfil] = useState("vendedor_interno");

  return (
    <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <legend className="px-1 text-caption font-medium text-muted-foreground">Páginas visíveis <span className="font-normal">(vazio = padrão do perfil)</span></legend>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Perfil para pré-definir" value={presetPerfil} onChange={(e) => setPresetPerfil(e.target.value)} className={campoCls.replace("h-10 w-full", "h-8 w-auto")}>
          {PERFIS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <button type="button" onClick={() => setChecked(PRESETS[presetPerfil] ?? [])} className={botaoPequeno}>Pré-definir</button>
        {checked.length > 0 && <button type="button" onClick={() => setChecked([])} className={botaoLeve}>Limpar</button>}
      </div>
      <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
        {TODAS_PAGINAS.map((p) => (
          <label key={p.href} className="flex cursor-pointer items-center gap-2 text-body text-foreground">
            <input
              type="checkbox"
              name="paginas_visiveis"
              value={p.href}
              checked={checked.includes(p.href)}
              onChange={(e) => setChecked((prev) => e.target.checked ? [...prev, p.href] : prev.filter((x) => x !== p.href))}
              className="h-4 w-4 accent-seibt-navy"
            />
            {p.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function perfilLabel(p: string) {
  return PERFIS.find((x) => x.value === p)?.label ?? p;
}

function SaveBtn({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? pendingLabel : label}</button>;
}

function Field({ label, name, type = "text", required, placeholder, defaultValue }: {
  label: string; name: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string;
}) {
  return (
    <CampoForm rotulo={label} obrigatorio={required} htmlFor={`usuario-${name}`}>
      <input id={`usuario-${name}`} type={type} name={name} defaultValue={defaultValue} placeholder={placeholder ?? label} required={required} className={campoCls} />
    </CampoForm>
  );
}

function CampoPerfil({ defaultValue }: { defaultValue?: string }) {
  return (
    <CampoForm rotulo="Perfil" obrigatorio htmlFor="usuario-perfil">
      <select id="usuario-perfil" name="perfil" required defaultValue={defaultValue} className={campoCls}>
        {PERFIS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>
    </CampoForm>
  );
}

function CampoConfigurar({ defaultChecked }: { defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-body text-foreground">
      <input type="checkbox" name="pode_configurar" value="true" defaultChecked={defaultChecked} className="h-4 w-4 accent-seibt-navy" />
      Acesso às Configurações do sistema
    </label>
  );
}

function Rodape({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <button type="button" onClick={onClose} className={botaoSecundario}>Cancelar</button>
      {children}
    </div>
  );
}

function CriarForm({ onClose }: { onClose: (refresh?: boolean) => void }) {
  const [state, action] = useFormState<UsuarioFormState, FormData>(criarUsuario, {});

  if (state.success) {
    return (
      <div className="flex flex-col items-center gap-2 p-6 text-center">
        <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
        <p className="text-title text-foreground">Usuário criado</p>
        <p className="text-small text-muted-foreground">Senha temporária:</p>
        <code className="rounded-lg border border-border bg-muted px-4 py-2 font-mono text-title text-foreground">{state.senhaTemporaria}</code>
        <p className="text-caption text-muted-foreground">Comunique a senha ao usuário. Peça para alterar no primeiro acesso.</p>
        <button onClick={() => onClose(true)} className={`${botaoPrimario} mt-3`}>Fechar</button>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4 p-5">
      {state.error && <Aviso>{state.error}</Aviso>}
      <Field label="Nome completo" name="nome" required />
      <Field label="E-mail" name="email" type="email" required />
      <CampoPerfil />
      <Field label="Iniciais PDF (2–3 letras)" name="iniciais_pdf" placeholder="ex: LS" />
      <CampoConfigurar />
      <PaginasCheckboxes />
      <Rodape onClose={() => onClose()}><SaveBtn label="Criar usuário" pendingLabel="Criando..." /></Rodape>
    </form>
  );
}

interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: string;
  pode_configurar: boolean;
  iniciais_pdf: string | null;
  ativo: boolean;
  paginas_visiveis?: string[] | null;
}

function EditarForm({ usuario, onClose }: { usuario: Usuario; onClose: (refresh?: boolean) => void }) {
  const [state, action] = useFormState<UsuarioFormState, FormData>(atualizarUsuario, {});

  useEffect(() => {
    if (state.success) onClose(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);

  return (
    <form action={action} className="flex flex-col gap-4 p-5">
      <input type="hidden" name="id" value={usuario.id} />
      {state.error && <Aviso>{state.error}</Aviso>}
      <Field label="Nome completo" name="nome" required defaultValue={usuario.nome} />
      <CampoPerfil defaultValue={usuario.perfil} />
      <Field label="Iniciais PDF" name="iniciais_pdf" defaultValue={usuario.iniciais_pdf ?? ""} placeholder="ex: LS" />
      <CampoConfigurar defaultChecked={usuario.pode_configurar} />
      <PaginasCheckboxes defaultChecked={usuario.paginas_visiveis ?? []} />
      <Rodape onClose={() => onClose()}><SaveBtn label="Salvar" pendingLabel="Salvando..." /></Rodape>
    </form>
  );
}

export function UsuariosView({ initialUsuarios }: { initialUsuarios: Usuario[] }) {
  const [usuarios, setUsuarios] = useState(initialUsuarios);
  const [modal, setModal] = useState<{ type: "criar" } | { type: "editar"; usuario: Usuario } | null>(null);
  const [resetResult, setResetResult] = useState<{ senha: string; nome: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const aviso = useAvisoRapido();
  const confirmar = useConfirmar();

  function closeModal(refresh?: boolean) {
    setModal(null);
    if (refresh) window.location.reload();
  }

  async function handleToggle(u: Usuario) {
    if (u.ativo && !(await confirmar({ titulo: "Desativar usuário", texto: `${u.nome} deixará de conseguir entrar no sistema. Os dados dele continuam guardados e ele pode ser ativado de novo.`, confirmar: "Desativar", perigo: true }))) return;
    startTransition(async () => {
      const res = await toggleAtivoUsuario(u.id, !u.ativo);
      if (res?.error) {
        aviso.mostrar(`Erro: ${res.error}`, true);
      } else {
        setUsuarios((prev) => prev.map((x) => (x.id === u.id ? { ...x, ativo: !u.ativo } : x)));
        aviso.mostrar(u.ativo ? "Usuário desativado." : "Usuário ativado.");
      }
    });
  }

  async function handleReset(u: Usuario) {
    if (!(await confirmar({ titulo: "Redefinir senha", texto: `Uma nova senha temporária será criada para ${u.nome}. A senha atual deixa de funcionar.`, confirmar: "Redefinir senha" }))) return;
    startTransition(async () => {
      const res = await redefinirSenhaUsuario(u.id, u.email);
      if (res?.error) {
        aviso.mostrar(`Erro: ${res.error}`, true);
      } else {
        setResetResult({ senha: res.novaSenha ?? "Seibt@2026!", nome: u.nome });
      }
    });
  }

  const sorted = [...usuarios].sort((a, b) => (a.ativo === b.ativo ? 0 : a.ativo ? -1 : 1));
  const ativos = usuarios.filter((u) => u.ativo).length;

  function initials(u: Usuario) {
    if (u.iniciais_pdf) return u.iniciais_pdf.toUpperCase();
    return u.nome.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  }

  const Acoes = ({ u }: { u: Usuario }) => (
    <div className="flex flex-wrap gap-1.5 md:flex-nowrap">
      <button onClick={() => setModal({ type: "editar", usuario: u })} className={botaoPequeno}><Pencil className="h-3.5 w-3.5" aria-hidden /> Editar</button>
      <button onClick={() => handleToggle(u)} disabled={isPending} className={`${botaoPequeno} ${u.ativo ? "text-danger-text dark:text-red-300" : "text-success-text dark:text-green-300"}`}>
        <Power className="h-3.5 w-3.5" aria-hidden /> {u.ativo ? "Desativar" : "Ativar"}
      </button>
      <button onClick={() => handleReset(u)} disabled={isPending} className={botaoPequeno}><KeyRound className="h-3.5 w-3.5" aria-hidden /> Senha</button>
    </div>
  );
  const Avatar = ({ u }: { u: Usuario }) => (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-caption font-semibold text-foreground">{initials(u)}</span>
  );

  return (
    <div className={paginaCls}>
      {aviso.elemento}
      <CabecalhoPagina
        titulo="Usuários"
        descricao={`${ativos} ${ativos === 1 ? "ativo" : "ativos"} · ${usuarios.length} no total`}
        acoes={<button onClick={() => setModal({ type: "criar" })} className={botaoPrimario}><UserPlus className="h-4 w-4" aria-hidden /> Novo usuário</button>}
      />

      {resetResult && (
        <Aviso tipo="sucesso">
          <div className="flex items-start justify-between gap-3">
            <p>Senha de {resetResult.nome} redefinida. Nova senha temporária: <code className="rounded bg-card px-2 py-0.5 font-mono font-semibold">{resetResult.senha}</code></p>
            <button onClick={() => setResetResult(null)} aria-label="Fechar aviso" className="shrink-0"><X className="h-4 w-4" /></button>
          </div>
        </Aviso>
      )}

      {sorted.length === 0 ? (
        <EstadoVazio titulo="Nenhum usuário cadastrado" />
      ) : (
        <>
          <ul className={`${blocoCls} divide-y divide-border/70 md:hidden`}>
            {sorted.map((u) => (
              <li key={u.id} className={`flex flex-col gap-2 p-4 ${u.ativo ? "" : "opacity-60"}`}>
                <div className="flex items-center gap-3">
                  <Avatar u={u} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium text-foreground">{u.nome}</p>
                    <p className="truncate text-small text-muted-foreground">{u.email}</p>
                  </div>
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted-foreground">
                  <span>{perfilLabel(u.perfil)}</span>
                  <Marcador tom={u.ativo ? "positivo" : "neutro"}>{u.ativo ? "Ativo" : "Inativo"}</Marcador>
                  {u.pode_configurar && <span>Acessa Configurações</span>}
                </p>
                <Acoes u={u} />
              </li>
            ))}
          </ul>

          <div className={`${blocoCls} hidden overflow-x-auto md:block`}>
            <table className="w-full min-w-[860px] text-body">
              <thead>
                <tr>{["Usuário", "E-mail", "Perfil", "Configurações", "Situação", "Ações"].map((h) => <th key={h} className={cabecalhoTabela}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {sorted.map((u) => (
                  <tr key={u.id} className={`${linhaTabela} ${u.ativo ? "" : "opacity-60"}`}>
                    <td className="px-3 py-2.5"><div className="flex items-center gap-2.5"><Avatar u={u} /><span className="max-w-[14rem] truncate font-medium text-foreground" title={u.nome}>{u.nome}</span></div></td>
                    <td className="max-w-[14rem] truncate px-3 py-2.5 text-small text-muted-foreground" title={u.email}>{u.email}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-small text-foreground">{perfilLabel(u.perfil)}</td>
                    <td className="px-3 py-2.5 text-small text-muted-foreground">{u.pode_configurar ? "Sim" : "Não"}</td>
                    <td className="px-3 py-2.5"><Marcador tom={u.ativo ? "positivo" : "neutro"}>{u.ativo ? "Ativo" : "Inativo"}</Marcador></td>
                    <td className="px-3 py-2.5"><Acoes u={u} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {modal && (
        <Janela titulo={modal.type === "criar" ? "Novo usuário" : "Editar usuário"} aoFechar={() => closeModal()} largura="max-w-lg">
          {modal.type === "criar" && <CriarForm onClose={closeModal} />}
          {modal.type === "editar" && <EditarForm usuario={modal.usuario} onClose={closeModal} />}
        </Janela>
      )}
    </div>
  );
}
