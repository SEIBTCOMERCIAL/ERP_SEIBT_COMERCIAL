"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronRight, Loader2, RotateCcw, Search } from "lucide-react";
import { buscarClientesSeletor, type ClienteOpcao } from "@/app/actions/clientes-busca";
import { localizacao, rotuloDocumento } from "@/lib/clientes/filtros";
import { paraMaiusculas } from "@/lib/texto/maiusculas";
import { aplicarMaiusculas, valorMaiusculo } from "@/components/ui/maiusculas";

const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

function Linha({ c }: { c: ClienteOpcao }) {
  const doc = rotuloDocumento(c.cnpj, c.pais);
  const razaoDiferente = c.nome_fantasia && c.razao_social && paraMaiusculas(c.razao_social) !== paraMaiusculas(c.nome);
  return (
    <span className="flex min-w-0 flex-1 flex-col text-left">
      <span className="break-words text-body font-medium text-foreground">{paraMaiusculas(c.nome)}</span>
      <span className="flex flex-wrap gap-x-3 text-caption text-muted-foreground">
        {doc && <span className="font-mono">{doc}</span>}
        <span>{paraMaiusculas(localizacao(c))}</span>
        {razaoDiferente && <span className="truncate">{paraMaiusculas(c.razao_social)}</span>}
      </span>
    </span>
  );
}

/**
 * Seletor pesquisável de cliente: ao abrir mostra os recentes; a busca vale para toda a carteira acessível
 * (nome, nome fantasia, CNPJ com ou sem pontuação, cidade), 10 por vez. Nunca escolhe sozinho o primeiro resultado.
 */
