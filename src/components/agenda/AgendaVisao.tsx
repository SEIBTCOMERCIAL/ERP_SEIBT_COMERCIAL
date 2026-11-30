import Link from "next/link";
import { AlignLeft, ChevronLeft, ChevronRight, Mail, MapPin, MessageSquare, Phone, Snowflake, Video } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { TemperaturaBadge } from "@/components/propostas/StatusBadge";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Marcador } from "@/components/ui/marcador";

const CANAIS: Record<string, { rotulo: string; Icone: React.ElementType }> = {
  whatsapp: { rotulo: "WhatsApp", Icone: MessageSquare }, telefone: { rotulo: "Telefone", Icone: Phone }, email: { rotulo: "E-mail", Icone: Mail },
  visita: { rotulo: "Visita", Icone: MapPin }, video: { rotulo: "Vídeo", Icone: Video }, sms: { rotulo: "SMS", Icone: AlignLeft }, outro: { rotulo: "Outro", Icone: AlignLeft },
};
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const mesParam = (a: number, m: number) => `${a}-${String(m).padStart(2, "0")}`;
const somarDias = (iso: string, dias: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); };
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

export interface CompromissoAgenda {
  chave: string; data: string; propostaId: string; numero: string; cliente: string | null;
  tipo: string; canal: string | null; motivo: string | null; temperatura: string | null; congelada: boolean;
}
export interface PropostaParada { id: string; numero_completo: string; atualizado_em: string; cliente: string | null }

