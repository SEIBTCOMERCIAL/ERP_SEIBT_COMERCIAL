import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { listarCarteira } from "@/lib/clientes/carteira";
import { lerFiltros, localizacao, montarQuery, rotuloDocumento } from "@/lib/clientes/filtros";
import { paraMaiusculas, semAcento } from "@/lib/texto/maiusculas";
import { CarteiraFiltros, MemoriaRolagem, TamanhoPagina } from "@/components/clientes/CarteiraFiltros";
import { Aviso } from "@/components/ui/aviso";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Marcador, type TomMarcador } from "@/components/ui/marcador";
import { botaoPrimario, botaoSecundario } from "@/components/ui/estilos";
import { cabecalhoTabela } from "@/components/ui/tabela-base";

export const metadata: Metadata = { title: "Clientes" };

const SITUACAO: Record<string, { rotulo: string; tom: TomMarcador }> = {
  ativo: { rotulo: "Ativo", tom: "positivo" }, prospect: { rotulo: "Prospect", tom: "atencao" }, inativo: { rotulo: "Inativo", tom: "neutro" },
};

function hojeSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function ultimoContato(data: string | null, hoje: string): string {
  if (!data) return "Sem registro";
  const dias = Math.round((Date.parse(`${hoje}T00:00:00Z`) - Date.parse(`${data.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
  if (dias <= 0) return "Hoje";
  if (dias === 1) return "Ontem";
  if (dias < 60) return `Há ${dias} dias`;
  return data.slice(0, 10).split("-").reverse().join("/");
}

/** Lista única, em maiúsculas e sem duplicar grafias diferentes do mesmo valor. */
function opcoes(valores: Array<string | null>): string[] {
  const mapa = new Map<string, string>();
  for (const v of valores) if (v && v.trim()) { const m = paraMaiusculas(v.trim()); mapa.set(semAcento(m), m); }
  return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export default async function ClientesPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const filtros = lerFiltros(searchParams);
  const query = montarQuery(filtros);

  const { data: { user } } = await supabase.auth.getUser();
  const [resposta, { count: acessiveis }, { data: locais }, { data: usuarios }, { data: reps }, { data: eu }] = await Promise.all([
    listarCarteira(supabase, filtros),
    supabase.from("clientes").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("clientes").select("estado, pais").is("deleted_at", null).limit(10000),
    supabase.from("usuarios").select("id, nome").eq("ativo", true).neq("perfil", "representante").order("nome"),
    supabase.from("representantes").select("id, nome").eq("ativo", true).order("nome"),
    user ? supabase.from("usuarios").select("perfil").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const podeCadastrar = eu?.perfil === "admin" || eu?.perfil === "vendedor_interno";
  const estados = opcoes((locais ?? []).map((l: { estado: string | null }) => l.estado));
  const paises = opcoes((locais ?? []).map((l: { pais: string | null }) => l.pais));
  const nomeUsuario = new Map<string, string>((usuarios ?? []).map((u: { id: string; nome: string }) => [u.id, u.nome]));
  const nomeRep = new Map<string, string>((reps ?? []).map((r: { id: string; nome: string }) => [r.id, r.nome]));
  const hoje = hojeSaoPaulo();

  const total = resposta.ok ? resposta.total : 0;
  const paginas = resposta.ok ? Math.max(1, Math.ceil(total / resposta.tamanho)) : 1;
  const inicio = resposta.ok && total ? (resposta.pagina - 1) * resposta.tamanho + 1 : 0;
  const fim = resposta.ok ? Math.min(resposta.pagina * resposta.tamanho, total) : 0;
  const linkPagina = (p: number) => `/clientes${montarQuery({ ...filtros, pagina: p })}`;
  const de = encodeURIComponent(query);

  return (
    <div className="flex min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <MemoriaRolagem chave={query} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Clientes <span className="ml-1 text-small font-normal text-muted-foreground">{acessiveis ?? 0} cadastros</span>
        </h1>
        {podeCadastrar && <Link href="/clientes/novo" className={botaoPrimario}><Plus className="h-4 w-4" aria-hidden />Novo cliente</Link>}
      </header>

      <CarteiraFiltros filtros={filtros} estados={estados} paises={paises} responsaveis={(usuarios ?? []) as Array<{ id: string; nome: string }>}
        representantes={(reps ?? []) as Array<{ id: string; nome: string }>} indicadoresDisponiveis={resposta.ok ? resposta.indicadoresDisponiveis : true} />

      {!resposta.ok ? <Aviso>{resposta.erro}</Aviso> : (
        <>
          <p className="text-small text-muted-foreground" aria-live="polite">
            {total ? `Exibindo ${inicio}–${fim} de ${total} ${total === 1 ? "cliente" : "clientes"}` : "Nenhum cliente encontrado"}
          </p>

          {resposta.itens.length === 0 ? (
            <EstadoVazio icone={Users} titulo="Nenhum cliente com estes filtros" texto="Revise a busca ou limpe os filtros para ver toda a carteira." />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[900px] text-body" aria-label="Clientes encontrados">
                <thead>
                  <tr>
                    <th scope="col" className={`${cabecalhoTabela} pl-4`}>Empresa / identificação</th>
                    <th scope="col" className={cabecalhoTabela}>Localização</th>
                    <th scope="col" className={cabecalhoTabela}>Responsável</th>
                    <th scope="col" className={`${cabecalhoTabela} text-right`}>Propostas abertas</th>
                    <th scope="col" className={cabecalhoTabela}>Último contato</th>
                    <th scope="col" className={cabecalhoTabela}>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {resposta.itens.map((c) => {
                    const nome = paraMaiusculas(c.nome);
                    const razao = paraMaiusculas(c.razao_social ?? "");
                    const doc = rotuloDocumento(c.cnpj, c.pais);
                    const sit = SITUACAO[c.status] ?? { rotulo: c.status, tom: "neutro" as TomMarcador };
                    const responsavel = (c.responsavel_id && nomeUsuario.get(c.responsavel_id)) || null;
                    const representante = (c.representante_id && nomeRep.get(c.representante_id)) || null;
                    return (
                      <tr key={c.id} className="border-t border-border/70 align-top hover:bg-muted/40">
                        <td className="max-w-[24rem] py-3 pl-4 pr-3">
                          <Link href={`/clientes/${c.id}?de=${de}`} data-cliente className="block break-words font-medium text-foreground hover:text-seibt-blue hover:underline">{nome}</Link>
                          <span className="mt-0.5 block text-caption text-muted-foreground">
                            {[doc, razao && razao !== nome ? razao : null].filter(Boolean).join(" · ") || "Sem documento"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-small text-foreground">{paraMaiusculas(localizacao(c))}</td>
                        <td className="px-3 py-3 text-small">
                          <span className="block text-foreground">{responsavel ?? <span className="text-muted-foreground">Sem responsável</span>}</span>
                          {representante && <span className="block text-caption text-muted-foreground">Rep.: {representante}</span>}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{c.propostas_abertas ? c.propostas_abertas : <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-3 py-3 text-small">
                          <span className="block text-foreground">{ultimoContato(c.ultimo_contato, hoje)}</span>
                          {c.retorno_atrasado && <span className="block text-caption font-medium text-amber-700 dark:text-amber-300">Retorno atrasado</span>}
                        </td>
                        <td className="px-3 py-3"><Marcador tom={sit.tom}>{sit.rotulo}</Marcador></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <TamanhoPagina filtros={filtros} />
            {paginas > 1 && (
              <nav aria-label="Páginas" className="flex items-center gap-2 text-small text-muted-foreground">
                {resposta.pagina > 1
                  ? <Link href={linkPagina(resposta.pagina - 1)} scroll={false} className={botaoSecundario} aria-label="Página anterior"><ChevronLeft className="h-4 w-4" aria-hidden /></Link>
                  : <span className={`${botaoSecundario} opacity-40`} aria-hidden><ChevronLeft className="h-4 w-4" /></span>}
                <span>Página {resposta.pagina} de {paginas}</span>
                {resposta.pagina < paginas
                  ? <Link href={linkPagina(resposta.pagina + 1)} scroll={false} className={botaoSecundario} aria-label="Próxima página"><ChevronRight className="h-4 w-4" aria-hidden /></Link>
                  : <span className={`${botaoSecundario} opacity-40`} aria-hidden><ChevronRight className="h-4 w-4" /></span>}
              </nav>
            )}
          </div>
        </>
      )}
    </div>
  );
}
