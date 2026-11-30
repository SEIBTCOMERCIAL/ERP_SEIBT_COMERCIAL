import { conectarBanco } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function PATCH(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const supabase = conectarBanco();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Não autorizado" }, { status: 401 });

  await supabase
    .from("notificacoes")
    .update({ lida: true })
    .eq("id", params.id)
    .eq("usuario_id", user.id);

  return Response.json({ ok: true });
}
