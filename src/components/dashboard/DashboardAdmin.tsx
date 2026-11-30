import Link from "next/link";
import { formatCurrency, formatDate } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/propostas/crm";
import type { Compromisso } from "@/lib/dashboard/indicadores";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Marcador, type TomMarcador } from "@/components/ui/marcador";
import { cabecalhoTabela } from "@/components/ui/tabela-base";

const cartao = "rounded-xl border border-border bg-card px-4 py-3";
const bloco = "rounded-xl border border-border bg-card p-4 sm:p-5";
const tomMeta = (p: number | null): TomMarcador => (p === null ? "neutro" : p >= 80 ? "positivo" : p >= 50 ? "atencao" : "negativo");
// Datas sem horário (AAAA-MM-DD): mostradas como estão, sem virar o dia anterior pelo fuso.
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const valorDe = (p: { valor_total: number | null; moeda: string }) => (p.valor_total != null ? formatCurrency(p.valor_total, p.moeda === "USD" ? "USD" : "BRL") : "—");
const usd = (v: number) => (v > 0 ? ` + ${formatCurrency(v, "USD")}` : "");

function Cartao({ rotulo, valor, apoio, barra }: { rotulo: string; valor: string; apoio?: string; barra?: number }) {
  return (
    <div className={cartao}>
      <p className="text-caption text-muted-foreground">{rotulo}</p>
      <p className="mt-0.5 text-title tabular-nums text-foreground">{valor}</p>
      {barra !== undefined && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-seibt-navy dark:bg-seibt-blue" style={{ width: `${Math.min(100, Math.max(0, barra))}%` }} /></div>}
      {apoio && <p className="mt-0.5 text-caption text-muted-foreground">{apoio}</p>}
    </div>
  );
}

function Cabecalho({ titulo, mes }: { titulo: string; mes: string }) {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{titulo}</h1>
      <p className="text-small text-muted-foreground">{mes.charAt(0).toUpperCase() + mes.slice(1)}</p>
    </header>
  );
}

export interface AlertaDashboard { texto: string; tom: TomMarcador; link: string }

export interface DadosAdmin {
  mes: string;
  funilAtivo: number; funilAtivoUsd: number; negociosAbertos: number;
  vendidoMes: number; vendidoMesUsd: number; vendidasMes: number;
  metaPct: number | null;
  conversao: number; ganhos: number; perdidos: number;
  funil: Array<{ status: string; rotulo: string; quantidade: number; valor: number }>;
  equipe: Array<{ id: string; nome: string; abertos: number; funil: number; metaPct: number | null }>;
  alertas: AlertaDashboard[];
}

