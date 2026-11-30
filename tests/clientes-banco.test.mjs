// Carteira de clientes (migration 036) num Postgres isolado em memória (PGlite), com 600 clientes de teste.
// Não usa o banco real. Rodar:  PGLITE_DIR=<pasta com @electric-sql/pglite> node --test tests/clientes-banco.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { termosDeBusca } from "../src/lib/clientes/filtros.ts";

const aqui = dirname(fileURLToPath(import.meta.url));
let PGlite = null;
try {
  const base = process.env.PGLITE_DIR ? join(process.env.PGLITE_DIR, "x.js") : import.meta.url;
  ({ PGlite } = createRequire(base)("@electric-sql/pglite"));
} catch { /* sem PGlite */ }
const t = PGlite ? test : test.skip;

const ADMIN = "00000000-0000-0000-0000-000000000001";
const VEND = "00000000-0000-0000-0000-000000000002";
const REPU = "00000000-0000-0000-0000-000000000003";
const REP = "10000000-0000-0000-0000-000000000003";

async function preparar() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE authenticated NOLOGIN;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TYPE public.perfil AS ENUM ('admin','vendedor_interno','representante','engenharia');
    CREATE TYPE public.status_cliente AS ENUM ('prospect','ativo','inativo');
    CREATE TYPE public.segmento_cliente AS ENUM ('transformador','reciclador','industria','outro');
    CREATE TYPE public.porte_cliente AS ENUM ('pequeno','medio','grande');
    CREATE TABLE public.usuarios (id uuid PRIMARY KEY, nome text, perfil public.perfil, ativo boolean DEFAULT true, deleted_at timestamptz);
    CREATE TABLE public.representantes (id uuid PRIMARY KEY, nome text, usuario_id uuid, estados text[]);
    CREATE FUNCTION public.get_my_perfil() RETURNS public.perfil LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT perfil FROM public.usuarios WHERE id = auth.uid() AND ativo AND deleted_at IS NULL $$;
    CREATE FUNCTION public.get_my_representante_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT id FROM public.representantes WHERE usuario_id = auth.uid() $$;
    CREATE FUNCTION public.get_my_estados() RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT coalesce(estados, '{}') FROM public.representantes WHERE usuario_id = auth.uid() $$;
    CREATE TABLE public.clientes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), razao_social text NOT NULL, nome_fantasia text, cnpj text,
      segmento public.segmento_cliente NOT NULL DEFAULT 'outro', porte public.porte_cliente NOT NULL DEFAULT 'pequeno',
      status public.status_cliente NOT NULL DEFAULT 'prospect', estado text, cidade text, pais text NOT NULL DEFAULT 'Brasil', endereco text,
      representante_id uuid, responsavel_id uuid, criado_por uuid NOT NULL, criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz);
    CREATE TABLE public.propostas (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cliente_id uuid, responsavel_id uuid NOT NULL, status text NOT NULL,
      retomada_prevista date, deleted_at timestamptz, criado_em timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.followups (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), proposta_id uuid NOT NULL REFERENCES public.propostas(id) ON DELETE CASCADE,
      data_contato date NOT NULL, proxima_acao_data date, criado_em timestamptz NOT NULL DEFAULT now());
    ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.propostas ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.followups ENABLE ROW LEVEL SECURITY;
    -- Mesmas regras de acesso aos clientes do arquivo 003.
    CREATE POLICY clientes_admin_full ON public.clientes FOR ALL TO authenticated USING (get_my_perfil() = 'admin');
    CREATE POLICY clientes_vendedor ON public.clientes FOR ALL TO authenticated USING (get_my_perfil() = 'vendedor_interno' AND deleted_at IS NULL
      AND (criado_por = auth.uid() OR responsavel_id = auth.uid() OR responsavel_id IS NULL));
    CREATE POLICY clientes_representante_read ON public.clientes FOR SELECT TO authenticated USING (get_my_perfil() = 'representante' AND deleted_at IS NULL
      AND (representante_id = get_my_representante_id() OR estado = ANY(get_my_estados())));
    CREATE POLICY propostas_admin ON public.propostas FOR ALL TO authenticated USING (get_my_perfil() = 'admin');
    CREATE POLICY propostas_vendedor ON public.propostas FOR SELECT TO authenticated USING (get_my_perfil() = 'vendedor_interno' AND responsavel_id = auth.uid());
    CREATE POLICY followups_admin ON public.followups FOR ALL TO authenticated USING (get_my_perfil() = 'admin');
    CREATE POLICY followups_vendedor ON public.followups FOR SELECT TO authenticated USING (get_my_perfil() = 'vendedor_interno'
      AND EXISTS (SELECT 1 FROM public.propostas p WHERE p.id = proposta_id AND p.responsavel_id = auth.uid()));
    INSERT INTO public.usuarios VALUES ('${ADMIN}','Admin','admin'), ('${VEND}','Vendedora','vendedor_interno'), ('${REPU}','Rep','representante');
    INSERT INTO public.representantes VALUES ('${REP}','Rep','${REPU}', ARRAY['SC']);
  `);
  // 600 clientes: nomes com acento, nomes longos, unidades com o mesmo nome, CNPJ com e sem máscara e clientes do exterior.
  const nomes = ["Aurora Plásticos", "Horizonte Embalagens", "Ação Reciclagem", "Indústria São José", "Vale Verde"];
  const locais = [["Caxias do Sul", "RS", "Brasil"], ["Joinville", "SC", "Brasil"], ["São Paulo", "SP", "Brasil"], ["Córdoba", null, "Argentina"], ["Asunción", null, "Paraguai"]];
  const valores = [];
  for (let i = 0; i < 600; i++) {
    const [cidade, uf, pais] = locais[i % locais.length];
    const nome = nomes[i % nomes.length] + (i >= nomes.length ? ` Unidade ${Math.floor(i / nomes.length) + 1}` : "");
    const doc = pais === "Brasil" ? (i % 2 ? `${String(i).padStart(2, "0").slice(-2)}.${String(100 + i).slice(-3)}.678/0001-${String(i % 100).padStart(2, "0")}` : `${String(10000000 + i)}000190`) : `EXT-${i}`;
    const resp = i % 3 === 0 ? VEND : i % 3 === 1 ? ADMIN : null;
    valores.push(`('${String(i).padStart(8, "0")}-0000-0000-0000-000000000000', '${nome}', ${i === 7 ? "'Nome Fantasia Bem Longo Para Testar Quebra De Linha Comercial Ltda'" : "NULL"}, '${doc}', ${uf ? `'${uf}'` : "NULL"}, '${cidade}', '${pais}', ${resp ? `'${resp}'` : "NULL"}, '${ADMIN}', 'ativo')`);
  }
  await db.exec(`INSERT INTO public.clientes (id, razao_social, nome_fantasia, cnpj, estado, cidade, pais, responsavel_id, criado_por, status) VALUES ${valores.join(",")};`);
  await db.exec(readFileSync(join(aqui, "../supabase/migrations/036_clientes_carteira.sql"), "utf8"));
  await db.exec(`GRANT USAGE ON SCHEMA public, auth TO authenticated; GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public, auth TO authenticated;`);
  return db;
}
const C = (i) => `${String(i).padStart(8, "0")}-0000-0000-0000-000000000000`;

async function como(db, uid, sql, params = []) {
  await db.exec(`RESET ROLE; SELECT set_config('test.uid', '${uid}', false); SET ROLE authenticated;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec("RESET ROLE"); }
}
/** Mesma montagem da busca do servidor: cada palavra precisa aparecer; números também procuram no CNPJ sem pontuação. */
function whereBusca(texto) {
  return termosDeBusca(texto).map((t) => (t.digitos.length >= 3
    ? `(busca ILIKE '%${t.texto}%' OR cnpj_digitos ILIKE '%${t.digitos}%')` : `busca ILIKE '%${t.texto}%'`)).join(" AND ") || "TRUE";
}

