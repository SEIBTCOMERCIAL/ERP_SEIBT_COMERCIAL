"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, MapPin, Phone, User, Users, Loader2, FileUp, FileText, X, RotateCcw } from "lucide-react";
import { criarCliente, type ClienteFormState } from "@/app/actions/clientes";
import { descartarEnvioDocumentoCliente, iniciarEnvioDocumentoCliente, registrarDocumentoCliente, verificarDuplicidadeCliente } from "@/app/actions/clientes-documentos";
import type { Duplicidade } from "@/lib/clientes/duplicidade";
import { UFS, type CampoImportado } from "@/lib/clientes/importar-pdf";
import { createClient } from "@/lib/supabase/client";
import { propsMaiusculas } from "@/components/ui/maiusculas";
import { Aviso } from "@/components/ui/aviso";
import { botaoPrimario, botaoSecundario, campoCls } from "@/components/ui/estilos";
import { CampoForm } from "@/components/ui/pagina";
import { ImportarPdfCliente, type Importacao } from "./ImportarPdfCliente";

interface Props {
  vendedores: { id: string; nome: string }[];
  representantes: { id: string; nome: string; tipo: string }[];
}

function Secao({ icone: Icone, titulo, descricao, children }: { icone: React.ElementType; titulo: string; descricao?: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card" aria-label={titulo}>
      <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Icone className="h-4 w-4" aria-hidden /></span>
        <div className="min-w-0">
          <h2 className="text-label text-foreground">{titulo}</h2>
          {descricao && <p className="text-caption text-muted-foreground">{descricao}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

const Erro = ({ erros }: { erros?: string[] }) => (erros?.length ? <p className="text-caption text-danger-text dark:text-red-300">{erros[0]}</p> : null);
const Linha = ({ children, colunas = "sm:grid-cols-2" }: { children: React.ReactNode; colunas?: string }) => <div className={`grid grid-cols-1 gap-4 ${colunas}`}>{children}</div>;

function Texto({ nome, rotulo, obrigatorio, maiusculas, placeholder, defaultValue, tipo = "text", erros, mono, autoComplete, aoSair }: {
  nome: string; rotulo: string; obrigatorio?: boolean; maiusculas?: boolean; placeholder?: string; defaultValue?: string; tipo?: string;
  erros?: string[]; mono?: boolean; autoComplete?: string; aoSair?: (v: string) => void;
}) {
  return (
    <CampoForm rotulo={rotulo} obrigatorio={obrigatorio} htmlFor={nome}>
      <input {...(maiusculas ? propsMaiusculas : {})} id={nome} name={nome} type={tipo} placeholder={placeholder} defaultValue={defaultValue}
        autoComplete={autoComplete ?? "off"} aria-invalid={Boolean(erros?.length)} onBlur={aoSair ? (e) => aoSair(e.currentTarget.value) : undefined}
        className={`${campoCls} ${mono ? "font-mono" : ""} ${erros?.length ? "border-danger" : ""}`} />
      <Erro erros={erros} />
    </CampoForm>
  );
}

function Selecao({ nome, rotulo, obrigatorio, children, defaultValue }: { nome: string; rotulo: string; obrigatorio?: boolean; children: React.ReactNode; defaultValue?: string }) {
  return (
    <CampoForm rotulo={rotulo} obrigatorio={obrigatorio} htmlFor={nome}>
      <select id={nome} name={nome} defaultValue={defaultValue} className={campoCls}>{children}</select>
    </CampoForm>
  );
}

function BotaoSalvar({ bloqueado }: { bloqueado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || bloqueado} className={`${botaoPrimario} w-full`}>
      {pending ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Salvando...</> : "Salvar cliente"}
    </button>
  );
}

const CAMPOS_FORM: CampoImportado[] = ["razao_social", "nome_fantasia", "cnpj", "inscricao_estadual", "logradouro", "numero", "complemento", "bairro", "cidade", "estado", "cep", "pais", "telefones", "email", "site", "contato_nome", "contato_cargo"];

type EnvioPdf = { estado: "parado" } | { estado: "enviando" } | { estado: "falhou"; mensagem: string };

export function NovoClienteForm({ vendedores, representantes }: Props) {
  const [state, action] = useFormState<ClienteFormState, FormData>(criarCliente, {});
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [importando, setImportando] = useState(false);
  const [pdf, setPdf] = useState<{ arquivo: File; guardar: boolean } | null>(null);
  const [aplicadoDe, setAplicadoDe] = useState<string | null>(null);
  const [duplicidade, setDuplicidade] = useState<Duplicidade | null>(null);
  const [envio, setEnvio] = useState<EnvioPdf>({ estado: "parado" });
  const tratado = useRef<string | null>(null);

  const elemento = (nome: string) => form.current?.elements.namedItem(nome) as HTMLInputElement | HTMLSelectElement | null;
  const lerAtuais = () => Object.fromEntries(CAMPOS_FORM.map((c) => [c, elemento(c)?.value ?? ""])) as Partial<Record<CampoImportado, string>>;

  const conferirDocumento = async (valor: string) => {
    if (valor.replace(/\W/g, "").length < 5) { setDuplicidade(null); return; }
    setDuplicidade(await verificarDuplicidadeCliente(valor));
  };

  const aplicarImportacao = ({ valores, arquivo, guardarPdf }: Importacao) => {
    for (const [campo, valor] of Object.entries(valores)) {
      const el = elemento(campo);
      if (!el || valor === undefined) continue;
      if (el instanceof HTMLSelectElement && !Array.from(el.options).some((o) => o.value === valor)) continue; // UF estrangeira: fica em branco
      el.value = valor;
    }
    setPdf({ arquivo, guardar: guardarPdf });
    setAplicadoDe(arquivo.name);
    setImportando(false);
    if (valores.cnpj) void conferirDocumento(valores.cnpj);
  };

  // Depois de salvar: guarda o PDF (se pedido) e abre a ficha do cliente.
  async function guardarPdf(clienteId: string, arquivo: File) {
    setEnvio({ estado: "enviando" });
    const auth = await iniciarEnvioDocumentoCliente(clienteId, arquivo.name, arquivo.size);
    if (auth.error || !auth.path || !auth.token) return setEnvio({ estado: "falhou", mensagem: auth.error ?? "Não foi possível preparar o envio." });
    const { error } = await createClient().storage.from("cliente-documentos").uploadToSignedUrl(auth.path, auth.token, arquivo, { contentType: "application/pdf" });
    if (error) {
      await descartarEnvioDocumentoCliente(clienteId, auth.path);
      return setEnvio({ estado: "falhou", mensagem: "O envio do arquivo falhou. Verifique a conexão e tente de novo." });
    }
    const reg = await registrarDocumentoCliente({ clienteId, path: auth.path, nome: arquivo.name, tamanho: arquivo.size });
    if (reg.error) return setEnvio({ estado: "falhou", mensagem: reg.error });
    router.push(`/clientes/${clienteId}`);
  }

  useEffect(() => {
    const id = state.criadoId;
    if (!id || tratado.current === id) return;
    tratado.current = id;
    if (pdf?.guardar && !state.aviso) void guardarPdf(id, pdf.arquivo);
    else if (!state.aviso) router.push(`/clientes/${id}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.criadoId]);

  const salvo = Boolean(state.criadoId);
  const bloqueadoPorDuplicidade = duplicidade?.situacao === "existe" || duplicidade?.situacao === "existe_sem_acesso";

  return (
    <>
    <form ref={form} action={action} className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-4 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <input type="hidden" name="retornar_id" value={pdf?.guardar ? "1" : ""} />

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-3">
          <div className="min-w-0">
            <p className="text-label text-foreground">Tem a ficha cadastral em PDF?</p>
            <p className="text-small text-muted-foreground">Importe os dados para conferir e preencher o formulário. O preenchimento manual continua disponível.</p>
          </div>
          <button type="button" onClick={() => setImportando(true)} disabled={salvo} className={botaoSecundario}><FileUp className="h-4 w-4" aria-hidden />Importar dados do PDF</button>
        </div>

        {aplicadoDe && pdf && !salvo && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5" role="status">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <p className="min-w-0 flex-1 text-small text-foreground">Dados aplicados de <span className="font-medium">{aplicadoDe}</span>. Confira o formulário antes de salvar.</p>
            <label className="flex cursor-pointer items-center gap-2 text-small text-foreground">
              <input type="checkbox" checked={pdf.guardar} onChange={(e) => setPdf({ ...pdf, guardar: e.target.checked })} className="h-4 w-4 accent-seibt-navy" />
              Guardar PDF na ficha
            </label>
            <button type="button" onClick={() => { setPdf(null); setAplicadoDe(null); }} aria-label="Esquecer o PDF importado" className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
          </div>
        )}

        {state.message && !salvo && (
          <Aviso>
            {state.message}
            {state.existente && <> <Link href={`/clientes/${state.existente.id}`} className="font-medium underline">Abrir cadastro existente</Link></>}
          </Aviso>
        )}

        <Secao icone={Building2} titulo="Dados da empresa" descricao="Informações cadastrais">
          <Texto nome="razao_social" rotulo="Razão social" obrigatorio maiusculas placeholder="NOME COMPLETO DA EMPRESA" erros={state.errors?.razao_social} />
          <Linha>
            <Texto nome="nome_fantasia" rotulo="Nome fantasia" maiusculas placeholder="NOME FANTASIA" />
            <Texto nome="cnpj" rotulo="CNPJ ou identificação fiscal" mono placeholder="00.000.000/0001-00" erros={state.errors?.cnpj} aoSair={(v) => void conferirDocumento(v)} />
          </Linha>
          {duplicidade?.situacao === "existe" && (
            <Aviso tipo="alerta">Já existe um cliente com este documento: <strong className="font-medium">{duplicidade.cliente.nome}</strong>. <Link href={`/clientes/${duplicidade.cliente.id}`} className="font-medium underline">Abrir cadastro existente</Link></Aviso>
          )}
          {duplicidade?.situacao === "existe_sem_acesso" && <Aviso tipo="alerta">Já existe um cliente com este documento em outra carteira. Fale com o administrador para ter acesso a ele.</Aviso>}
          <Linha colunas="sm:grid-cols-3">
            <Texto nome="inscricao_estadual" rotulo="Inscrição estadual" mono placeholder="ISENTO ou número" />
            <Selecao nome="segmento" rotulo="Segmento" obrigatorio>
              <option value="transformador">Transformador</option>
              <option value="reciclador">Reciclador</option>
              <option value="industria">Indústria</option>
              <option value="outro">Outro</option>
            </Selecao>
            <Selecao nome="porte" rotulo="Porte" obrigatorio>
              <option value="pequeno">Pequeno</option>
              <option value="medio">Médio</option>
              <option value="grande">Grande</option>
            </Selecao>
          </Linha>
          <div className="sm:max-w-[220px]">
            <Selecao nome="status" rotulo="Status" obrigatorio>
              <option value="prospect">Prospect</option>
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
            </Selecao>
          </div>
        </Secao>

        <Secao icone={MapPin} titulo="Endereço" descricao="Endereço da empresa (não o de cobrança ou entrega)">
          <Linha colunas="sm:grid-cols-[160px_minmax(0,1fr)]">
            <Texto nome="cep" rotulo="CEP" mono placeholder="00000-000" />
            <Texto nome="logradouro" rotulo="Logradouro" maiusculas placeholder="RUA, AVENIDA..." />
          </Linha>
          <Linha colunas="sm:grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)]">
            <Texto nome="numero" rotulo="Número" maiusculas />
            <Texto nome="complemento" rotulo="Complemento" maiusculas placeholder="SALA, BLOCO..." />
            <Texto nome="bairro" rotulo="Bairro" maiusculas />
          </Linha>
          <Linha colunas="sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)]">
            <Texto nome="cidade" rotulo="Cidade" maiusculas />
            <Selecao nome="estado" rotulo="Estado (UF)">
              <option value="">—</option>
              {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </Selecao>
            <Texto nome="pais" rotulo="País" maiusculas defaultValue="BRASIL" />
          </Linha>
        </Secao>

        <Secao icone={Phone} titulo="Contatos da empresa">
          <Texto nome="telefones" rotulo="Telefones" placeholder="(00) 0000-0000 / (00) 00000-0000" />
          <Linha>
            <Texto nome="email" rotulo="E-mail" tipo="email" placeholder="contato@empresa.com.br" erros={state.errors?.email} />
            <Texto nome="site" rotulo="Site" placeholder="www.empresa.com.br" />
          </Linha>
        </Secao>

        <Secao icone={User} titulo="Contato principal" descricao="Pessoa de referência para propostas e documentos">
          <Linha>
            <Texto nome="contato_nome" rotulo="Nome" maiusculas placeholder="NOME COMPLETO" />
            <Texto nome="contato_cargo" rotulo="Cargo" maiusculas placeholder="EX.: GERENTE DE COMPRAS" />
          </Linha>
          <Linha>
            <Selecao nome="contato_tratamento" rotulo="Tratamento">
              <option value="">— (nenhum) —</option>
              <option value="sr">Sr.</option>
              <option value="sra">Sra.</option>
              <option value="dr">Dr.</option>
              <option value="dra">Dra.</option>
            </Selecao>
            <Texto nome="contato_telefone" rotulo="Telefone" placeholder="(00) 00000-0000" />
          </Linha>
          <Linha>
            <Texto nome="contato_email" rotulo="E-mail" tipo="email" placeholder="email@empresa.com.br" erros={state.errors?.contato_email} />
            <Texto nome="contato_whatsapp" rotulo="WhatsApp" placeholder="(00) 00000-0000" />
          </Linha>
        </Secao>
      </div>

      <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-5 lg:sticky lg:top-4">
        <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" aria-hidden /><h2 className="text-label text-foreground">Responsável</h2></div>
        <Selecao nome="responsavel_id" rotulo="Vendedor interno">
          <option value="">— Sem responsável —</option>
          {vendedores.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
        </Selecao>
        <CampoForm rotulo="Representante" htmlFor="representante_id" dica="Deixe vazio para usar o representante da região automaticamente.">
          <select id="representante_id" name="representante_id" className={campoCls}>
            <option value="">— Por região (automático) —</option>
            {representantes.map((r) => <option key={r.id} value={r.id}>{r.nome} {r.tipo === "externo" ? "(ext.)" : "(int.)"}</option>)}
          </select>
        </CampoForm>

        {salvo ? (
          <div className="flex flex-col gap-2 border-t border-border pt-4" role="status" aria-live="polite">
            {envio.estado === "enviando" && <p className="flex items-center gap-2 text-small text-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Cliente salvo. Guardando o PDF na ficha…</p>}
            {envio.estado === "falhou" && pdf && (
              <>
                <Aviso>Cliente salvo, mas o PDF não foi guardado: {envio.mensagem}</Aviso>
                <button type="button" onClick={() => void guardarPdf(state.criadoId!, pdf.arquivo)} className={botaoPrimario}><RotateCcw className="h-4 w-4" aria-hidden />Tentar guardar de novo</button>
                <Link href={`/clientes/${state.criadoId}`} className={botaoSecundario}>Abrir o cliente sem o PDF</Link>
              </>
            )}
            {state.aviso && (
              <>
                <Aviso tipo="alerta">{state.aviso}</Aviso>
                {pdf?.guardar && <p className="text-small text-muted-foreground">O PDF pode ser enviado depois pela ficha do cliente, na aba Anexos.</p>}
                <Link href={`/clientes/${state.criadoId}`} className={botaoPrimario}>Abrir o cliente</Link>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <BotaoSalvar bloqueado={bloqueadoPorDuplicidade} />
            <Link href="/clientes" className={`${botaoSecundario} w-full`}>Cancelar</Link>
          </div>
        )}
      </aside>
    </form>
    {/* Fora do formulário: Enter dentro da prévia não envia o cadastro. */}
    {importando && <ImportarPdfCliente lerAtuais={lerAtuais} aoAplicar={aplicarImportacao} aoFechar={() => setImportando(false)} />}
    </>
  );
}
