"use server";

// Documentos do cliente (PDF da ficha cadastral) e conferência de duplicidade.
// O arquivo vai direto do navegador para o armazenamento privado com um endereço de envio de uso único;
// o servidor confere tipo, tamanho e conteúdo antes de registrar. O conteúdo nunca vai para os logs.
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { conectarBanco } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verificarDuplicidade, type Duplicidade } from "@/lib/clientes/duplicidade";
import { LIMITE_PDF_BYTES, pareceSerPdf } from "@/lib/clientes/ler-pdf";

const BUCKET = "cliente-documentos";
const AVISO_037 = "A guarda de documentos do cliente depende da atualização do banco de dados (arquivo 037).";

const faltaEstrutura = (m: string | undefined) => /bucket not found|cliente_documentos|schema cache|does not exist|PGRST20[25]|42P01/i.test(m ?? "");

/** Confere se há sessão e se o usuário enxerga o cliente (a regra de acesso do cliente vale para os documentos). */
async function acessoAoCliente(clienteId: string) {
  const supabase = conectarBanco();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erro: "Não autorizado." } as const;
  if (!/^[0-9a-f-]{36}$/i.test(clienteId)) return { erro: "Cliente inválido." } as const;
  const { data } = await supabase.from("clientes").select("id").eq("id", clienteId).is("deleted_at", null).maybeSingle();
  if (!data) return { erro: "Cliente não encontrado ou sem acesso." } as const;
  return { supabase, userId: user.id as string };
}

export async function verificarDuplicidadeCliente(documento: string): Promise<Duplicidade> {
  const supabase = conectarBanco();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { situacao: "nao_verificado" };
  return verificarDuplicidade(supabase, documento);
}

export interface EnvioAutorizado { error?: string; path?: string; token?: string }

/** Passo 1: autoriza e devolve um endereço de envio direto (o arquivo não passa pelo servidor do sistema). */
export async function iniciarEnvioDocumentoCliente(clienteId: string, nomeArquivo: string, tamanho: number): Promise<EnvioAutorizado> {
  const acesso = await acessoAoCliente(clienteId);
  if ("erro" in acesso) return { error: acesso.erro };
  if (!/\.pdf$/i.test(nomeArquivo.trim())) return { error: "Só é possível guardar arquivos PDF." };
  if (!(tamanho > 0)) return { error: "Arquivo vazio." };
  if (tamanho > LIMITE_PDF_BYTES) return { error: "Arquivo muito grande (máximo de 15 MB)." };
  const path = `${clienteId}/${randomUUID()}.pdf`;
  const { data, error } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: faltaEstrutura(error?.message) ? AVISO_037 : "Não foi possível preparar o envio do PDF." };
  return { path: data.path, token: data.token };
}

export interface RegistroDocumento { clienteId: string; path: string; nome: string; tamanho: number }

/** Passo 2: confere o arquivo recebido (é mesmo PDF, tamanho certo) e registra na ficha. Se algo falhar, apaga o arquivo. */
export async function registrarDocumentoCliente(dados: RegistroDocumento): Promise<{ error?: string; success?: boolean }> {
  const acesso = await acessoAoCliente(dados.clienteId);
  if ("erro" in acesso) return { error: acesso.erro };
  if (!dados.path.startsWith(`${dados.clienteId}/`) || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(dados.path)) return { error: "Arquivo inválido." };

  const admin = createAdminClient();
  const descartar = () => admin.storage.from(BUCKET).remove([dados.path]);
  const { data: arquivo, error: errDown } = await admin.storage.from(BUCKET).download(dados.path);
  if (errDown || !arquivo) return { error: "O PDF não chegou ao armazenamento. Tente enviar de novo." };
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > LIMITE_PDF_BYTES || !pareceSerPdf(bytes)) {
    await descartar();
    return { error: "O arquivo enviado não é um PDF válido ou passa de 15 MB. Nada foi guardado." };
  }

  const { error } = await acesso.supabase.from("cliente_documentos").insert({
    cliente_id: dados.clienteId,
    tipo: "ficha_cadastral",
    nome: (dados.nome || "ficha.pdf").slice(0, 200),
    mime_type: "application/pdf",
    tamanho_bytes: bytes.byteLength,
    storage_path: dados.path,
    enviado_por: acesso.userId,
  });
  if (error) {
    await descartar();
    return { error: faltaEstrutura(error.message) ? AVISO_037 : "Não foi possível registrar o PDF na ficha. Nada foi guardado." };
  }
  revalidatePath(`/clientes/${dados.clienteId}`);
  return { success: true };
}

/** Desfaz um envio que não chegou a ser registrado (ex.: o usuário fechou a janela no meio). */
export async function descartarEnvioDocumentoCliente(clienteId: string, path: string): Promise<void> {
  const acesso = await acessoAoCliente(clienteId);
  if ("erro" in acesso || !path.startsWith(`${clienteId}/`)) return;
  const { data } = await acesso.supabase.from("cliente_documentos").select("id").eq("storage_path", path).maybeSingle();
  if (!data) await createAdminClient().storage.from(BUCKET).remove([path]);
}
