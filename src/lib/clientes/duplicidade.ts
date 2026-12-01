// Duplicidade de cliente pela identificação fiscal (somente servidor).
// Primeiro procura entre os clientes que o usuário pode ver; se não achar, pergunta ao banco só se existe
// (sem receber nenhum dado), para não revelar clientes de outras carteiras.
import type { Banco } from "@/lib/supabase/tipos";
import { cnpjValido, formatarCnpj } from "./importar-pdf";

export type Duplicidade =
  | { situacao: "livre" }
  | { situacao: "existe"; cliente: { id: string; nome: string } }
  | { situacao: "existe_sem_acesso" }
  | { situacao: "nao_verificado" };

const digitos = (t: string) => t.replace(/\D/g, "");

export async function verificarDuplicidade(supabase: Banco, documento: string | null | undefined): Promise<Duplicidade> {
  const doc = (documento ?? "").trim();
  if (!doc) return { situacao: "livre" };
  const d = digitos(doc);
  const ehCnpj = d.length === 14;
  if (ehCnpj && !cnpjValido(d)) return { situacao: "livre" }; // inválido: a validação do campo avisa

  // Formas em que o mesmo CNPJ pode estar gravado (com ou sem máscara).
  const formas = ehCnpj ? Array.from(new Set([d, formatarCnpj(d), doc])) : [doc, doc.toUpperCase()];
  const { data: visiveis, error } = await supabase.from("clientes")
    .select("id, razao_social, nome_fantasia").in("cnpj", formas).is("deleted_at", null).limit(1);
  if (!error && visiveis?.length) {
    const c = visiveis[0] as { id: string; razao_social: string; nome_fantasia: string | null };
    return { situacao: "existe", cliente: { id: c.id, nome: (c.nome_fantasia ?? "").trim() || c.razao_social } };
  }
  // Cadastros antigos podem ter outra pontuação: confere também pelos dígitos na carteira (arquivo 036).
  if (ehCnpj) {
    const { data: porDigitos, error: e2 } = await supabase.from("clientes_carteira").select("id, nome_exibicao").eq("cnpj_digitos", d).limit(1);
    if (!e2 && porDigitos?.length) {
      const c = porDigitos[0] as { id: string; nome_exibicao: string };
      return { situacao: "existe", cliente: { id: c.id, nome: c.nome_exibicao } };
    }
  }
  const { data: existe, error: e3 } = await supabase.rpc("cliente_documento_existe", { p_documento: doc });
  if (e3) return { situacao: "nao_verificado" };
  return existe ? { situacao: "existe_sem_acesso" } : { situacao: "livre" };
}

export function mensagemDuplicidade(d: Duplicidade): string | null {
  if (d.situacao === "existe") return `Já existe um cliente com este CNPJ: ${d.cliente.nome}. Abra o cadastro existente em vez de criar outro.`;
  if (d.situacao === "existe_sem_acesso") return "Já existe um cliente com este CNPJ em outra carteira. Fale com o administrador para ter acesso a ele.";
  return null;
}
