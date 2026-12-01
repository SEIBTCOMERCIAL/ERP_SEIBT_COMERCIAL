"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, conectarBanco } from "@/lib/supabase/server";
import { z } from "zod";
import { maiusculasNosCampos } from "@/lib/texto/maiusculas";
import { mensagemDuplicidade, verificarDuplicidade } from "@/lib/clientes/duplicidade";
import { enderecoEmUmaLinha } from "@/lib/clientes/importar-pdf";
import { registrarAuditoria } from "./auditoria";

const texto = z.string().optional();

const clienteSchema = z.object({
  razao_social:     z.string().trim().min(2, "Razão social obrigatória"),
  nome_fantasia:    texto,
  cnpj:             texto,
  inscricao_estadual: texto,
  segmento:         z.enum(["transformador", "reciclador", "industria", "outro"]),
  porte:            z.enum(["pequeno", "medio", "grande"]),
  status:           z.enum(["prospect", "ativo", "inativo"]),
  pais:             z.string().default("Brasil"),
  estado:           texto,
  cidade:           texto,
  cep:              texto,
  logradouro:       texto,
  numero:           texto,
  complemento:      texto,
  bairro:           texto,
  endereco:         texto,
  telefones:        texto,
  email:            z.string().trim().email("E-mail inválido").optional().or(z.literal("")),
  site:             texto,
  responsavel_id:   z.string().uuid().optional().nullable(),
  representante_id: z.string().uuid().optional().nullable(),
  // Contato principal
  contato_nome:     texto,
  contato_cargo:    texto,
  contato_tratamento: z.enum(["sr", "sra", "dr", "dra"]).optional().nullable(),
  contato_telefone: texto,
  contato_email:    z.string().email("E-mail inválido").optional().or(z.literal("")),
  contato_whatsapp: texto,
});

export type ClienteFormData = z.infer<typeof clienteSchema>;
export type ClienteFormState = {
  errors?: Partial<Record<keyof ClienteFormData, string[]>>;
  message?: string;
  /** Cliente já existente com o mesmo documento (só quando o usuário pode vê-lo). */
  existente?: { id: string; nome: string };
  /** Cliente criado (quando a tela ainda precisa guardar o PDF antes de abrir a ficha). */
  criadoId?: string;
  /** Algo foi salvo de forma parcial (ex.: banco sem os campos novos). */
  aviso?: string;
};

const CAMPOS_NOVOS = ["inscricao_estadual", "cep", "logradouro", "numero", "complemento", "bairro", "telefones", "email", "site"] as const;
const faltaColuna = (e: { code?: string; message?: string }) => e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|schema cache/i.test(e.message ?? "");

