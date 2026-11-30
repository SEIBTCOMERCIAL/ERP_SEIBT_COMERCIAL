"use client";

import type { Mercado, Papel } from "@/lib/propostas/crm";
import { aplicarMaiusculas, valorMaiusculo } from "@/components/ui/maiusculas";

export interface OrganizacaoComercialValor {
  mercado: Mercado;
  pais_destino: string;
  papel: Papel;
  proposta_principal_id: string;
  /** Representante que acompanha (vazio = nenhum). */
  representante_id: string;
}

export const ORGANIZACAO_PADRAO: OrganizacaoComercialValor = {
  mercado: "nacional",
  pais_destino: "",
  papel: "principal",
  proposta_principal_id: "",
  representante_id: "",
};

/** Erro de preenchimento, ou null quando está tudo certo. */
export function validarOrganizacao(v: OrganizacaoComercialValor): string | null {
  if (v.mercado === "exportacao" && !v.pais_destino.trim()) return "Informe o país de destino da exportação.";
  if (v.papel === "complementar" && !v.proposta_principal_id) return "Selecione a proposta principal deste negócio.";
  return null;
}

const rotulo = "text-caption font-semibold uppercase tracking-wide text-muted-foreground";
const campo = "h-9 w-full rounded-lg border border-border bg-card px-3 text-small text-foreground outline-none focus:border-seibt-blue";

/**
 * Mercado (Nacional/Exportação + país) e classificação (Principal/Complementar + proposta
 * principal do mesmo cliente). Usado nas telas de proposta de Máquina e de Peças.
 */
export function OrganizacaoComercialCampos({
  valor,
  onChange,
  clienteId,
  propostasPrincipais,
  representantes,
}: {
  valor: OrganizacaoComercialValor;
  onChange: (v: OrganizacaoComercialValor) => void;
  clienteId: string | null;
  propostasPrincipais: Array<{ id: string; numero_completo: string; cliente_id: string | null }>;
  /** Quando informado, mostra a escolha do representante que acompanha a proposta. */
  representantes?: Array<{ id: string; nome: string }>;
}) {
  const doCliente = propostasPrincipais.filter((p) => clienteId && p.cliente_id === clienteId);
  const set = (parcial: Partial<OrganizacaoComercialValor>) => onChange({ ...valor, ...parcial });

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Mercado *</span>
        <select value={valor.mercado} onChange={(e) => set({ mercado: e.target.value as Mercado })} className={campo}>
          <option value="nacional">Nacional</option>
          <option value="exportacao">Exportação</option>
        </select>
      </label>
      {valor.mercado === "exportacao" ? (
        <label className="flex flex-col gap-1">
          <span className={rotulo}>País de destino *</span>
          <input value={valor.pais_destino} onChange={(e) => set({ pais_destino: valorMaiusculo(e) })} onCompositionEnd={(e) => set({ pais_destino: aplicarMaiusculas(e.currentTarget) })} autoCapitalize="characters" placeholder="EX.: ARGENTINA" className={campo} />
        </label>
      ) : <div className="max-sm:hidden" />}
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Classificação *</span>
        <select
          value={valor.papel}
          onChange={(e) => set({ papel: e.target.value as Papel, proposta_principal_id: "" })}
          className={campo}
        >
          <option value="principal">Principal</option>
          <option value="complementar">Complementar (alternativa de outra proposta)</option>
        </select>
      </label>
      {valor.papel === "complementar" && (
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Proposta principal deste negócio *</span>
          <select
            value={valor.proposta_principal_id}
            onChange={(e) => set({ proposta_principal_id: e.target.value })}
            className={campo}
          >
            <option value="">{doCliente.length ? "Selecione..." : "Nenhuma proposta aberta deste cliente"}</option>
            {doCliente.map((p) => <option key={p.id} value={p.id}>{p.numero_completo}</option>)}
          </select>
        </label>
      )}
      {representantes && representantes.length > 0 && (
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className={rotulo}>Representante que vai acompanhar</span>
          <select value={valor.representante_id} onChange={(e) => set({ representante_id: e.target.value })} className={campo}>
            <option value="">Nenhum (só eu acompanho)</option>
            {representantes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
          </select>
          <span className="text-caption text-muted-foreground">O representante escolhido passa a ver a proposta e pode registrar follow-ups.</span>
        </label>
      )}
    </div>
  );
}