/** Tela da Agenda (só exibição): recebe os compromissos já montados pela página. */
export function AgendaVisao({ hoje, ano, mes, compromissos, diasComAcao, p7, p15 }: {
  hoje: string; ano: number; mes: number; compromissos: CompromissoAgenda[]; diasComAcao: number[]; p7: PropostaParada[]; p15: PropostaParada[];
}) {
  const ate7 = somarDias(hoje, 7);
  const atrasados = compromissos.filter((c) => c.data < hoje);
  const deHoje = compromissos.filter((c) => c.data === hoje);
  const proximos = compromissos.filter((c) => c.data > hoje && c.data <= ate7);
  const porDia = new Map<string, CompromissoAgenda[]>();
  for (const c of proximos) porDia.set(c.data, [...(porDia.get(c.data) ?? []), c]);

  // Calendário do mês exibido
  const diasComAtividade = new Set(diasComAcao);
  const inicioSemana = (new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay() + 6) % 7;
  const totalDias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const celulas: Array<number | null> = [...Array(inicioSemana).fill(null), ...Array.from({ length: totalDias }, (_, i) => i + 1)];
  while (celulas.length % 7) celulas.push(null);
  const diaHoje = Number(hoje.slice(0, 4)) === ano && Number(hoje.slice(5, 7)) === mes ? Number(hoje.slice(8, 10)) : -1;
  const anterior = mes === 1 ? mesParam(ano - 1, 12) : mesParam(ano, mes - 1);
  const seguinte = mes === 12 ? mesParam(ano + 1, 1) : mesParam(ano, mes + 1);

  const Linha = ({ c, atraso }: { c: CompromissoAgenda; atraso?: boolean }) => {
    const canal = c.canal ? CANAIS[c.canal] ?? CANAIS.outro : null;
    const Icone = c.congelada ? Snowflake : canal?.Icone ?? AlignLeft;
    const dias = diasEntre(c.data, hoje);
    return (
      <li className="flex gap-3 py-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" title={c.congelada ? "Proposta congelada" : canal?.rotulo}><Icone className="h-3.5 w-3.5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link href={`/propostas/${c.propostaId}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{c.numero}</Link>
            <span className="text-body text-foreground">{c.tipo}</span>
            {c.temperatura && <TemperaturaBadge temperatura={c.temperatura} />}
          </p>
          {c.cliente && <p className="truncate text-small text-muted-foreground">{c.cliente}</p>}
          {c.motivo && <p className="truncate text-caption text-muted-foreground">{c.motivo}</p>}
        </div>
        {atraso && <span className="shrink-0 text-caption font-medium text-danger-text dark:text-red-300">{dias === 1 ? "há 1 dia" : `há ${dias} dias`}</span>}
      </li>
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Agenda</h1>
          <p className="text-small text-muted-foreground">{new Date(`${hoje}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p>
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-muted-foreground" aria-label="Resumo">
          {atrasados.length > 0 && <Marcador tom="negativo">{atrasados.length} {atrasados.length === 1 ? "atrasado" : "atrasados"}</Marcador>}
          <Marcador tom="positivo">{deHoje.length} para hoje</Marcador>
          <Marcador tom="neutro">{proximos.length} nos próximos 7 dias</Marcador>
          {p7.length + p15.length > 0 && <Marcador tom="atencao">{p7.length + p15.length} paradas</Marcador>}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_288px]">
        <div className="flex min-w-0 flex-col gap-4">
          {atrasados.length > 0 && (
            <section className="rounded-xl border border-border bg-card px-4 sm:px-5" aria-label="Atrasados">
              <h2 className="flex items-center gap-2 border-b border-border py-3 text-label text-foreground">Atrasados <span className="text-caption font-normal text-danger-text dark:text-red-300">{atrasados.length}</span></h2>
              <ul className="divide-y divide-border/70">{atrasados.map((c) => <Linha key={c.chave} c={c} atraso />)}</ul>
            </section>
          )}

          <section className="rounded-xl border border-border bg-card px-4 sm:px-5" aria-label="Hoje">
            <h2 className="flex items-center gap-2 border-b border-border py-3 text-label text-foreground">Hoje <span className="text-caption font-normal text-muted-foreground">{deHoje.length}</span></h2>
            {deHoje.length === 0 ? <p className="py-6 text-center text-small text-muted-foreground">Nenhuma ação agendada para hoje.</p> : <ul className="divide-y divide-border/70">{deHoje.map((c) => <Linha key={c.chave} c={c} />)}</ul>}
          </section>

          {porDia.size > 0 && (
            <section className="rounded-xl border border-border bg-card px-4 sm:px-5" aria-label="Próximos 7 dias">
              <h2 className="border-b border-border py-3 text-label text-foreground">Próximos 7 dias</h2>
              {Array.from(porDia.entries()).map(([dia, itens]) => (
                <div key={dia} className="border-b border-border/70 py-2 last:border-0">
                  <p className="pt-1 text-caption font-medium text-muted-foreground">{new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" })}</p>
                  <ul className="divide-y divide-border/60">{itens.map((c) => <Linha key={c.chave} c={c} />)}</ul>
                </div>
              ))}
            </section>
          )}

          {compromissos.length === 0 && <EstadoVazio titulo="Nenhum compromisso agendado" texto="As próximas ações registradas nos follow-ups das propostas aparecem aqui." />}

          {(p15.length > 0 || p7.length > 0) && (
            <section className="rounded-xl border border-border bg-card px-4 sm:px-5" aria-label="Propostas paradas">
              <h2 className="border-b border-border py-3 text-label text-foreground">Propostas paradas</h2>
              {[{ rotulo: "Sem alteração há 15 dias ou mais", lista: p15, tom: "negativo" as const }, { rotulo: "Sem alteração há 7 a 14 dias", lista: p7, tom: "atencao" as const }].filter((g) => g.lista.length).map((g) => (
                <div key={g.rotulo} className="border-b border-border/70 py-2 last:border-0">
                  <p className="pt-1"><Marcador tom={g.tom}>{g.rotulo} ({g.lista.length})</Marcador></p>
                  <ul className="divide-y divide-border/60">
                    {g.lista.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5">
                        <Link href={`/propostas/${p.id}`} className="font-mono text-small font-medium text-seibt-blue hover:underline">{p.numero_completo}</Link>
                        {p.cliente && <span className="order-last w-full min-w-0 truncate text-small text-muted-foreground sm:order-none sm:w-auto sm:flex-1">{p.cliente}</span>}
                        <span className="ml-auto text-caption text-muted-foreground">Atualizada em {formatDate(p.atualizado_em)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-border bg-card" aria-label="Calendário">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <Link href={`/agenda?m=${anterior}`} aria-label="Mês anterior" className="flex h-8 w-8 items-center justify-center rounded-lg border border-border hover:bg-muted"><ChevronLeft className="h-4 w-4" aria-hidden /></Link>
            <p className="text-label text-foreground">{MESES[mes - 1]} {ano}</p>
            <Link href={`/agenda?m=${seguinte}`} aria-label="Próximo mês" className="flex h-8 w-8 items-center justify-center rounded-lg border border-border hover:bg-muted"><ChevronRight className="h-4 w-4" aria-hidden /></Link>
          </div>
          <div className="p-3">
            <div className="mb-1 grid grid-cols-7">{["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => <div key={i} className="flex h-8 items-center justify-center text-caption text-muted-foreground">{d}</div>)}</div>
            <div className="grid grid-cols-7 gap-0.5">
              {celulas.map((dia, i) => {
                const ativo = dia !== null && diasComAtividade.has(dia);
                const ehHoje = dia === diaHoje;
                return (
                  <div key={i} className={`relative flex h-8 items-center justify-center rounded-lg text-small ${dia === null ? "" : ehHoje ? "bg-seibt-navy font-medium text-white dark:bg-seibt-blue" : "text-foreground"}`}>
                    {dia}
                    {ativo && <span className={`absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${ehHoje ? "bg-white" : "bg-seibt-blue"}`} aria-hidden />}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 pb-3 text-caption text-muted-foreground">
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-seibt-navy dark:bg-seibt-blue" aria-hidden />Hoje</span>
            <span className="flex items-center gap-1"><span className="inline-block h-1.5 w-1.5 rounded-full bg-seibt-blue" aria-hidden />Ação agendada</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