export async function criarCliente(
  _prevState: ClienteFormState,
  formData: FormData
): Promise<ClienteFormState> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Não autorizado" };

  const ler = (c: string) => {
    const v = formData.get(c);
    return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
  };
  const raw = {
    razao_social:       formData.get("razao_social"),
    nome_fantasia:      ler("nome_fantasia"),
    cnpj:               ler("cnpj"),
    inscricao_estadual: ler("inscricao_estadual"),
    segmento:           formData.get("segmento"),
    porte:              formData.get("porte"),
    status:             formData.get("status"),
    pais:               ler("pais") || "Brasil",
    estado:             ler("estado"),
    cidade:             ler("cidade"),
    cep:                ler("cep"),
    logradouro:         ler("logradouro"),
    numero:             ler("numero"),
    complemento:        ler("complemento"),
    bairro:             ler("bairro"),
    endereco:           ler("endereco"),
    telefones:          ler("telefones"),
    email:              ler("email"),
    site:               ler("site"),
    responsavel_id:     ler("responsavel_id") || null,
    representante_id:   ler("representante_id") || null,
    contato_nome:       ler("contato_nome"),
    contato_cargo:      ler("contato_cargo"),
    contato_tratamento: ler("contato_tratamento") || null,
    contato_telefone:   ler("contato_telefone"),
    contato_email:      ler("contato_email"),
    contato_whatsapp:   ler("contato_whatsapp"),
  };

  const parsed = clienteSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  // Textos de negócio sempre em MAIÚSCULAS (e-mail, site, telefones, CEP e documentos ficam como digitados).
  const d = maiusculasNosCampos(parsed.data, ["razao_social", "nome_fantasia", "pais", "estado", "cidade", "logradouro", "numero", "complemento", "bairro", "endereco", "contato_nome", "contato_cargo"]);
  const email = d.email ? d.email.toLowerCase() : undefined;
  const site = d.site ? d.site.toLowerCase() : undefined;

  const sb = conectarBanco();

  // Mesmo documento já cadastrado: não cria duplicata nem revela clientes de outras carteiras.
  const dup = await verificarDuplicidade(sb, d.cnpj);
  if (dup.situacao === "existe") return { message: mensagemDuplicidade(dup) ?? undefined, existente: dup.cliente };
  if (dup.situacao === "existe_sem_acesso") return { message: mensagemDuplicidade(dup) ?? undefined };

  const endereco = enderecoEmUmaLinha(d) || d.endereco || null;
  const base = {
    razao_social:     d.razao_social,
    nome_fantasia:    d.nome_fantasia || null,
    cnpj:             d.cnpj || null,
    segmento:         d.segmento,
    porte:            d.porte,
    status:           d.status,
    pais:             d.pais,
    estado:           d.estado || null,
    cidade:           d.cidade || null,
    endereco,
    responsavel_id:   d.responsavel_id || null,
    representante_id: d.representante_id || null,
    criado_por:       user.id,
  };
  const novos = { inscricao_estadual: d.inscricao_estadual || null, cep: d.cep || null, logradouro: d.logradouro || null, numero: d.numero || null,
    complemento: d.complemento || null, bairro: d.bairro || null, telefones: d.telefones || null, email: email || null, site: site || null };

  let aviso: string | undefined;
  let { data: cliente, error } = await sb.from("clientes").insert({ ...base, ...novos }).select("id").single();
  if (error && faltaColuna(error)) {
    // Banco sem o arquivo 037: grava o essencial e avisa o que ficou de fora (CEP vai junto do endereço).
    const perdidos = CAMPOS_NOVOS.filter((c) => novos[c] && !["logradouro", "numero", "complemento", "bairro"].includes(c));
    ({ data: cliente, error } = await sb.from("clientes").insert({ ...base, endereco: [endereco, novos.cep ? `CEP ${novos.cep}` : null].filter(Boolean).join(" - ") || null }).select("id").single());
    if (!error && perdidos.length) aviso = `Cliente salvo, mas ${perdidos.length === 1 ? "um campo não foi guardado" : "alguns campos não foram guardados"} (inscrição estadual, telefones, e-mail ou site) porque o banco de dados ainda não foi atualizado (arquivo 037).`;
  }

  if (error || !cliente) {
    if (error?.code === "23505") {
      return { message: "Já existe um cliente com este CNPJ." };
    }
    return { message: "Erro ao salvar cliente. Tente novamente." };
  }

  // Cria contato principal se informado
  if (d.contato_nome) {
    await sb.from("contatos_cliente").insert({
      cliente_id:  cliente.id,
      nome:        d.contato_nome,
      cargo:       d.contato_cargo || null,
      tratamento:  d.contato_tratamento || null,
      telefone:    d.contato_telefone || null,
      email:       d.contato_email || null,
      whatsapp:    d.contato_whatsapp || null,
      principal:   true,
    });
  }

  revalidatePath("/clientes");
  // A tela ainda vai guardar o PDF da ficha: devolve o cliente criado em vez de abrir a ficha.
  if (formData.get("retornar_id") === "1") return { criadoId: cliente.id as string, aviso };
  if (aviso) return { criadoId: cliente.id as string, aviso };
  redirect(`/clientes/${cliente.id}`);
}

export async function atualizarStatusCliente(
  clienteId: string,
  novoStatus: "prospect" | "ativo" | "inativo"
) {
  const supabase = conectarBanco();
  const { error } = await supabase
    .from("clientes")
    .update({ status: novoStatus })
    .eq("id", clienteId);

  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${clienteId}`);
  revalidatePath("/clientes");
}

/**
 * Somente administrador. O cliente sai das listas, buscas e seletores, mas os dados ficam guardados no banco.
 * Cliente com propostas não pode ser excluído (decisão de 01/12/2026): as propostas precisam ser resolvidas antes.
 */
export async function excluirCliente(clienteId: string): Promise<{ error?: string; success?: boolean }> {
  const supabase = conectarBanco();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado." };
  const { data: eu } = await supabase.from("usuarios").select("perfil").eq("id", user.id).maybeSingle();
  if (eu?.perfil !== "admin") return { error: "Somente o administrador pode excluir clientes." };
  if (!/^[0-9a-f-]{36}$/i.test(clienteId)) return { error: "Cliente inválido." };

  const { data: cliente } = await supabase.from("clientes").select("id, razao_social, cnpj").eq("id", clienteId).is("deleted_at", null).maybeSingle();
  if (!cliente) return { error: "Cliente não encontrado." };

  const { data: propostas, count, error: errProp } = await supabase.from("propostas")
    .select("numero_completo", { count: "exact" }).eq("cliente_id", clienteId).is("deleted_at", null).order("criado_em", { ascending: false }).limit(5);
  if (errProp) return { error: "Não foi possível conferir as propostas do cliente. Nada foi excluído." };
  if (count) {
    const lista = (propostas ?? []).map((p: { numero_completo: string }) => p.numero_completo).join(", ");
    return { error: `Este cliente tem ${count} ${count === 1 ? "proposta" : "propostas"} (${lista}${count > 5 ? "…" : ""}). Exclua ou transfira as propostas antes de excluir o cliente.` };
  }

  const { data: excluidos, error } = await supabase.from("clientes")
    .update({ deleted_at: new Date().toISOString() }).eq("id", clienteId).is("deleted_at", null).select("id");
  if (error) return { error: "Não foi possível excluir o cliente. Tente novamente." };
  if (!excluidos?.length) return { error: "Não foi possível excluir o cliente (sem permissão ou já excluído)." };

  await registrarAuditoria({
    acao: "excluir_cliente", entidade: "clientes", entidade_id: clienteId,
    entidade_referencia: [cliente.razao_social, cliente.cnpj].filter(Boolean).join(" · "),
  });
  revalidatePath("/clientes");
  return { success: true };
}
