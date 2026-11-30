"use server";

import { createClient } from "@/lib/supabase/server";
import { buscarParaSeletor } from "@/lib/clientes/carteira";

export interface ClienteOpcao {
  id: string;
  nome: string;
  razao_social: string;
  nome_fantasia: string | null;
  cnpj: string | null;
  cidade: string | null;
  estado: string | null;
  pais: string | null;
}

export type RespostaSeletor = { ok: true; itens: ClienteOpcao[]; total: number; temMais: boolean } | { ok: false; erro: string };

/** Busca de clientes para o seletor (toda a carteira que a pessoa pode ver), 10 por vez. */
export async function buscarClientesSeletor(texto: string, pagina: number): Promise<RespostaSeletor> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, erro: "Faça login para buscar clientes." };
  const termo = String(texto ?? "").trim().slice(0, 80);
  if (termo.length < 2) return { ok: true, itens: [], total: 0, temMais: false };
  try {
    return await buscarParaSeletor(supabase, termo, Number(pagina) || 1);
  } catch {
    return { ok: false, erro: "Não foi possível buscar os clientes. Tente novamente." };
  }
}
