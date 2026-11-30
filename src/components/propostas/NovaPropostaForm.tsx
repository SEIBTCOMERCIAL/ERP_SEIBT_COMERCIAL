"use client";

import { useFormState, useFormStatus } from "react-dom";
import { useState } from "react";
import Link from "next/link";
import {
  Cpu, Package, Globe, Wrench, Layers, Building2,
  Loader2, AlertCircle, ChevronRight, Check,
  User, DollarSign, FileText, Tag,
} from "lucide-react";
import { criarProposta, type PropostaFormState } from "@/app/actions/propostas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// ── Tipos ────────────────────────────────────────────────────────────────────

const TIPOS = [
  { value: "maquina",    label: "Máquina",    Icon: Cpu,       color: "text-seibt-blue bg-seibt-blue-light dark:bg-[#2a3c52]" },
  { value: "sistema",    label: "Sistema",    Icon: Layers,    color: "text-[#7C3AED] bg-[#EDE9FE]" },
  { value: "pecas",      label: "Peças",      Icon: Package,   color: "text-warning-text dark:text-amber-300 bg-warning-bg dark:bg-amber-950" },
  { value: "servico",    label: "Serviço",    Icon: Wrench,    color: "text-success-text dark:text-green-300 bg-success-bg dark:bg-green-950" },
  { value: "mista",      label: "Mista",      Icon: Building2, color: "text-[#6B7280] bg-muted" },
] as const;

// ── Submit ────────────────────────────────────────────────────────────────────

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      className="bg-seibt-navy hover:bg-seibt-navy-dark text-white h-9 px-5 text-small font-semibold gap-2"
    >
      {pending ? (
        <><Loader2 className="h-4 w-4 animate-spin" />Criando...</>
      ) : (
        <>Criar proposta<ChevronRight className="h-4 w-4" /></>
      )}
    </Button>
  );
}

// ── Stepper ───────────────────────────────────────────────────────────────────

const STEPS = ["Tipo e Cliente", "Itens", "Condições", "Revisão"];