/** Dashboard do administrador: números iguais aos da tela de Propostas (por negócio, sem duplicar alternativas). */
export function DashboardAdmin(d: DadosAdmin) {
  const maior = Math.max(1, ...d.funil.map((e) => e.valor));
  return (
    <div className="flex min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <Cabecalho titulo="Dashboard" mes={d.mes} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cartao rotulo="Funil ativo" valor={formatCurrency(d.funilAtivo)} apoio={`${d.negociosAbertos} ${d.negociosAbertos === 1 ? "negócio em aberto" : "negócios em aberto"}${usd(d.funilAtivoUsd)}`} />
        <Cartao rotulo="Vendido no mês" valor={formatCurrency(d.vendidoMes)} apoio={`${d.vendidasMes} ${d.vendidasMes === 1 ? "proposta" : "propostas"}${usd(d.vendidoMesUsd)}`} />
        <Cartao rotulo="Meta do mês" valor={d.metaPct === null ? "—" : `${d.metaPct}%`} barra={d.metaPct ?? undefined} apoio={d.metaPct === null ? "Sem meta cadastrada" : undefined} />
        <Cartao rotulo="Conversão" valor={`${d.conversao}%`} apoio={`${d.ganhos} ganhos · ${d.perdidos} perdidos (por negócio)`} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)]">
        <section className={bloco} aria-label="Funil por etapa">
          <h2 className="mb-3 text-label text-foreground">Funil por etapa</h2>
          {d.funil.length === 0 ? <p className="text-small text-muted-foreground">Nenhuma proposta em aberto.</p> : (
            <ul className="flex flex-col gap-3">
              {d.funil.map((e) => (
                <li key={e.status}>
                  <Link href={`/propostas?status=${e.status}`} className="flex items-baseline justify-between gap-2 text-body text-foreground hover:underline">
                    <span>{e.rotulo}</span><span className="text-caption text-muted-foreground">{e.quantidade} · {formatCurrency(e.valor)}</span>
                  </Link>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-seibt-navy dark:bg-seibt-blue" style={{ width: `${(e.valor / maior) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={bloco} aria-label="Precisa de atenção">
          <h2 className="mb-3 text-label text-foreground">Precisa de atenção</h2>
          {d.alertas.length === 0 ? <p className="text-small text-muted-foreground">Nada pendente agora.</p> : (
            <ul className="flex flex-col gap-2.5">
              {d.alertas.map((a) => (
                <li key={a.texto}><Link href={a.link} className="text-body text-foreground hover:underline"><Marcador tom={a.tom}><span className="text-body text-foreground">{a.texto}</span></Marcador></Link></li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${bloco} md:col-span-2 xl:col-span-1`} aria-label="Equipe">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-label text-foreground">Equipe</h2><Link href="/metas" className="text-small text-seibt-blue hover:underline">Ver metas</Link></div>
          {d.equipe.length === 0 ? <p className="text-small text-muted-foreground">Nenhum vendedor ativo.</p> : (<>
            <ul className="divide-y divide-border/70 sm:hidden">
              {d.equipe.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-body text-foreground">{v.nome}</p>
                    <p className="text-caption text-muted-foreground">{v.abertos} em aberto · {formatCurrency(v.funil)}</p>
                  </div>
                  <Marcador tom={tomMeta(v.metaPct)}>{v.metaPct === null ? "—" : `${v.metaPct}%`}</Marcador>
                </li>
              ))}
            </ul>
            <div className="-mx-4 hidden overflow-x-auto sm:-mx-5 sm:block">
              <table className="w-full min-w-[320px] text-body">
                <thead><tr><th className={`${cabecalhoTabela} pl-4 sm:pl-5`}>Vendedor</th><th className={`${cabecalhoTabela} text-right whitespace-nowrap`}>Em aberto</th><th className={`${cabecalhoTabela} text-right`}>Funil</th><th className={`${cabecalhoTabela} pr-4 text-right sm:pr-5`}>Meta</th></tr></thead>
                <tbody>
                  {d.equipe.map((v) => (
                    <tr key={v.id} className="border-t border-border/70">
                      <td className="whitespace-nowrap py-2.5 pl-4 pr-3 sm:pl-5">{v.nome}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{v.abertos}</td>
                      <td className="px-3 py-2.5 text-right text-small tabular-nums">{formatCurrency(v.funil)}</td>
                      <td className="py-2.5 pl-3 pr-4 text-right sm:pr-5"><Marcador tom={tomMeta(v.metaPct)}>{v.metaPct === null ? "—" : `${v.metaPct}%`}</Marcador></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>)}
        </section>
      </div>
    </div>
  );
}

export interface DadosVendedor {
  mes: string;
  metaPct: number | null; metaRealizado: number | null; metaTotal: number | null;
  abertos: number; funilAtivo: number;
  compromissos: Compromisso[];
  recentes: Array<{ id: string; numero_completo: string; status: string; valor_total: number | null; moeda: string; cliente: string | null; atualizado_em: string }>;
}

/** Dashboard de vendedor e representante: a própria meta, compromissos e propostas (só o que a pessoa já pode ver). */
export function DashboardVendedor(d: DadosVendedor) {
  const atrasados = d.compromissos.filter((c) => c.atrasado).length;
  const deHoje = d.compromissos.filter((c) => c.hoje).length;
  const proximos = d.compromissos.filter((c) => c.atrasado || c.hoje || c.data <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)).slice(0, 8);
  return (
    <div className="flex min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <Cabecalho titulo="Dashboard" mes={d.mes} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Cartao rotulo="Minha meta do mês" valor={d.metaPct === null ? "—" : `${d.metaPct}%`} barra={d.metaPct ?? undefined}
          apoio={d.metaTotal ? `${formatCurrency(d.metaRealizado ?? 0)} de ${formatCurrency(d.metaTotal)}` : "Sem meta cadastrada"} />
        <Cartao rotulo="Compromissos de hoje" valor={String(deHoje)} apoio={atrasados ? `${atrasados} ${atrasados === 1 ? "atrasado" : "atrasados"}` : "nenhum atrasado"} />
        <Cartao rotulo="Propostas em aberto" valor={String(d.abertos)} apoio={formatCurrency(d.funilAtivo)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={bloco} aria-label="Minhas propostas recentes">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-label text-foreground">Minhas propostas recentes</h2><Link href="/propostas" className="text-small text-seibt-blue hover:underline">Ver todas</Link></div>
          {d.recentes.length === 0 ? <EstadoVazio titulo="Nenhuma proposta ainda" texto="As propostas em que você é o responsável aparecem aqui." /> : (<>
            <ul className="divide-y divide-border/70 sm:hidden">
              {d.recentes.map((p) => (
                <li key={p.id} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link href={`/propostas/${p.id}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{p.numero_completo}</Link>
                    <span className="shrink-0 text-small tabular-nums text-foreground">{valorDe(p)}</span>
                  </div>
                  <p className="truncate text-small text-foreground">{p.cliente ?? "—"}</p>
                  <p className="text-caption text-muted-foreground">{STATUS_LABELS[p.status] ?? p.status} · atualizada em {formatDate(p.atualizado_em)}</p>
                </li>
              ))}
            </ul>
            <div className="-mx-4 hidden overflow-x-auto sm:-mx-5 sm:block">
              <table className="w-full min-w-[520px] text-body">
                <thead><tr><th className={`${cabecalhoTabela} pl-4 sm:pl-5`}>Proposta</th><th className={cabecalhoTabela}>Cliente</th><th className={`${cabecalhoTabela} text-right`}>Valor</th><th className={cabecalhoTabela}>Situação</th><th className={`${cabecalhoTabela} pr-4 sm:pr-5`}>Atualizada</th></tr></thead>
                <tbody>
                  {d.recentes.map((p) => (
                    <tr key={p.id} className="border-t border-border/70">
                      <td className="whitespace-nowrap py-2.5 pl-4 pr-3 sm:pl-5"><Link href={`/propostas/${p.id}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{p.numero_completo}</Link></td>
                      <td className="max-w-[14rem] truncate px-3 py-2.5 text-small text-foreground">{p.cliente ?? "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-small tabular-nums">{valorDe(p)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-small text-muted-foreground">{STATUS_LABELS[p.status] ?? p.status}</td>
                      <td className="py-2.5 pl-3 pr-4 text-caption text-muted-foreground sm:pr-5">{formatDate(p.atualizado_em)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>)}
        </section>

        <section className={bloco} aria-label="Próximos compromissos">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-label text-foreground">Próximos compromissos</h2><Link href="/agenda" className="text-small text-seibt-blue hover:underline">Agenda</Link></div>
          {proximos.length === 0 ? <p className="text-small text-muted-foreground">Nenhum compromisso nos próximos 7 dias.</p> : (
            <ul className="flex flex-col gap-2.5">
              {proximos.map((c) => (
                <li key={c.propostaId} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Marcador tom={c.atrasado ? "negativo" : c.hoje ? "positivo" : "neutro"}><Link href={`/propostas/${c.propostaId}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{c.numero}</Link></Marcador>
                    <p className="pl-3.5 text-small text-foreground">{c.tipo}</p>
                  </div>
                  <span className={`shrink-0 text-caption ${c.atrasado ? "text-danger-text dark:text-red-300" : "text-muted-foreground"}`}>{c.hoje ? "hoje" : diaMes(c.data)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
