"use server";

import { createClient } from "@/lib/supabase/server";
import { sanitizarBusca } from "@/lib/produtos/regras";

export interface ResultadoBusca {
  grupo: "Clientes" | "Propostas" | "Produtos";
  id: string;
  titulo: string;
  detalhe: string | null;
  href: string;
}

/** Busca do topo: clientes, propostas e produtos. Usa a sessão de quem busca, então só aparece o que a pessoa pode ver. */
export async function buscaGlobal(texto: string): Promise<{ ok: true; itens: ResultadoBusca[] } | { ok: false; erro: string }> {
  const termo = sanitizarBusca(String(texto ?? ""));
  if (termo.length < 2) return { ok: true, itens: [] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, erro: "Faça login para buscar." };
  const like = `%${termo}%`;

  const [clientes, propostas, produtos] = await Promise.all([
    supabase.from("clientes").select("id, razao_social, nome_fantasia").is("deleted_at", null)
      .or(`razao_social.ilike.${like},nome_fantasia.ilike.${like}`).order("razao_social").limit(5),
    supabase.from("propostas").select("id, numero_completo, contato_nome").is("deleted_at", null)
      .or(`numero_completo.ilike.${like},contato_nome.ilike.${like}`).order("criado_em", { ascending: false }).limit(5),
    supabase.from("produtos").select("id, codigo, descricao, categoria, linha_id").is("deleted_at", null)
      .or(`codigo.ilike.${like},descricao.ilike.${like}`).order("codigo").limit(6),
  ]);
  if (clientes.error && propostas.error && produtos.error) return { ok: false, erro: "Não foi possível buscar. Tente novamente." };

  const itens: ResultadoBusca[] = [];
  for (const c of clientes.data ?? []) itens.push({ grupo: "Clientes", id: c.id, titulo: c.razao_social, detalhe: c.nome_fantasia ?? null, href: `/clientes/${c.id}` });
  for (const p of propostas.data ?? []) itens.push({ grupo: "Propostas", id: p.id, titulo: p.numero_completo, detalhe: p.contato_nome ?? null, href: `/propostas/${p.id}` });
  for (const p of produtos.data ?? []) {
    const maquina = p.categoria === "maquina" && p.linha_id;
    itens.push({
      grupo: "Produtos", id: p.id, titulo: p.codigo, detalhe: p.descricao ? String(p.descricao).slice(0, 80) : null,
      href: maquina ? `/produtos/linhas/${p.linha_id}/${p.id}` : `/produtos?aba=pecas&q=${encodeURIComponent(p.codigo)}`,
    });
  }
  return { ok: true, itens };
}
