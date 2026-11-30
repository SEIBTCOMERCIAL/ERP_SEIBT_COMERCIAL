"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Package, Truck, FileText, Download } from "lucide-react";
import { criarFicha, type FreteFormState } from "@/app/actions/frete";
import { Aviso } from "@/components/ui/aviso";
import { areaCls, botaoPrimario, botaoSecundario, campoCls, campoErroCls } from "@/components/ui/estilos";
import { CabecalhoPagina, CampoForm, blocoCls } from "@/components/ui/pagina";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={botaoPrimario}>{pending ? "Salvando..." : "Salvar ficha de frete"}</button>;
}

function Secao({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <section className={`${blocoCls} p-4 sm:p-5`} aria-label={label}>
      <h2 className="mb-4 flex items-center gap-2 text-label text-foreground">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Icon className="h-4 w-4" aria-hidden /></span>
        {label}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, name, type = "text", required, placeholder, defaultValue, error }: {
  label: string; name: string; type?: string; required?: boolean;
  placeholder?: string; defaultValue?: string; error?: string;
}) {
  return (
    <CampoForm rotulo={label} obrigatorio={required} htmlFor={`frete-${name}`}>
      <input id={`frete-${name}`} type={type} name={name} defaultValue={defaultValue} placeholder={placeholder ?? label}
        className={error ? campoErroCls : campoCls} aria-invalid={Boolean(error)} />
      {error && <span className="text-caption text-danger-text dark:text-red-300">{error}</span>}
    </CampoForm>
  );
}

function Area({ label, name, rows, placeholder }: { label: string; name: string; rows: number; placeholder: string }) {
  return (
    <CampoForm rotulo={label} htmlFor={`frete-${name}`}>
      <textarea id={`frete-${name}`} name={name} rows={rows} placeholder={placeholder} className={`${areaCls} resize-y`} />
    </CampoForm>
  );
}

export function FreteForm() {
  const [state, action] = useFormState<FreteFormState, FormData>(criarFicha, {});
  const [tipoFrete, setTipoFrete] = useState<"cif" | "fob">("cif");
  const pronto = Boolean(state.success || state.freteId);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
      <CabecalhoPagina titulo="Nova ficha de frete" descricao="Preencha os dados para gerar os folders de frete." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <form action={action} className="flex min-w-0 flex-col gap-4">
          {state.success && <Aviso tipo="sucesso">Ficha criada. Baixe os folders no painel ao lado.</Aviso>}
          {state.message && <Aviso>{state.message}</Aviso>}

          <Secao icon={FileText} label="Pedido vinculado">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nº Pedido DEZ" name="pedido_numero" placeholder="ex: 12345" />
              <Field label="ID Proposta (opcional)" name="proposta_id" placeholder="UUID da proposta" />
            </div>
          </Secao>

          <Secao icon={Package} label="Produto / carga">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <Field label="Descrição do produto" name="descricao_produto" required error={state.errors?.descricao_produto} placeholder="ex: Moinho de Facas MGHS 800" />
              </div>
              <Field label="Peso bruto (kg)" name="peso_bruto_kg" type="number" placeholder="ex: 1800" />
              <Field label="Volume (m³)" name="volume_m3" type="number" placeholder="ex: 3.2" />
              <div className="hidden sm:block" />
              <Field label="Comprimento (m)" name="dimensoes_l" type="number" placeholder="ex: 2.5" />
              <Field label="Altura (m)" name="dimensoes_a" type="number" placeholder="ex: 1.8" />
              <Field label="Profundidade (m)" name="dimensoes_p" type="number" placeholder="ex: 1.2" />
            </div>
          </Secao>

          <Secao icon={Truck} label="Tipo de frete e endereços">
            <input type="hidden" name="tipo_frete" value={tipoFrete} />
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-border p-0.5" role="radiogroup" aria-label="Tipo de frete">
                {(["cif", "fob"] as const).map((tipo) => (
                  <button key={tipo} type="button" role="radio" aria-checked={tipoFrete === tipo} onClick={() => setTipoFrete(tipo)}
                    className={`h-9 rounded-md px-5 text-label ${tipoFrete === tipo ? "bg-seibt-navy text-white dark:bg-seibt-blue" : "text-muted-foreground hover:text-foreground"}`}>
                    {tipo.toUpperCase()}
                  </button>
                ))}
              </div>
              <span className="text-small text-muted-foreground">{tipoFrete === "cif" ? "Frete por conta do remetente (Seibt)" : "Frete por conta do destinatário"}</span>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {[
                { titulo: "Origem", cidade: "cidade_origem", estado: "estado_origem", endereco: "endereco_origem", exCidade: "ex: Caxias do Sul", exUf: "ex: RS" },
                { titulo: "Destino", cidade: "cidade_destino", estado: "estado_destino", endereco: "endereco_destino", exCidade: "ex: São Paulo", exUf: "ex: SP" },
              ].map((g) => (
                <fieldset key={g.titulo} className="flex flex-col gap-3">
                  <legend className="mb-1 text-label text-foreground">{g.titulo}</legend>
                  <Field label="Cidade" name={g.cidade} placeholder={g.exCidade} />
                  <Field label="Estado (UF)" name={g.estado} placeholder={g.exUf} />
                  <Area label="Endereço completo" name={g.endereco} rows={2} placeholder="Rua, número, bairro..." />
                </fieldset>
              ))}
            </div>

            <div className="mt-4 flex flex-col gap-4">
              <Field label="Transportadora" name="transportadora" placeholder="ex: Jadlog, Correios, Transportes ABC" />
              <Area label="Observações" name="observacoes" rows={3} placeholder="Cuidados especiais, instruções de manuseio..." />
            </div>
          </Secao>

          <div className="flex justify-end"><SubmitBtn /></div>
        </form>

        <aside className={`${blocoCls} p-5 lg:sticky lg:top-4`} aria-label="Folders">
          <h2 className="mb-3 text-label text-foreground">Folders de frete</h2>
          {!pronto ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <Truck className="h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="text-small text-muted-foreground">Preencha o formulário e salve para baixar os folders do cliente e da transportadora.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="mb-1 text-small text-muted-foreground">Abra o .docx no Word e exporte como PDF para envio.</p>
              <a href={`/api/docx/frete/${state.freteId}?tipo=cliente`} download="folder_cliente.docx" className={botaoPrimario}>
                <Download className="h-4 w-4" aria-hidden /> Folder cliente (.docx)
              </a>
              <a href={`/api/docx/frete/${state.freteId}?tipo=transportadora`} download="folder_transportadora.docx" className={botaoSecundario}>
                <FileText className="h-4 w-4" aria-hidden /> Folder transportadora (.docx)
              </a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