t("busca na base inteira: acentos, maiúsculas, várias palavras, CNPJ com e sem máscara e exterior", async () => {
  const db = await preparar();
  const n = async (q) => (await como(db, ADMIN, `SELECT count(*)::int AS n FROM public.clientes_carteira WHERE ${whereBusca(q)}`))[0].n;
  assert.equal((await como(db, ADMIN, `SELECT count(*)::int AS n FROM public.clientes_carteira`))[0].n, 600);
  assert.equal(await n("ACAO"), 120);                  // "Ação" sem acento
  assert.equal(await n("ação reciclagem"), 120);       // acento e minúsculas
  assert.equal(await n("industria sao jose"), 120);
  assert.equal(await n("são paulo"), 120);              // cidade
  assert.equal(await n("ARGENTINA"), 120);              // país, sem UF
  assert.equal(await n("cordoba"), 120);
  assert.equal(await n("aurora unidade 117"), 1);       // nome de unidade específico
  const [{ id: idMascara }] = await como(db, ADMIN, `SELECT id FROM public.clientes_carteira WHERE cnpj LIKE '%/%' LIMIT 1`);
  const [{ cnpj }] = await como(db, ADMIN, `SELECT cnpj FROM public.clientes WHERE id = $1`, [idMascara]);
  const so = cnpj.replace(/\D/g, "");
  const achou = async (q) => (await como(db, ADMIN, `SELECT id FROM public.clientes_carteira WHERE ${whereBusca(q)}`)).map((r) => r.id);
  assert.ok((await achou(so)).includes(idMascara));     // gravado com máscara, buscado sem
  const [{ id: idSem, cnpj: cnpjSem }] = await como(db, ADMIN, `SELECT id, cnpj FROM public.clientes WHERE cnpj ~ '^[0-9]+$' LIMIT 1`);
  const mascarado = cnpjSem.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  assert.ok((await achou(mascarado)).includes(idSem));  // gravado sem máscara, buscado com
  const [longo] = await como(db, ADMIN, `SELECT nome_exibicao FROM public.clientes_carteira WHERE id = $1`, [C(7)]);
  assert.match(longo.nome_exibicao, /Nome Fantasia Bem Longo/); // nome de exibição usa o fantasia quando existe
});

