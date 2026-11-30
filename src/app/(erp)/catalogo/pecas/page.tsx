import { conectarBanco } from "@/lib/supabase/server";
import { carregarJogosNavalhas, carregarPecasCatalogo } from "@/lib/catalogo/dados";
import { CatalogoPecasView } from "@/components/catalogo/CatalogoPecasView";
import { carregarReferenciaCatalogo } from "@/lib/catalogo/referencia";

export const dynamic = "force-dynamic";

export default async function CatalogoPecasPage() {
  const supabase = conectarBanco();

  const [jogosNavalhas, { peneiras }, referencia] = await Promise.all([
    carregarJogosNavalhas(supabase),
    carregarPecasCatalogo(supabase),
    carregarReferenciaCatalogo(supabase),
  ]);

  return <CatalogoPecasView jogosNavalhas={jogosNavalhas} peneiras={peneiras} referencia={referencia} />;
}
