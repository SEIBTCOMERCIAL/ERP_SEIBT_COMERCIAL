import { Lock } from "lucide-react";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { podeConfigurar } from "@/lib/permissoes";
import { conectarBanco } from "@/lib/supabase/server";
import { UsuariosView } from "@/components/usuarios/UsuariosView";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function UsuariosPage() {
  const admin = createAdminClient();
  const supabase = conectarBanco();

  const { data: { user } } = await supabase.auth.getUser();

  const { data: perfil } = await supabase
    .from("usuarios")
    .select("perfil, pode_configurar")
    .eq("id", user?.id ?? "")
    .single();

  if (!podeConfigurar(perfil)) {
    return <div className="p-4 sm:p-6"><EstadoVazio icone={Lock} titulo="Acesso restrito a administradores" /></div>;
  }

  void admin; // admin client available for future server actions

  const { data: usuarios } = await supabase
    .from("usuarios")
    .select("id, nome, email, perfil, pode_configurar, iniciais_pdf, ativo, paginas_visiveis")
    .order("nome");

  return <UsuariosView initialUsuarios={usuarios ?? []} />;
}
