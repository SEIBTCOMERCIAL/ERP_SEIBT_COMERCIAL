import type { Metadata } from "next";
import { carregarPropostasPrincipais } from "@/lib/propostas/crm-servidor";
import { conectarBanco } from "@/lib/supabase/server";
import { NovaPropostaForm } from "@/components/propostas/NovaPropostaForm";
import { clientesRecentes } from "@/lib/clientes/carteira";
import type { ClienteOpcao } from "@/app/actions/clientes-busca";

export const metadata: Metadata = { title: "Nova Proposta" };

export default async function NovaPropostaPage({
  searchParams,
}: {
  searchParams: { cliente_id?: string };
}) {
  const supabase = conectarBanco();

  const { data: { user } } = await supabase.auth.getUser();

  // Cliente: busca em toda a carteira que a pessoa pode ver (qualquer situação, inclusive prospect), como em "Gerar número".
  const idInicial = searchParams.cliente_id && /^[0-9a-f-]{36}$/i.test(searchParams.cliente_id) ? searchParams.cliente_id : null;
  const [recentes, { data: inicialR }, { data: vendedoresR }, { data: representantesR }, { data: etapasR }, propostasPrincipaisR] =
    await Promise.all([
      user ? clientesRecentes(supabase, user.id) : Promise.resolve([]),
      idInicial
        ? supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj, cidade, estado, pais").eq("id", idInicial).is("deleted_at", null).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("usuarios")
        .select("id, nome")
        .in("perfil", ["admin", "vendedor_interno", "representante"])
        .eq("ativo", true)
        .order("nome"),
      supabase
        .from("representantes")
        .select("id, nome")
        .eq("ativo", true)
        .order("nome"),
      supabase
        .from("etapas_funil")
        .select("id, nome, cor, ordem")
        .eq("ativo", true)
        .order("ordem"),
      carregarPropostasPrincipais(supabase),
    ]);

  const inicial = inicialR ? { ...(inicialR as Omit<ClienteOpcao, "nome">), nome: ((inicialR as ClienteOpcao).nome_fantasia ?? "").trim() || (inicialR as ClienteOpcao).razao_social } : null;
  const vendedores     = (vendedoresR ?? [])      as Array<{ id: string; nome: string }>;
  const representantes = (representantesR ?? [])  as Array<{ id: string; nome: string }>;
  const etapas         = (etapasR ?? [])          as Array<{ id: string; nome: string; cor: string; ordem: number }>;
  const principais = propostasPrincipaisR as Array<{ id: string; numero_completo: string; cliente_id: string | null }>;
  const idsClientes = Array.from(new Set(principais.map((p) => p.cliente_id).filter((v): v is string => Boolean(v))));
  const { data: nomesR } = idsClientes.length ? await supabase.from("clientes").select("id, razao_social").in("id", idsClientes) : { data: [] };
  const clienteNomeMap = new Map(((nomesR ?? []) as Array<{ id: string; razao_social: string }>).map((cliente) => [cliente.id, cliente.razao_social]));
  const propostasPrincipais = principais.map((proposta) => ({
    ...proposta,
    cliente_nome: proposta.cliente_id ? clienteNomeMap.get(proposta.cliente_id) ?? "Sem cliente" : "Sem cliente",
  }));

  return (
    <NovaPropostaForm
      recentes={recentes}
      clienteInicial={inicial}
      vendedores={vendedores}
      representantes={representantes}
      etapas={etapas}
      usuarioId={user?.id ?? ""}
      propostasPrincipais={propostasPrincipais}
    />
  );
}
