// Carteira de clientes no servidor: busca, filtros, ordenação e paginação feitos no banco.
// Usa sempre a sessão de quem consulta: as regras de acesso do banco valem para a lista, as contagens e os recentes.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Banco } from "@/lib/supabase/tipos";
import { emPartes } from "@/lib/propostas/alertas";
import { termosDeBusca, type FiltrosCarteira } from "./filtros";

export interface ClienteCarteira {
  id: string;
  nome: string;
  razao_social: string;
  nome_fantasia: string | null;
  cnpj: string | null;
  cidade: string | null;
  estado: string | null;
  pais: string | null;
  status: string;
  responsavel_id: string | null;
  representante_id: string | null;
  propostas_abertas: number | null;
  ultimo_contato: string | null;
  retorno_atrasado: boolean;
}

export type RespostaCarteira =
  | { ok: true; itens: ClienteCarteira[]; total: number; pagina: number; tamanho: number; indicadoresDisponiveis: boolean }
  | { ok: false; erro: string };

const CAMPOS_VISAO = "id, razao_social, nome_fantasia, cnpj, cidade, estado, pais, status, responsavel_id, representante_id, nome_exibicao, propostas_abertas, ultimo_contato, retorno_atrasado";
const CAMPOS_TABELA = "id, razao_social, nome_fantasia, cnpj, cidade, estado, pais, status, responsavel_id, representante_id";

const visaoAusente = (e: any) => /clientes_carteira|PGRST205|42P01|schema cache|does not exist/i.test(`${e?.code ?? ""} ${e?.message ?? ""}`);

function aplicarFiltros(q: any, f: FiltrosCarteira, visao: boolean) {
  for (const t of termosDeBusca(f.q)) {
    if (visao) q = q.or(t.digitos.length >= 3 ? `busca.ilike.%${t.texto}%,cnpj_digitos.ilike.%${t.digitos}%` : `busca.ilike.%${t.texto}%`);
    else q = q.or(["razao_social", "nome_fantasia", "cnpj", "cidade", "estado", "pais"].map((c) => `${c}.ilike.%${t.texto}%`).join(","));
  }
  if (f.estado) q = q.ilike("estado", f.estado.replace(/[%_]/g, ""));
  if (f.pais) q = q.ilike("pais", f.pais.replace(/[%_]/g, ""));
  if (f.responsavel) q = q.eq("responsavel_id", f.responsavel);
  if (f.representante) q = q.eq("representante_id", f.representante);
  if (f.situacao) q = q.eq("status", f.situacao);
  if (visao && f.abertas) q = q.gt("propostas_abertas", 0);
  if (visao && f.atrasado) q = q.eq("retorno_atrasado", true);
  return q;
}

function ordenar(q: any, f: FiltrosCarteira, visao: boolean) {
  if (visao) {
    if (f.ordem === "cidade") q = q.order("cidade", { ascending: true, nullsFirst: false });
    if (f.ordem === "contato") q = q.order("ultimo_contato", { ascending: false, nullsFirst: false });
    if (f.ordem === "abertas") q = q.order("propostas_abertas", { ascending: false });
    return q.order("ordem_nome", { ascending: true }).order("id", { ascending: true });
  }
  if (f.ordem === "cidade") q = q.order("cidade", { ascending: true, nullsFirst: false });
  return q.order("razao_social", { ascending: true }).order("id", { ascending: true });
}

/** Indicadores só para as linhas da página, em lotes (nunca uma consulta por linha). Usado enquanto a visão não existe. */
async function indicadoresDaPagina(supabase: Banco, ids: string[]) {
  const abertas = new Map<string, number>();
  const ultimo = new Map<string, string>();
  if (!ids.length) return { abertas, ultimo };
  const STATUS = ["rascunho", "elaboracao", "aguardando_precificacao", "enviada", "em_negociacao", "stand_by"];
  const { data: propostas } = await supabase.from("propostas").select("id, cliente_id, status").in("cliente_id", ids).is("deleted_at", null).limit(5000);
  const doCliente = new Map<string, string>();
  for (const p of propostas ?? []) {
    doCliente.set(p.id, p.cliente_id);
    if (STATUS.includes(p.status)) abertas.set(p.cliente_id, (abertas.get(p.cliente_id) ?? 0) + 1);
  }
  for (const parte of emPartes(Array.from(doCliente.keys()), 150)) {
    const { data } = await supabase.from("followups").select("proposta_id, data_contato").in("proposta_id", parte).limit(5000);
    for (const f of data ?? []) {
      const c = doCliente.get(f.proposta_id);
      if (c && (!ultimo.get(c) || f.data_contato > ultimo.get(c)!)) ultimo.set(c, f.data_contato);
    }
  }
  return { abertas, ultimo };
}