t("paginação estável: 25 por página percorre os 600 sem repetir nem pular", async () => {
  const db = await preparar();
  const vistos = new Set();
  for (let p = 0; p < 24; p++) {
    const linhas = await como(db, ADMIN, `SELECT id FROM public.clientes_carteira ORDER BY ordem_nome, id LIMIT 25 OFFSET ${p * 25}`);
    assert.equal(linhas.length, 25);
    for (const l of linhas) { assert.ok(!vistos.has(l.id)); vistos.add(l.id); }
  }
  assert.equal(vistos.size, 600);
});

t("indicadores: propostas abertas, último contato pelos acompanhamentos e retorno atrasado", async () => {
  const db = await preparar();
  await db.exec(`
    INSERT INTO public.propostas (id, cliente_id, responsavel_id, status, retomada_prevista) VALUES
      ('a0000000-0000-0000-0000-000000000001', '${C(0)}', '${VEND}', 'enviada', NULL),
      ('a0000000-0000-0000-0000-000000000002', '${C(0)}', '${VEND}', 'em_negociacao', NULL),
      ('a0000000-0000-0000-0000-000000000003', '${C(0)}', '${VEND}', 'vendida', NULL),
      ('a0000000-0000-0000-0000-000000000004', '${C(1)}', '${ADMIN}', 'stand_by', CURRENT_DATE - 2),
      ('a0000000-0000-0000-0000-000000000005', '${C(2)}', '${ADMIN}', 'enviada', NULL);
    INSERT INTO public.followups (proposta_id, data_contato, proxima_acao_data, criado_em) VALUES
      ('a0000000-0000-0000-0000-000000000001', CURRENT_DATE - 10, CURRENT_DATE - 1, now() - interval '10 days'),
      ('a0000000-0000-0000-0000-000000000001', CURRENT_DATE - 3, CURRENT_DATE + 5, now() - interval '3 days'),
      ('a0000000-0000-0000-0000-000000000003', CURRENT_DATE - 1, NULL, now()),
      ('a0000000-0000-0000-0000-000000000005', CURRENT_DATE - 20, CURRENT_DATE - 4, now() - interval '20 days');
    UPDATE public.clientes SET atualizado_em = now() WHERE id = '${C(3)}';
  `);
  const linha = async (i) => (await como(db, ADMIN, `SELECT propostas_abertas, ultimo_contato::text AS u, retorno_atrasado AS a FROM public.clientes_carteira WHERE id = $1`, [C(i)]))[0];
  const c0 = await linha(0);
  assert.equal(c0.propostas_abertas, 2);       // a vendida não conta
  assert.equal(c0.a, false);                    // o acompanhamento mais recente remarcou para o futuro
  assert.ok(c0.u);                              // último contato = o mais recente entre todas as propostas (inclusive a vendida)
  assert.equal((await linha(1)).a, true);       // congelada com retomada vencida
  assert.equal((await linha(2)).a, true);       // próxima ação vencida
  const c3 = await linha(3);
  assert.deepEqual([c3.propostas_abertas, c3.u, c3.a], [0, null, false]); // cadastro alterado não vira "contato"
  const com = await como(db, ADMIN, `SELECT count(*)::int AS n FROM public.clientes_carteira WHERE propostas_abertas > 0`);
  assert.equal(com[0].n, 3);
  const atras = await como(db, ADMIN, `SELECT count(*)::int AS n FROM public.clientes_carteira WHERE retorno_atrasado`);
  assert.equal(atras[0].n, 2);
});

