import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { carregarPropostasPrincipais, carregarRepresentantes } from "@/lib/propostas/crm-servidor";
import { clientesRecentes } from "@/lib/clientes/carteira";
import { GerarNumeroForm } from "@/components/propostas/GerarNumeroForm";
import type { ClienteOpcao } from "@/app/actions/clientes-busca";

export const metadata: Metadata = { title: "Gerar número de proposta" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function GerarNumeroPage({ searchParams }: { searchParams: { cliente_id?: string } }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const { data: { user } } = await supabase.auth.getUser();
  const idInicial = UUID.test(searchParams.cliente_id ?? "") ? searchParams.cliente_id! : null;
  const [recentes, inicialRes, propostasPrincipais, representantes] = await Promise.all([
    user ? clientesRecentes(supabase, user.id) : Promise.resolve([]),
    idInicial ? supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj, cidade, estado, pais").eq("id", idInicial).is("deleted_at", null).maybeSingle() : Promise.resolve({ data: null }),
    carregarPropostasPrincipais(supabase),
    carregarRepresentantes(supabase),
  ]);
  const ini = inicialRes.data;
  const clienteInicial: ClienteOpcao | null = ini ? { ...ini, nome: (ini.nome_fantasia ?? "").trim() || ini.razao_social } : null;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <nav aria-label="Navegação" className="flex items-center gap-2 text-caption text-muted-foreground">
        <Link href="/propostas" className="text-seibt-blue hover:underline">Propostas</Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <span className="font-medium text-foreground">Gerar número</span>
      </nav>
      <div className="mx-auto w-full max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Gerar número de proposta</h1>
        <p className="mt-0.5 text-small text-muted-foreground">Selecione o cliente e informe a origem da oportunidade. O número é reservado e o cartão entra no funil.</p>
      </div>
      <GerarNumeroForm recentes={recentes as ClienteOpcao[]} clienteInicial={clienteInicial} propostasPrincipais={propostasPrincipais} representantes={representantes} />
    </div>
  );
}
