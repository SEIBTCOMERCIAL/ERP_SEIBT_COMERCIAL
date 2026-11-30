import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Marcador, type TomMarcador } from "@/components/ui/marcador";
import { cabecalhoTabela, linhaTabela } from "@/components/ui/tabela-base";

export const dynamic = "force-dynamic";

interface AuditLog {
  id: string;
  usuario_nome: string | null;
  acao: string;
  entidade: string;
  entidade_id: string | null;
  entidade_referencia: string | null;
  dados: Record<string, unknown> | null;
  criado_em: string;
}


const ACAO_LABELS: Record<string, string> = {
  criar_usuario: "Criar usuário",
  editar_usuario: "Editar usuário",
  ativar_usuario: "Ativar usuário",
  desativar_usuario: "Desativar usuário",
  redefinir_senha: "Redefinir senha",
  atualizar_cambio: "Atualizar câmbio",
  criar_proposta: "Criar proposta",
  editar_proposta: "Editar proposta",
  arquivar_proposta: "Arquivar proposta",
  criar_cliente: "Criar cliente",
  editar_cliente: "Editar cliente",
};

function acaoLabel(acao: string) {
  return ACAO_LABELS[acao] ?? acao.replace(/_/g, " ");
}

function acaoTom(acao: string): TomMarcador {
  if (acao.startsWith("criar") || acao.startsWith("ativar")) return "positivo";
  if (acao.startsWith("deletar") || acao.startsWith("desativar") || acao.startsWith("arquivar")) return "negativo";
  if (acao.startsWith("editar") || acao.startsWith("atualizar") || acao.startsWith("redefinir")) return "atencao";
  return "neutro";
}

const dataHora = (iso: string) => ({
  data: new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "2-digit", timeZone: "America/Sao_Paulo" }),
  hora: new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }),
});

export default async function AuditoriaPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;

  const { data: { user } } = await supabase.auth.getUser();
  const { data: perfil } = await supabase
    .from("usuarios")
    .select("perfil, pode_configurar")
    .eq("id", user?.id ?? "")
    .single();

  if (!perfil || (perfil.perfil !== "admin" && !perfil.pode_configurar)) {
    return <div className="p-4 sm:p-6"><EstadoVazio icone={Lock} titulo="Acesso restrito a administradores" /></div>;
  }

  const { data: logs } = await supabase
    .from("audit_logs")
    .select("id, usuario_nome, acao, entidade, entidade_id, entidade_referencia, dados, criado_em")
    .order("criado_em", { ascending: false })
    .limit(200);

  const rows: AuditLog[] = logs ?? [];

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Auditoria</h1>
        <p className="mt-0.5 text-small text-muted-foreground">{rows.length} {rows.length === 1 ? "registro" : "registros"} · últimas 200 ações</p>
      </header>

      {rows.length === 0 ? (
        <EstadoVazio titulo="Nenhum registro de auditoria" />
      ) : (
        <>
          <ul className="divide-y divide-border/70 rounded-xl border border-border bg-card md:hidden">
            {rows.map((log) => {
              const { data, hora } = dataHora(log.criado_em);
              return (
                <li key={log.id} className="flex flex-col gap-1 p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <Marcador tom={acaoTom(log.acao)}><span className="text-small text-foreground">{acaoLabel(log.acao)}</span></Marcador>
                    <span className="shrink-0 text-caption text-muted-foreground">{data} {hora}</span>
                  </div>
                  <p className="text-small text-foreground">{log.usuario_nome ?? <span className="text-muted-foreground">Sistema</span>}</p>
                  <p className="truncate text-caption text-muted-foreground">{log.entidade}{log.entidade_referencia ? ` · ${log.entidade_referencia}` : ""}</p>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
            <table className="w-full min-w-[760px] text-body">
              <thead><tr>{["Data/hora", "Usuário", "Ação", "Entidade", "Referência"].map((h) => <th key={h} className={cabecalhoTabela}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((log) => {
                  const { data, hora } = dataHora(log.criado_em);
                  return (
                    <tr key={log.id} className={linhaTabela}>
                      <td className="whitespace-nowrap px-3 py-2.5 text-small text-muted-foreground">{data} <span className="text-caption">{hora}</span></td>
                      <td className="px-3 py-2.5 font-medium text-foreground">{log.usuario_nome ?? <span className="font-normal text-muted-foreground">Sistema</span>}</td>
                      <td className="px-3 py-2.5"><Marcador tom={acaoTom(log.acao)}><span className="text-small text-foreground">{acaoLabel(log.acao)}</span></Marcador></td>
                      <td className="px-3 py-2.5 text-small text-muted-foreground">{log.entidade}{log.entidade_id && <span className="font-mono text-caption"> · {log.entidade_id.slice(0, 8)}</span>}</td>
                      <td className="max-w-[18rem] truncate px-3 py-2.5 text-small text-foreground">{log.entidade_referencia ?? <span className="text-muted-foreground">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
