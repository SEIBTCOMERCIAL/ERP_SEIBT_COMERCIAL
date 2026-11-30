"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Loader2, Check, Info } from "lucide-react";
import { registrarPedidoDEZ, type PedidoDEZFormState } from "@/app/actions/pedidos";
import { Aviso } from "@/components/ui/aviso";
import { areaCls, campoCls, campoErroCls } from "@/components/ui/estilos";
import { CampoForm } from "@/components/ui/pagina";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 text-label text-white hover:bg-green-700 disabled:opacity-50">
      {pending ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Registrando...</> : <><Check className="h-4 w-4" aria-hidden />Confirmar pedido e marcar como vendida</>}
    </button>
  );
}

function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

interface Props {
  propostaId: string;
  valorProposta: number | null;
}

const erroTexto = "text-caption text-danger-text dark:text-red-300";

export function RegistrarPedidoDEZForm({ propostaId, valorProposta }: Props) {
  const [state, action] = useFormState<PedidoDEZFormState, FormData>(registrarPedidoDEZ, {});
  const [valorDigitado, setValorDigitado] = useState("");

  // Comparativo ao vivo: mesma conta de antes (valor fechado − valor da proposta).
  const v = parseFloat(valorDigitado);
  const valido = !isNaN(v) && v > 0;
  const diff = valido && valorProposta != null ? v - valorProposta : null;
  const corDiff = diff === null ? "text-muted-foreground" : diff === 0 ? "text-success-text dark:text-green-300" : diff > 0 ? "text-seibt-blue" : "text-danger-text dark:text-red-300";

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="proposta_id" value={propostaId} />

      {state.message && <Aviso>{state.message}</Aviso>}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-label text-foreground">Dados do pedido DEZ</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CampoForm rotulo="Nº Pedido DEZ" obrigatorio htmlFor="dez-numero">
            <input id="dez-numero" name="numero_dez" placeholder="Ex: 21.089" className={`${state.errors?.numero_dez ? campoErroCls : campoCls} font-mono`} />
            {state.errors?.numero_dez && <p className={erroTexto}>{state.errors.numero_dez[0]}</p>}
          </CampoForm>
          <CampoForm rotulo="Data do pedido DEZ" htmlFor="dez-data">
            <input id="dez-data" name="data_pedido_dez" type="date" defaultValue={new Date().toISOString().split("T")[0]} className={campoCls} />
          </CampoForm>
        </div>

        <CampoForm rotulo="Valor fechado no DEZ (R$)" obrigatorio htmlFor="dez-valor">
          <input id="dez-valor" name="valor_fechado" type="number" step="0.01" min="0" placeholder="0,00" value={valorDigitado} onChange={(e) => setValorDigitado(e.target.value)}
            className={`${state.errors?.valor_fechado ? campoErroCls : campoCls} font-mono tabular-nums`} />
          {state.errors?.valor_fechado && <p className={erroTexto}>{state.errors.valor_fechado[0]}</p>}
        </CampoForm>

        <CampoForm rotulo="Observações (opcional)" htmlFor="dez-obs">
          <textarea id="dez-obs" name="observacoes" rows={2} placeholder="Notas internas sobre o pedido..." className={`${areaCls} resize-none`} />
        </CampoForm>
      </fieldset>

      {valorProposta != null && (
        <div className="rounded-xl border border-border bg-muted/50 p-4" aria-live="polite">
          <p className="mb-2 text-caption font-medium text-muted-foreground">Comparativo de valores</p>
          <dl className="grid grid-cols-3 gap-3">
            <div><dt className="text-caption text-muted-foreground">Proposta</dt><dd className="mt-0.5 font-mono text-small font-medium tabular-nums text-foreground">{formatBRL(valorProposta)}</dd></div>
            <div><dt className="text-caption text-muted-foreground">Fechado DEZ</dt><dd className="mt-0.5 font-mono text-small font-medium tabular-nums text-foreground">{valido ? formatBRL(v) : "—"}</dd></div>
            <div><dt className="text-caption text-muted-foreground">Diferença</dt><dd className={`mt-0.5 font-mono text-small font-medium tabular-nums ${corDiff}`}>{diff === null ? "—" : diff === 0 ? "R$ 0,00" : `${diff > 0 ? "+" : ""}${formatBRL(diff)}`}</dd></div>
          </dl>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted px-4 py-3 text-small text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-seibt-blue" aria-hidden />
        <p>A proposta será marcada como <strong className="font-medium">Vendida</strong> e vinculada ao pedido DEZ informado. Esta ação pode ser desfeita por um Admin.</p>
      </div>

      <SubmitBtn />
    </form>
  );
}
