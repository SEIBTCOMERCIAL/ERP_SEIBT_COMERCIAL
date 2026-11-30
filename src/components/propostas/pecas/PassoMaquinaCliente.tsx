"use client";

import { useRef } from "react";
import { Plus, Upload } from "lucide-react";
import type { MaquinaCliente } from "@/types/database";
import { campoCls, cartaoCls, rotuloCls, TituloPasso } from "../assistente/ui";

const MODELOS = ["MGHS 1200A2", "MGHS 800A", "MGHS 600A", "TPS 800", "TPS 600", "ES75", "AS 900"];

/** Passo 2: máquina do cliente (filtra as peças compatíveis), moeda e cadastro de nova máquina. */
export function PassoMaquinaCliente(p: {
  cliente: { razao_social: string | null; nome_fantasia: string | null; cidade: string | null; estado: string | null };
  maquinas: MaquinaCliente[]; selecionada: MaquinaCliente | null; aoSelecionar: (m: MaquinaCliente) => void;
  moeda: "BRL" | "USD"; aoMoeda: (m: "BRL" | "USD") => void; taxaDolar: number;
  novaAberta: boolean; aoNovaAberta: (v: boolean) => void;
  novoModelo: string; aoNovoModelo: (v: string) => void;
  novoNumSerie: string; aoNovoNumSerie: (v: string) => void;
  novoAno: string; aoNovoAno: (v: string) => void;
  plaqueta: File | null; aoPlaqueta: (f: File | null) => void;
  aoCadastrar: () => void;
}) {
  const arquivo = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-4">
      <TituloPasso titulo="Máquina do cliente" texto="As peças do catálogo são filtradas pelo modelo escolhido." />
      <dl className={`${cartaoCls} grid grid-cols-2 gap-4 md:grid-cols-4`}>
        <div><dt className="text-caption text-muted-foreground">Cliente</dt><dd className="text-body font-medium text-foreground">{p.cliente.razao_social ?? p.cliente.nome_fantasia}</dd></div>
        <div><dt className="text-caption text-muted-foreground">Cidade / UF</dt><dd className="text-body text-foreground">{[p.cliente.cidade, p.cliente.estado].filter(Boolean).join(" · ") || "—"}</dd></div>
        <div>
          <dt className="text-caption text-muted-foreground">Moeda</dt>
          <dd className="mt-0.5 inline-flex gap-1" role="group" aria-label="Moeda">
            {(["BRL", "USD"] as const).map((m) => (
              <button key={m} type="button" onClick={() => p.aoMoeda(m)} aria-pressed={p.moeda === m}
                className={`h-7 rounded-md border px-2.5 text-caption font-medium ${p.moeda === m ? "border-seibt-navy bg-seibt-navy text-white" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}>{m}</button>
            ))}
          </dd>
        </div>
        <div><dt className="text-caption text-muted-foreground">Câmbio USD</dt><dd className="font-mono text-body text-foreground">R$ {p.taxaDolar.toFixed(2)}</dd></div>
      </dl>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {p.maquinas.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => p.aoSelecionar(m)} aria-pressed={p.selecionada?.id === m.id}
              className={`w-full rounded-xl border p-4 text-left ${p.selecionada?.id === m.id ? "border-seibt-blue bg-seibt-blue-light ring-1 ring-seibt-blue/30 dark:bg-[#2a3c52]" : "border-border bg-card hover:bg-muted"}`}>
              <p className="text-body font-medium text-foreground">{m.modelo ?? "Modelo desconhecido"}</p>
              <p className="mt-0.5 text-caption text-muted-foreground">{m.numero_serie ? `Série: ${m.numero_serie}` : "Sem nº de série"}{m.ano_fabricacao ? ` · ${m.ano_fabricacao}` : ""}</p>
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => p.aoNovaAberta(!p.novaAberta)} aria-expanded={p.novaAberta}
            className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border p-4 text-left hover:bg-muted">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted"><Plus className="h-4 w-4 text-foreground" aria-hidden /></span>
            <span><span className="block text-body font-medium text-foreground">Cadastrar nova máquina</span><span className="text-caption text-muted-foreground">Informe o modelo ou envie a foto da plaqueta</span></span>
          </button>
        </li>
      </ul>

      {p.novaAberta && (
        <section className={`${cartaoCls} flex flex-col gap-4`} aria-label="Nova máquina">
          <button type="button" onClick={() => arquivo.current?.click()} className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-border p-5 text-center hover:bg-muted">
            <input ref={arquivo} type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => p.aoPlaqueta(e.target.files?.[0] ?? null)} />
            {p.plaqueta ? <span className="text-body font-medium text-foreground">{p.plaqueta.name}</span> : (
              <>
                <Upload className="h-5 w-5 text-muted-foreground" aria-hidden />
                <span className="text-body text-foreground">Clique para escolher a foto da plaqueta</span>
                <span className="text-caption text-muted-foreground">JPG, PNG ou PDF · até 10 MB</span>
              </>
            )}
          </button>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className={rotuloCls}><span>Modelo<span className="text-danger"> *</span></span>
              <select value={p.novoModelo} onChange={(e) => p.aoNovoModelo(e.target.value)} className={campoCls}>
                <option value="">Selecione</option>
                {MODELOS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
            <label className={rotuloCls}>Nº de série<input value={p.novoNumSerie} onChange={(e) => p.aoNovoNumSerie(e.target.value)} placeholder="Ex.: 800-2024-031" className={campoCls} /></label>
            <label className={rotuloCls}>Ano<input value={p.novoAno} onChange={(e) => p.aoNovoAno(e.target.value)} placeholder="2024" className={campoCls} /></label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => p.aoNovaAberta(false)} className="h-9 rounded-lg border border-border bg-card px-4 text-label text-foreground hover:bg-muted">Cancelar</button>
            <button type="button" onClick={p.aoCadastrar} disabled={!p.novoModelo} className="h-9 rounded-lg bg-seibt-navy px-4 text-label text-white hover:bg-seibt-navy-dark disabled:opacity-50">Cadastrar máquina</button>
          </div>
        </section>
      )}
    </div>
  );
}
