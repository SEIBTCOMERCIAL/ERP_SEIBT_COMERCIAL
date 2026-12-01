import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { NovoClienteForm } from "@/components/clientes/NovoClienteForm";

export const metadata: Metadata = { title: "Novo Cliente" };

export default async function NovoClientePage() {
  const supabase = createClient();

  const [{ data: vendedores }, { data: representantes }] = await Promise.all([
    supabase
      .from("usuarios")
      .select("id, nome")
      .in("perfil", ["admin", "vendedor_interno"])
      .eq("ativo", true)
      .is("deleted_at", null)
      .order("nome"),
    supabase
      .from("representantes")
      .select("id, nome, tipo")
      .eq("ativo", true)
      .order("nome"),
  ]);

  return (
    <div className="flex min-w-0 flex-col">
      <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6">
        <nav aria-label="Caminho" className="flex items-center gap-1.5 text-small text-muted-foreground">
          <Link href="/clientes" className="text-seibt-blue hover:underline">Clientes</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="text-foreground">Novo cliente</span>
        </nav>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Novo cliente</h1>
      </div>
      <NovoClienteForm vendedores={vendedores ?? []} representantes={representantes ?? []} />
    </div>
  );
}