function Stepper() {
  const active = 0; // step 1 = index 0, sempre no modo criação
  return (
    <div className="flex items-center gap-0">
      {STEPS.map((label, i) => {
        const done   = i < active;
        const isActive = i === active;
        return (
          <div key={i} className="flex items-center">
            <div className={cn(
              "flex items-center gap-2 px-3 py-1.5 text-caption font-medium",
              isActive ? "text-seibt-navy dark:text-[#85acd9] font-semibold" : "text-muted-foreground"
            )}>
              <span className={cn(
                "w-[22px] h-[22px] rounded-full flex items-center justify-center text-caption font-bold border-2 shrink-0",
                done    ? "bg-[#16A34A] border-[#16A34A] text-white" :
                isActive ? "bg-seibt-navy border-seibt-navy text-white" :
                           "border-border bg-card text-muted-foreground"
              )}>
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {label}
            </div>
            {i < STEPS.length - 1 && (
              <span className={cn("w-6 h-px", done ? "bg-[#16A34A]" : "bg-[#E2E8F0]")} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Section header with colored icon ─────────────────────────────────────────

function SectionHeader({
  icon: Icon, label, subtitle, iconClass,
}: {
  icon: React.ElementType;
  label: string;
  subtitle?: string;
  iconClass: string;
}) {
  return (
    <div className="px-5 py-3.5 border-b border-border flex items-center gap-3">
      <span className={cn(
        "w-7 h-7 rounded-[7px] flex items-center justify-center shrink-0",
        iconClass
      )}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div>
        <p className="text-small font-semibold text-foreground">{label}</p>
        {subtitle && <p className="text-caption text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

interface Props {
  clientes: Array<{ id: string; razao_social: string }>;
  vendedores: Array<{ id: string; nome: string }>;
  representantes: Array<{ id: string; nome: string }>;
  etapas: Array<{ id: string; nome: string; cor: string }>;
  clientePreSelecionado?: string | null;
  usuarioId: string;
  propostasPrincipais: Array<{ id: string; numero_completo: string; cliente_id: string | null; cliente_nome: string }>;
}

export function NovaPropostaForm({
  clientes, vendedores, representantes, etapas, clientePreSelecionado, usuarioId, propostasPrincipais,
}: Props) {
  const [state, action] = useFormState<PropostaFormState, FormData>(criarProposta, {});
  const [mercado, setMercado] = useState<"nacional" | "exportacao">("nacional");
  const [papel, setPapel] = useState<"principal" | "complementar">("principal");
  const [clienteId, setClienteId] = useState(clientePreSelecionado ?? "");

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* ── Stepper bar ── */}
      <div className="bg-card border-b border-border px-7 py-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-title font-bold text-foreground tracking-tight">Nova Proposta</h1>
          <span className="text-caption text-muted-foreground bg-muted border border-border rounded-md px-2.5 py-0.5">
            Rascunho
          </span>
        </div>
        <Stepper />
        <div className="flex items-center gap-2">
          <Link href="/propostas">
            <button type="button" className="flex items-center gap-1.5 h-9 px-3.5 bg-card border-[1.5px] border-border rounded-lg text-small font-medium text-foreground hover:border-[#CBD5E1] transition-colors">
              Cancelar
            </button>
          </Link>
        </div>
      </div>

      {/* ── Corpo do form ── */}
      <form action={action} className="flex flex-1 overflow-hidden min-h-0">
        {/* Coluna principal */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 bg-muted">
          {state.message && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p className="text-small text-red-700">{state.message}</p>
            </div>
          )}

          {/* Tipo de proposta */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <SectionHeader
              icon={Tag}
              label="Tipo de proposta"
              subtitle="Selecione a categoria principal"
              iconClass="bg-[#EDE9FE] text-[#7C3AED]"
            />
            <div className="px-5 py-4 grid grid-cols-3 gap-3">
              {TIPOS.map(({ value, label, Icon, color }) => (
                <label key={value} className="cursor-pointer">
                  <input type="radio" name="tipo" value={value} className="sr-only peer" required />
                  <div className={cn(
                    "flex flex-col items-center gap-2.5 rounded-xl border-2 border-border p-4",
                    "text-center transition-all hover:border-seibt-blue/30",
                    "peer-checked:border-seibt-blue peer-checked:bg-seibt-blue-light dark:bg-[#2a3c52]/60"
                  )}>
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", color)}>
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="text-caption font-semibold text-foreground">{label}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Organização comercial */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <SectionHeader
              icon={Globe}
              label="Organização comercial"
              subtitle="Mercado e vínculo com outras alternativas do mesmo negócio"
              iconClass="bg-[#ECFEFF] text-[#0891B2]"
            />
            <div className="px-5 py-4 grid grid-cols-2 gap-4 max-md:grid-cols-1">
              <div className="flex flex-col gap-1.5">
                <Label className="text-caption font-semibold text-foreground">Mercado *</Label>
                <select name="mercado" value={mercado} onChange={(event) => setMercado(event.target.value as "nacional" | "exportacao")} className="h-9 rounded-lg border-[1.5px] border-border bg-card px-3 text-small outline-none focus:border-seibt-blue">
                  <option value="nacional">Nacional</option>
                  <option value="exportacao">Exportação</option>
                </select>
              </div>
              {mercado === "exportacao" && (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">País de destino *</Label>
                  <Input name="pais_destino" required placeholder="Ex: Argentina" className="h-9 text-small" />
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <Label className="text-caption font-semibold text-foreground">Classificação *</Label>
                <select name="papel" value={papel} onChange={(event) => setPapel(event.target.value as "principal" | "complementar")} className="h-9 rounded-lg border-[1.5px] border-border bg-card px-3 text-small outline-none focus:border-seibt-blue">
                  <option value="principal">Principal</option>
                  <option value="complementar">Complementar</option>
                </select>
              </div>
              {papel === "complementar" && (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Proposta principal *</Label>
                  <select name="proposta_principal_id" required className="h-9 rounded-lg border-[1.5px] border-border bg-card px-3 text-small outline-none focus:border-seibt-blue">
                    <option value="">— Selecione —</option>
                    {propostasPrincipais.filter((proposta) => !clienteId || proposta.cliente_id === clienteId).map((proposta) => (
                      <option key={proposta.id} value={proposta.id}>{proposta.numero_completo} · {proposta.cliente_nome}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Cliente */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <SectionHeader
              icon={User}
              label="Cliente"
              subtitle="Selecione o cliente ou preencha um contato avulso"
              iconClass="bg-success-bg dark:bg-green-950 text-success-text dark:text-green-300"
            />
            <div className="px-5 py-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-caption font-semibold text-foreground">Cliente cadastrado</Label>
                <select
                  name="cliente_id"
                  value={clienteId}
                  onChange={(event) => setClienteId(event.target.value)}
                  className="h-9 w-full rounded-lg border-[1.5px] border-border bg-card px-3 text-small text-foreground outline-none focus:border-seibt-blue transition-colors"
                >
                  <option value="">— Sem cliente vinculado —</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.razao_social}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Nome do contato</Label>
                  <Input name="contato_nome" placeholder="Nome" className="h-9 text-small" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">E-mail</Label>
                  <Input name="contato_email" type="email" placeholder="email@empresa.com.br" className="h-9 text-small" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Telefone</Label>
                  <Input name="contato_telefone" placeholder="(00) 00000-0000" className="h-9 text-small" />
                </div>
              </div>
            </div>
          </div>

          {/* Condições comerciais */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <SectionHeader
              icon={DollarSign}
              label="Condições comerciais"
              subtitle="Moeda, pagamento, prazo e validade"
              iconClass="bg-warning-bg dark:bg-amber-950 text-warning-text dark:text-amber-300"
            />
            <div className="px-5 py-4 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                {/* Moeda: toggle segmentado como no wireframe */}
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Moeda</Label>
                  <div className="flex border-[1.5px] border-border rounded-lg overflow-hidden h-9">
                    <label className="flex-1 cursor-pointer">
                      <input type="radio" name="moeda" value="BRL" defaultChecked className="sr-only peer" />
                      <span className="flex h-full items-center justify-center text-caption font-semibold transition-colors peer-checked:bg-seibt-navy peer-checked:text-white text-muted-foreground hover:bg-muted">
                        R$
                      </span>
                    </label>
                    <label className="flex-1 cursor-pointer border-l border-border">
                      <input type="radio" name="moeda" value="USD" className="sr-only peer" />
                      <span className="flex h-full items-center justify-center text-caption font-semibold transition-colors peer-checked:bg-seibt-navy peer-checked:text-white text-muted-foreground hover:bg-muted">
                        USD
                      </span>
                    </label>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Canal de origem</Label>
                  <select name="canal_origem" className="h-9 rounded-lg border-[1.5px] border-border bg-card px-3 text-small text-foreground outline-none focus:border-seibt-blue transition-colors">
                    <option value="">— Selecione —</option>
                    {[
                      ["whatsapp","WhatsApp"], ["email","E-mail"], ["feira","Feira"],
                      ["site","Site"], ["indicacao","Indicação"], ["telefone","Telefone"],
                      ["recorrencia","Recorrência"], ["outro","Outro"],
                    ].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Condição de pagamento</Label>
                  <Input name="condicao_pagamento" placeholder="Ex: 30/60/90 dias" className="h-9 text-small" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Prazo de entrega</Label>
                  <Input name="prazo_entrega" placeholder="Ex: 90 dias úteis" className="h-9 text-small" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-caption font-semibold text-foreground">Validade da proposta</Label>
                  <Input name="validade_proposta" type="date" className="h-9 text-small" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-caption font-semibold text-foreground">Observações</Label>
                <textarea
                  name="observacoes"
                  rows={3}
                  placeholder="Observações internas..."
                  className="rounded-lg border-[1.5px] border-border bg-card px-3 py-2 text-small text-foreground placeholder:text-muted-foreground outline-none focus:border-seibt-blue transition-colors resize-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Sidebar 320px ── */}
        <div className="w-[320px] shrink-0 border-l border-border bg-card overflow-y-auto p-5 flex flex-col gap-5">

          {/* Prévia */}
          <div>
            <p className="text-caption font-bold uppercase tracking-[0.07em] text-muted-foreground mb-2.5">Prévia da proposta</p>
            <div className="bg-muted border border-border rounded-xl p-4">
              <p className="text-[22px] font-bold text-seibt-navy dark:text-[#85acd9] font-mono leading-none">—/2026</p>
              <p className="text-caption text-muted-foreground mt-1">Rascunho · nova proposta</p>
              <span className="mt-2 inline-block text-caption font-semibold text-[#7C3AED] bg-[#EDE9FE] px-2 py-0.5 rounded-md">
                Tipo selecionado
              </span>
            </div>
          </div>

          <div className="h-px bg-[#E2E8F0]" />

          {/* Etapa */}
          {etapas.length > 0 && (
            <div>
              <Label className="text-caption font-bold uppercase tracking-[0.07em] text-muted-foreground mb-2.5 block">
                Etapa do funil
              </Label>
              <select
                name="etapa_funil_id"
                className="h-9 w-full rounded-lg border-[1.5px] border-border bg-card px-3 text-small text-foreground outline-none focus:border-seibt-blue transition-colors"
              >
                <option value="">— Sem etapa —</option>
                {etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
              </select>
            </div>
          )}

          <div className="h-px bg-[#E2E8F0]" />

          {/* Responsável */}
          <div>
            <Label className="text-caption font-bold uppercase tracking-[0.07em] text-muted-foreground mb-2.5 block">
              Responsável
            </Label>
            <select
              name="responsavel_id"
              defaultValue={usuarioId}
              className="h-9 w-full rounded-lg border-[1.5px] border-border bg-card px-3 text-small text-foreground outline-none focus:border-seibt-blue transition-colors"
            >
              {vendedores.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
            </select>
          </div>

          {representantes.length > 0 && (
            <div>
              <Label className="text-caption font-bold uppercase tracking-[0.07em] text-muted-foreground mb-2.5 block">
                Representante
              </Label>
              <select
                name="representante_id"
                className="h-9 w-full rounded-lg border-[1.5px] border-border bg-card px-3 text-small text-foreground outline-none focus:border-seibt-blue transition-colors"
              >
                <option value="">— Por região —</option>
                {representantes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
              </select>
            </div>
          )}

          <div className="h-px bg-[#E2E8F0]" />

          {/* Ações */}
          <div className="flex flex-col gap-2">
            <SubmitBtn />
            <Link href="/propostas">
              <button type="button" className="w-full h-9 rounded-lg border-[1.5px] border-border bg-card text-small font-medium text-foreground hover:border-[#CBD5E1] transition-colors">
                Cancelar
              </button>
            </Link>
          </div>

          {/* Info */}
          <div className="bg-seibt-blue-light dark:bg-[#2a3c52] border border-seibt-blue/40 rounded-xl p-3.5">
            <div className="flex items-start gap-2">
              <FileText className="h-3.5 w-3.5 text-seibt-blue mt-0.5 shrink-0" />
              <p className="text-caption text-[#1D4ED8] leading-relaxed">
                A proposta é criada como <strong>Rascunho</strong>. Adicione itens e gere o PDF quando estiver pronta para envio.
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
