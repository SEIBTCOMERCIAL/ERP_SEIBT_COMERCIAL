"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search, SlidersHorizontal } from "lucide-react";
import { filtrosAtivos, montarQuery, ORDENS, TAMANHOS_PAGINA, type FiltrosCarteira, type Ordem } from "@/lib/clientes/filtros";
import { aplicarMaiusculas, valorMaiusculo } from "@/components/ui/maiusculas";

const campo = "h-10 w-full rounded-lg border border-border bg-card px-3 text-body text-foreground outline-none focus:border-seibt-blue";
const rotulo = "flex flex-col gap-1 text-caption font-medium text-muted-foreground";

/** Barra da carteira: busca (com pequena espera), atalho por estado, painel de filtros e limpeza. Tudo vai para o endereço da página. */
export function CarteiraFiltros({ filtros, estados, paises, responsaveis, representantes, indicadoresDisponiveis }: {
  filtros: FiltrosCarteira;
  estados: string[];
  paises: string[];
  responsaveis: Array<{ id: string; nome: string }>;
  representantes: Array<{ id: string; nome: string }>;
  indicadoresDisponiveis: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(filtros.q);
  const [aberto, setAberto] = useState(filtrosAtivos(filtros) > 0);
  const ultimaBusca = useRef(filtros.q);

  const ir = (parcial: Partial<FiltrosCarteira>) => {
    const prox = { ...filtros, q: busca, ...parcial, pagina: "pagina" in parcial ? parcial.pagina : 1 };
    iniciar(() => router.replace(`${pathname}${montarQuery(prox)}`, { scroll: false }));
  };

  useEffect(() => {
    if (busca === ultimaBusca.current) return;
    const t = setTimeout(() => { ultimaBusca.current = busca; ir({ q: busca }); }, 350);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);
  useEffect(() => { setBusca(filtros.q); ultimaBusca.current = filtros.q; }, [filtros.q]);

  const ativos = filtrosAtivos(filtros);
  const algumFiltro = ativos > 0 || Boolean(filtros.q || filtros.estado);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" value={busca} onChange={(e) => setBusca(valorMaiusculo(e))} onCompositionEnd={(e) => setBusca(aplicarMaiusculas(e.currentTarget))} autoCapitalize="characters"
            aria-label="Buscar na carteira por empresa, CNPJ, cidade ou país" placeholder="EMPRESA, CNPJ, CIDADE OU PAÍS" className={`${campo} pl-9 pr-9`} />
          {pendente && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Carregando" />}
        </div>
        <select value={filtros.estado} onChange={(e) => ir({ estado: e.target.value })} aria-label="Filtrar por estado" className={`${campo} w-auto min-w-[9rem]`}>
          <option value="">Todos os estados</option>
          {estados.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
        </select>
        <button type="button" onClick={() => setAberto(!aberto)} aria-expanded={aberto} aria-controls="filtros-carteira"
          className="flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-label text-foreground hover:bg-muted">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />Filtros
          {ativos > 0 && <span className="rounded-full bg-seibt-navy px-1.5 text-caption font-semibold text-white" aria-label={`${ativos} filtros ativos`}>{ativos}</span>}
        </button>
        {algumFiltro && (
          <button type="button" onClick={() => { setBusca(""); ultimaBusca.current = ""; iniciar(() => router.replace(`${pathname}${montarQuery({ tamanho: filtros.tamanho, ordem: filtros.ordem })}`, { scroll: false })); }}
            className="text-label text-seibt-blue hover:underline">Limpar filtros</button>
        )}
      </div>

      {aberto && (
        <div id="filtros-carteira" className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={rotulo}>País
            <select value={filtros.pais} onChange={(e) => ir({ pais: e.target.value })} className={campo}>
              <option value="">Todos os países</option>
              {paises.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label className={rotulo}>Responsável
            <select value={filtros.responsavel} onChange={(e) => ir({ responsavel: e.target.value })} className={campo}>
              <option value="">Todos os responsáveis</option>
              {responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
            </select>
          </label>
          <label className={rotulo}>Representante
            <select value={filtros.representante} onChange={(e) => ir({ representante: e.target.value })} className={campo}>
              <option value="">Todos os representantes</option>
              {representantes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
            </select>
          </label>
          <label className={rotulo}>Situação do cadastro
            <select value={filtros.situacao} onChange={(e) => ir({ situacao: e.target.value as FiltrosCarteira["situacao"] })} className={campo}>
              <option value="">Todas as situações</option>
              <option value="ativo">Ativo</option><option value="prospect">Prospect</option><option value="inativo">Inativo</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-body text-foreground">
            <input type="checkbox" className="h-4 w-4 accent-seibt-navy" checked={filtros.abertas} disabled={!indicadoresDisponiveis} onChange={(e) => ir({ abertas: e.target.checked })} />
            Com propostas abertas
          </label>
          <label className="flex items-center gap-2 text-body text-foreground">
            <input type="checkbox" className="h-4 w-4 accent-seibt-navy" checked={filtros.atrasado} disabled={!indicadoresDisponiveis} onChange={(e) => ir({ atrasado: e.target.checked })} />
            Com retorno atrasado
          </label>
          <label className={rotulo}>Ordenar por
            <select value={filtros.ordem} onChange={(e) => ir({ ordem: e.target.value as Ordem })} className={campo}>
              {(Object.keys(ORDENS) as Ordem[]).filter((o) => indicadoresDisponiveis || o === "nome" || o === "cidade").map((o) => <option key={o} value={o}>{ORDENS[o]}</option>)}
            </select>
          </label>
          {!indicadoresDisponiveis && <p className="text-caption text-muted-foreground sm:col-span-2 lg:col-span-4">Os filtros de propostas abertas e retorno atrasado e a busca sem acentos dependem da atualização do banco (arquivo 036), ainda não aplicada.</p>}
        </div>
      )}
    </div>
  );
}

/** Seleção de quantos clientes por página (25, 50 ou 100). */
export function TamanhoPagina({ filtros }: { filtros: FiltrosCarteira }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="flex items-center gap-2 text-small text-muted-foreground">Por página
      <select value={filtros.tamanho} onChange={(e) => router.replace(`${pathname}${montarQuery({ ...filtros, tamanho: Number(e.target.value) as FiltrosCarteira["tamanho"], pagina: 1 })}`, { scroll: false })}
        className="h-9 rounded-lg border border-border bg-card px-2 text-body text-foreground">
        {TAMANHOS_PAGINA.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
    </label>
  );
}

/** Guarda e devolve a posição de leitura da carteira ao voltar do detalhe de um cliente. */
export function MemoriaRolagem({ chave }: { chave: string }) {
  useEffect(() => {
    const k = `carteira-rolagem:${chave}`;
    try {
      const salvo = sessionStorage.getItem(k);
      if (salvo) { window.scrollTo(0, Number(salvo)); sessionStorage.removeItem(k); }
    } catch { /* sem armazenamento */ }
    const guardar = (e: MouseEvent) => {
      const alvo = (e.target as HTMLElement | null)?.closest("a[data-cliente]");
      if (alvo) { try { sessionStorage.setItem(k, String(window.scrollY)); } catch { /* ignora */ } }
    };
    document.addEventListener("click", guardar, true);
    return () => document.removeEventListener("click", guardar, true);
  }, [chave]);
  return null;
}