t("acesso: vendedora e representante veem só a própria carteira, e as contagens seguem a mesma regra", async () => {
  const db = await preparar();
  await db.exec(`
    INSERT INTO public.propostas (cliente_id, responsavel_id, status) VALUES ('${C(0)}', '${VEND}', 'enviada'), ('${C(0)}', '${ADMIN}', 'enviada');
  `);
  const vend = await como(db, VEND, `SELECT count(*)::int AS n FROM public.clientes_carteira`);
  assert.equal(vend[0].n, 400);                 // responsável por ela (200) + sem responsável (200)
  const naoVe = await como(db, VEND, `SELECT count(*)::int AS n FROM public.clientes_carteira WHERE responsavel_id = '${ADMIN}'`);
  assert.equal(naoVe[0].n, 0);
  const contagem = await como(db, VEND, `SELECT propostas_abertas FROM public.clientes_carteira WHERE id = $1`, [C(0)]);
  assert.equal(contagem[0].propostas_abertas, 1); // a proposta do administrador não aparece para ela
  const rep = await como(db, REPU, `SELECT DISTINCT estado FROM public.clientes_carteira`);
  assert.deepEqual(rep.map((r) => r.estado), ["SC"]);
  const repTotal = await como(db, REPU, `SELECT count(*)::int AS n FROM public.clientes_carteira`);
  assert.equal(repTotal[0].n, 120);
});

t("a atualização do banco pode ser executada de novo sem erro", async () => {
  const db = await preparar();
  await db.exec(readFileSync(join(aqui, "../supabase/migrations/036_clientes_carteira.sql"), "utf8"));
  assert.equal((await como(db, ADMIN, `SELECT public.sem_acento('ÁGUA São Ção') AS s`))[0].s, "agua sao cao");
});
