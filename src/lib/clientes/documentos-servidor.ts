// Links temporários dos documentos do cliente. Só para código de servidor (páginas), depois que a página
// já leu os documentos com as regras de acesso do usuário: nunca expor como ação.
import { createAdminClient } from "@/lib/supabase/admin";

export async function gerarLinksDocumentosCliente(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await createAdminClient().storage.from("cliente-documentos").createSignedUrls(paths, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]));
}
