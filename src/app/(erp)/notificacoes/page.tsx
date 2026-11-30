import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { marcarTodasLidas } from "@/app/actions/notificacoes";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { botaoSecundario } from "@/components/ui/estilos";

export const dynamic = "force-dynamic";

const TIPO_LABELS: Record<string, string> = {
  proposta: "Proposta",
  lead: "Lead",
  sistema: "Sistema",
  meta: "Meta",
  frete: "Frete",
};

interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  corpo: string | null;
  lida: boolean;
  link: string | null;
  criado_em: string;
}

export default async function NotificacoesPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as any;
  const { data: { user } } = await supabase.auth.getUser();

  const { data: notificacoes } = await supabase
    .from("notificacoes")
    .select("id, tipo, titulo, corpo, lida, entidade, entidade_id, link, criado_em")
    .eq("usuario_id", user?.id ?? "")
    .order("criado_em", { ascending: false })
    .limit(100);

  const rows = (notificacoes ?? []) as Notificacao[];
  const naoLidas = rows.filter((n) => !n.lida).length;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Notificações</h1>
          <p className="mt-0.5 text-small text-muted-foreground">
            {naoLidas > 0 ? `${naoLidas} ${naoLidas === 1 ? "não lida" : "não lidas"}` : "Tudo lido"} · {rows.length} no total
          </p>
        </div>
        {naoLidas > 0 && (
          <form action={marcarTodasLidas}>
            <button type="submit" className={botaoSecundario}>Marcar todas como lidas</button>
          </form>
        )}
      </header>

      {rows.length === 0 ? (
        <EstadoVazio icone={Bell} titulo="Nenhuma notificação recebida" />
      ) : (
        <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((n) => (
            <li key={n.id} className={`flex items-start gap-3 px-4 py-3 sm:px-5 ${n.lida ? "" : "bg-seibt-blue/5"}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.lida ? "bg-border" : "bg-seibt-blue"}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className={`text-body text-foreground ${n.lida ? "" : "font-semibold"}`}>{n.titulo}</span>
                  {n.tipo && <span className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">{TIPO_LABELS[n.tipo] ?? n.tipo}</span>}
                  {!n.lida && <span className="sr-only">(não lida)</span>}
                </p>
                {n.corpo && <p className="mt-0.5 text-small text-muted-foreground">{n.corpo}</p>}
                <p className="mt-1 flex flex-wrap items-center gap-3 text-caption text-muted-foreground">
                  <span>{new Date(n.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}</span>
                  {n.link && <Link href={n.link} className="text-small font-medium text-seibt-blue hover:underline">Abrir</Link>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
