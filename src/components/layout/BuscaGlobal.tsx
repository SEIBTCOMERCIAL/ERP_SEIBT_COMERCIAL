"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Package, Search, Users } from "lucide-react";
import { buscaGlobal, type ResultadoBusca } from "@/app/actions/busca-global";
import { Janela } from "@/components/ui/janela";

const ICONE = { Clientes: Users, Propostas: FileText, Produtos: Package } as const;

/** Busca do topo (Ctrl+K ou ⌘K): clientes, propostas e produtos num só lugar. */
export function BuscaGlobal({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  if (!aberta) return null;
  return <Painel aoFechar={aoFechar} />;
}

function Painel({ aoFechar }: { aoFechar: () => void }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [itens, setItens] = useState<ResultadoBusca[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(0);
  const versao = useRef(0);

  useEffect(() => {
    const termo = texto.trim();
    if (termo.length < 2) { setItens([]); setErro(null); setCarregando(false); return; }
    const minha = ++versao.current;
    setCarregando(true);
    const t = setTimeout(() => {
      buscaGlobal(termo)
        .then((r) => { if (minha !== versao.current) return; setCarregando(false); if (r.ok) { setItens(r.itens); setErro(null); setAtivo(0); } else setErro(r.erro); })
        .catch(() => { if (minha === versao.current) { setCarregando(false); setErro("Não foi possível buscar. Tente novamente."); } });
    }, 250);
    return () => clearTimeout(t);
  }, [texto]);

  function ir(i: ResultadoBusca) { aoFechar(); router.push(i.href); }

  function teclado(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((a) => Math.min(a + 1, itens.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && itens[ativo]) { e.preventDefault(); ir(itens[ativo]); }
  }

  const grupos = (["Clientes", "Propostas", "Produtos"] as const).map((g) => ({ nome: g, itens: itens.filter((i) => i.grupo === g) })).filter((g) => g.itens.length > 0);

  return (
    <Janela titulo="Buscar" aoFechar={aoFechar} largura="max-w-xl">
      <div onKeyDown={teclado}>
        <div className="relative border-b border-border">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar clientes, propostas e produtos" placeholder="Cliente, número da proposta, código ou descrição do produto"
            className="h-12 w-full bg-transparent pl-12 pr-10 text-body text-foreground outline-none" />
          {carregando && <Loader2 className="absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Buscando" />}
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2" role="listbox" aria-label="Resultados">
          {erro && <p role="alert" className="px-3 py-3 text-small text-danger-text">{erro}</p>}
          {!erro && texto.trim().length < 2 && <p className="px-3 py-6 text-center text-small text-muted-foreground">Digite ao menos 2 letras.</p>}
          {!erro && texto.trim().length >= 2 && !carregando && itens.length === 0 && <p className="px-3 py-6 text-center text-small text-muted-foreground">Nada encontrado para “{texto.trim()}”.</p>}
          {grupos.map((g) => {
            const Icone = ICONE[g.nome];
            return (
              <div key={g.nome} className="mb-1">
                <p className="px-3 pb-1 pt-2 text-caption font-medium text-muted-foreground">{g.nome}</p>
                {g.itens.map((i) => {
                  const idx = itens.indexOf(i);
                  return (
                    <button key={`${i.grupo}-${i.id}`} type="button" role="option" aria-selected={idx === ativo} onMouseEnter={() => setAtivo(idx)} onClick={() => ir(i)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${idx === ativo ? "bg-muted" : ""}`}>
                      <Icone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1"><span className="block truncate text-body text-foreground">{i.titulo}</span>{i.detalhe && <span className="block truncate text-caption text-muted-foreground">{i.detalhe}</span>}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </Janela>
  );
}