export async function listarCarteira(supabase: Banco, f: FiltrosCarteira): Promise<RespostaCarteira> {
  const de = (f.pagina - 1) * f.tamanho;
  const ate = de + f.tamanho - 1;

  let q = aplicarFiltros(supabase.from("clientes_carteira").select(CAMPOS_VISAO, { count: "exact" }), f, true);
  let r = await ordenar(q, f, true).range(de, ate);
  if (!r.error) {
    const itens: ClienteCarteira[] = (r.data ?? []).map((c: any) => ({
      ...c, nome: c.nome_exibicao ?? c.razao_social, propostas_abertas: Number(c.propostas_abertas ?? 0), retorno_atrasado: Boolean(c.retorno_atrasado),
    }));
    return { ok: true, itens, total: r.count ?? itens.length, pagina: f.pagina, tamanho: f.tamanho, indicadoresDisponiveis: true };
  }
  if (!visaoAusente(r.error)) return { ok: false, erro: "Não foi possível carregar os clientes. Tente novamente." };

  // Sem a atualização do banco (arquivo 036): lista direto da tabela, com indicadores calculados só para a página.
  q = aplicarFiltros(supabase.from("clientes").select(CAMPOS_TABELA, { count: "exact" }).is("deleted_at", null), f, false);
  r = await ordenar(q, f, false).range(de, ate);
  if (r.error) return { ok: false, erro: "Não foi possível carregar os clientes. Tente novamente." };
  const base = (r.data ?? []) as any[];
  const { abertas, ultimo } = await indicadoresDaPagina(supabase, base.map((c) => c.id));
  const itens: ClienteCarteira[] = base.map((c) => ({
    ...c, nome: (c.nome_fantasia ?? "").trim() || c.razao_social,
    propostas_abertas: abertas.get(c.id) ?? 0, ultimo_contato: ultimo.get(c.id) ?? null, retorno_atrasado: false,
  }));
  return { ok: true, itens, total: r.count ?? itens.length, pagina: f.pagina, tamanho: f.tamanho, indicadoresDisponiveis: false };
}

/** Busca do seletor de clientes (gerador de número): 10 por vez, mesma regra de busca e acesso da carteira. */
export async function buscarParaSeletor(supabase: Banco, texto: string, pagina: number) {
  const tamanho = 10;
  const filtros: FiltrosCarteira = { q: texto, estado: "", pais: "", responsavel: "", representante: "", situacao: "", abertas: false, atrasado: false, ordem: "nome", pagina: Math.max(1, pagina), tamanho: 25 };
  const de = (filtros.pagina - 1) * tamanho;
  let r = await ordenar(aplicarFiltros(supabase.from("clientes_carteira").select("id, razao_social, nome_fantasia, cnpj, cidade, estado, pais, nome_exibicao", { count: "exact" }), filtros, true), filtros, true).range(de, de + tamanho - 1);
  if (r.error && visaoAusente(r.error)) {
    r = await ordenar(aplicarFiltros(supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj, cidade, estado, pais", { count: "exact" }).is("deleted_at", null), filtros, false), filtros, false).range(de, de + tamanho - 1);
  }
  if (r.error) return { ok: false as const, erro: "Não foi possível buscar os clientes. Tente novamente." };
  const itens = (r.data ?? []).map((c: any) => ({ ...c, nome: c.nome_exibicao ?? ((c.nome_fantasia ?? "").trim() || c.razao_social) }));
  return { ok: true as const, itens, total: r.count ?? itens.length, temMais: de + itens.length < (r.count ?? 0) };
}

/** Até cinco clientes usados recentemente por quem está logado (propostas de que é responsável, mais recentes primeiro). */
export async function clientesRecentes(supabase: Banco, usuarioId: string) {
  const { data } = await supabase.from("propostas").select("cliente_id, criado_em")
    .eq("responsavel_id", usuarioId).not("cliente_id", "is", null).is("deleted_at", null)
    .order("criado_em", { ascending: false }).limit(60);
  const ids: string[] = [];
  for (const p of data ?? []) if (!ids.includes(p.cliente_id)) ids.push(p.cliente_id);
  const top = ids.slice(0, 5);
  if (!top.length) return [];
  const { data: clientes } = await supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj, cidade, estado, pais").in("id", top).is("deleted_at", null);
  const mapa = new Map<string, any>((clientes ?? []).map((c: any) => [c.id, c]));
  return top.map((id) => mapa.get(id)).filter(Boolean).map((c: any) => ({ ...c, nome: (c.nome_fantasia ?? "").trim() || c.razao_social }));
}