export function SeletorCliente({ recentes, inicial, aoSelecionar }: {
  recentes: ClienteOpcao[];
  inicial: ClienteOpcao | null;
  aoSelecionar: (c: ClienteOpcao | null) => void;
}) {
  const [escolhido, setEscolhido] = useState<ClienteOpcao | null>(inicial);
  const [texto, setTexto] = useState("");
  const [itens, setItens] = useState<ClienteOpcao[]>([]);
  const [total, setTotal] = useState(0);
  const [temMais, setTemMais] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(-1);
  const [tentativa, setTentativa] = useState(0);
  const versao = useRef(0);
  const campo = useRef<HTMLInputElement>(null);
  const trocar = useRef<HTMLButtonElement>(null);
  const idLista = useId();
  const idRotulo = useId();

  const termo = texto.trim();
  const buscando = termo.length >= 2;
  const lista = buscando ? itens : recentes;

  // Busca no servidor com pequena espera; respostas antigas são descartadas.
  useEffect(() => {
    if (!buscando) { setItens([]); setErro(null); setCarregando(false); setTemMais(false); return; }
    const minha = ++versao.current;
    setCarregando(true);
    const t = setTimeout(() => {
      buscarClientesSeletor(termo, 1)
        .then((r) => {
          if (minha !== versao.current) return;
          setCarregando(false);
          if (!r.ok) { setErro(r.erro); return; }
          setErro(null); setItens(r.itens); setTotal(r.total); setTemMais(r.temMais); setPagina(1); setAtivo(-1);
        })
        .catch(() => { if (minha === versao.current) { setCarregando(false); setErro("Não foi possível buscar os clientes. Tente novamente."); } });
    }, 300);
    return () => clearTimeout(t);
  }, [termo, buscando, tentativa]);

  function carregarMais() {
    const minha = ++versao.current;
    setCarregando(true);
    buscarClientesSeletor(termo, pagina + 1)
      .then((r) => {
        if (minha !== versao.current) return;
        setCarregando(false);
        if (!r.ok) { setErro(r.erro); return; }
        setItens((a) => [...a, ...r.itens.filter((n) => !a.some((x) => x.id === n.id))]); setTemMais(r.temMais); setPagina(pagina + 1);
      })
      .catch(() => { if (minha === versao.current) { setCarregando(false); setErro("Não foi possível carregar mais resultados."); } });
  }

  const focar = useRef<"trocar" | "campo" | null>(null);
  // Depois de escolher, o foco vai para "Trocar cliente"; depois de trocar, volta para a busca.
  useEffect(() => {
    if (focar.current === "trocar") trocar.current?.focus();
    if (focar.current === "campo") campo.current?.focus();
    focar.current = null;
  }, [escolhido]);

  function escolher(c: ClienteOpcao) {
    focar.current = "trocar";
    setEscolhido(c); aoSelecionar(c); setTexto(""); setAtivo(-1);
  }

  function teclado(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((a) => Math.min(a + 1, lista.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((a) => Math.max(a - 1, -1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (ativo >= 0 && lista[ativo]) escolher(lista[ativo]); }
    else if (e.key === "Escape") { setTexto(""); setAtivo(-1); }
  }

  if (escolhido) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-seibt-blue/40 bg-seibt-blue-light px-3 py-2.5 dark:bg-[#2a3c52]">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-seibt-navy text-white"><Check className="h-4 w-4" aria-hidden /></span>
        <Linha c={escolhido} />
        <button ref={trocar} type="button" onClick={() => { focar.current = "campo"; setEscolhido(null); aoSelecionar(null); }}
          className="shrink-0 text-label text-seibt-blue hover:underline">Trocar cliente</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input ref={campo} value={texto} onChange={(e) => setTexto(valorMaiusculo(e))} onCompositionEnd={(e) => setTexto(aplicarMaiusculas(e.currentTarget))}
          onKeyDown={teclado} autoComplete="off" autoCapitalize="characters" role="combobox" aria-expanded="true" aria-controls={idLista} aria-labelledby={idRotulo}
          aria-activedescendant={ativo >= 0 && lista[ativo] ? `${idLista}-${lista[ativo].id}` : undefined}
          placeholder="BUSQUE POR EMPRESA, CNPJ OU CIDADE" className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-9 text-body text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-seibt-blue" />
        {carregando && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Buscando" />}
      </div>
      <span id={idRotulo} className="sr-only">Cliente da proposta</span>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/50 px-3 py-2 text-caption text-muted-foreground">
          <span>{buscando ? "Resultados da busca" : "Clientes recentes"}</span>
          {buscando && !erro && !carregando && <span aria-live="polite">{itens.length} de {total} encontrados</span>}
        </div>
        <ul id={idLista} role="listbox" aria-label={buscando ? "Resultados da busca de clientes" : "Clientes recentes"} className="max-h-80 overflow-y-auto">
          {lista.map((c, i) => (
            <li key={c.id} id={`${idLista}-${c.id}`} role="option" aria-selected={i === ativo}>
              <button type="button" tabIndex={-1} onClick={() => escolher(c)} onMouseEnter={() => setAtivo(i)}
                className={`flex w-full items-center gap-3 border-b border-border/60 px-3 py-2.5 last:border-0 ${i === ativo ? "bg-muted" : "hover:bg-muted/60"}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-medium text-muted-foreground" aria-hidden>{iniciais(paraMaiusculas(c.nome))}</span>
                <Linha c={c} />
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {erro && (
          <div role="alert" className="flex items-center justify-between gap-2 px-3 py-3 text-small text-danger-text dark:text-red-300">
            <span>{erro}</span>
            <button type="button" onClick={() => setTentativa((t) => t + 1)} className="inline-flex items-center gap-1 text-label text-seibt-blue hover:underline"><RotateCcw className="h-3.5 w-3.5" aria-hidden />Tentar de novo</button>
          </div>
        )}
        {!erro && buscando && !carregando && itens.length === 0 && (
          <p className="px-3 py-5 text-center text-small text-muted-foreground">Nenhum cliente encontrado. Tente outro nome, CNPJ ou cidade.</p>
        )}
        {!buscando && recentes.length === 0 && (
          <p className="px-3 py-5 text-center text-small text-muted-foreground">Você ainda não tem clientes recentes. Digite ao menos 2 letras para buscar em toda a carteira.</p>
        )}
        {buscando && temMais && !erro && (
          <button type="button" disabled={carregando} onClick={carregarMais} className="w-full border-t border-border px-3 py-2.5 text-label text-seibt-blue hover:bg-muted disabled:opacity-50">Mostrar mais resultados</button>
        )}
      </div>
      <p className="text-caption text-muted-foreground">A busca considera toda a carteira que você pode acessar. Use as setas e Enter para escolher.</p>
    </div>
  );
}
