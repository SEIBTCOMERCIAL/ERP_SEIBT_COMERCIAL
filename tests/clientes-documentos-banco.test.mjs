// Migration 037 (campos novos do cliente, documentos e duplicidade) num Postgres isolado em memória (PGlite).
// Não usa o banco real. Rodar:  PGLITE_DIR=<pasta com @electric-sql/pglite> node --test tests/clientes-documentos-banco.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const aqui = dirname(fileURLToPath(import.meta.url));
let PGlite = null;
try {
  const base = process.env.PGLITE_DIR ? join(process.env.PGLITE_DIR, "x.js") : import.meta.url;
  ({ PGlite } = createRequire(base)("@electric-sql/pglite"));
} catch { /* sem PGlite */ }
const t = PGlite ? test : test.skip;

const ADMIN = "00000000-0000-0000-0000-000000000001";
const VEND_A = "00000000-0000-0000-0000-000000000002";
const VEND_B = "00000000-0000-0000-0000-000000000003";
const CLI_A = "10000000-0000-0000-0000-00000000000a"; // carteira da vendedora A
const CLI_B = "10000000-0000-0000-0000-00000000000b"; // carteira da vendedora B
const CLI_X = "10000000-0000-0000-0000-00000000000c"; // cadastro antigo, CNPJ sem máscara

async function preparar() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE authenticated NOLOGIN;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TYPE public.perfil AS ENUM ('admin','vendedor_interno','representante','engenharia');
    CREATE TABLE public.usuarios (id uuid PRIMARY KEY, nome text, perfil public.perfil, ativo boolean DEFAULT true, deleted_at timestamptz);
    CREATE FUNCTION public.get_my_perfil() RETURNS public.perfil LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT perfil FROM public.usuarios WHERE id = auth.uid() AND ativo AND deleted_at IS NULL $$;
    CREATE TABLE public.clientes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), razao_social text NOT NULL, cnpj text, estado text, cidade text, endereco text,
      pais text NOT NULL DEFAULT 'Brasil', responsavel_id uuid, criado_por uuid NOT NULL, deleted_at timestamptz);
    ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
    CREATE POLICY clientes_admin_full ON public.clientes FOR ALL TO authenticated USING (get_my_perfil() = 'admin');
    CREATE POLICY clientes_vendedor ON public.clientes FOR ALL TO authenticated USING (get_my_perfil() = 'vendedor_interno' AND deleted_at IS NULL
      AND (criado_por = auth.uid() OR responsavel_id = auth.uid() OR responsavel_id IS NULL)) WITH CHECK (get_my_perfil() = 'vendedor_interno');
    INSERT INTO public.usuarios (id, nome, perfil) VALUES ('${ADMIN}','Admin','admin'), ('${VEND_A}','A','vendedor_interno'), ('${VEND_B}','B','vendedor_interno');
    INSERT INTO public.clientes (id, razao_social, cnpj, endereco, responsavel_id, criado_por) VALUES
      ('${CLI_A}', 'TESTE A LTDA', '11.222.333/0001-81', 'RUA ANTIGA, 1', '${VEND_A}', '${VEND_A}'),
      ('${CLI_B}', 'TESTE B LTDA', '44.555.666/0001-02', NULL, '${VEND_B}', '${VEND_B}'),
      ('${CLI_X}', 'TESTE X LTDA', '77888999000111', NULL, '${VEND_B}', '${VEND_B}');
  `);
  await db.exec(readFileSync(join(aqui, "../supabase/migrations/037_clientes_importar_pdf.sql"), "utf8"));
  await db.exec(`GRANT USAGE ON SCHEMA public, auth TO authenticated; GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public, auth TO authenticated;`);
  return db;
}

async function como(db, uid, sql, params = []) {
  await db.exec(`RESET ROLE; SELECT set_config('test.uid', '${uid}', false); SET ROLE authenticated;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec("RESET ROLE"); }
}

t("campos novos entram sem alterar os cadastros existentes", async () => {
  const db = await preparar();
  const [a] = (await db.query(`SELECT razao_social, cnpj, endereco, inscricao_estadual, cep, logradouro, telefones, email, site FROM public.clientes WHERE id = $1`, [CLI_A])).rows;
  assert.deepEqual(a, { razao_social: "TESTE A LTDA", cnpj: "11.222.333/0001-81", endereco: "RUA ANTIGA, 1", inscricao_estadual: null, cep: null, logradouro: null, telefones: null, email: null, site: null });
  const [b] = (await db.query(`SELECT id, public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id = 'cliente-documentos'`)).rows;
  assert.deepEqual(b, { id: "cliente-documentos", public: false, file_size_limit: 15728640, allowed_mime_types: ["application/pdf"] });
});

t("duplicidade: responde só existe/não existe, com e sem máscara, mesmo para cliente de outra carteira", async () => {
  const db = await preparar();
  const existe = async (uid, doc) => (await como(db, uid, `SELECT public.cliente_documento_existe($1) AS e`, [doc]))[0].e;
  assert.equal(await existe(VEND_A, "11222333000181"), true);
  assert.equal(await existe(VEND_A, "44.555.666/0001-02"), true);      // carteira da B: existe, mas a A não vê
  assert.equal(await existe(VEND_A, "77.888.999/0001-11"), true);      // gravado sem máscara
  assert.equal(await existe(VEND_A, "99.999.999/0001-99"), false);
  assert.equal(await existe(VEND_A, ""), false);
  assert.deepEqual(await como(db, VEND_A, `SELECT id FROM public.clientes WHERE id = $1`, [CLI_B]), [], "a vendedora A não lê o cliente da B");
  await db.exec(`UPDATE public.clientes SET deleted_at = now() WHERE id = '${CLI_X}'`);
  assert.equal(await existe(VEND_A, "77888999000111"), false, "cliente excluído não conta");
});

t("documentos seguem as regras de acesso do cliente", async () => {
  const db = await preparar();
  const inserir = (uid, cliente, path, por = uid) => como(db, uid, `INSERT INTO public.cliente_documentos (cliente_id, nome, tamanho_bytes, storage_path, enviado_por) VALUES ($1, 'ficha.pdf', 1000, $2, $3) RETURNING id`, [cliente, path, por]);
  assert.equal((await inserir(VEND_A, CLI_A, `${CLI_A}/a.pdf`)).length, 1);
  await assert.rejects(() => inserir(VEND_A, CLI_B, `${CLI_B}/x.pdf`), /row-level security/, "não anexa em cliente que não vê");
  await assert.rejects(() => inserir(VEND_A, CLI_A, `${CLI_A}/b.pdf`, VEND_B), /row-level security/, "não registra em nome de outra pessoa");
  await inserir(VEND_B, CLI_B, `${CLI_B}/b.pdf`);
  assert.equal((await como(db, VEND_A, `SELECT * FROM public.cliente_documentos`)).length, 1, "A só vê o documento do próprio cliente");
  assert.equal((await como(db, ADMIN, `SELECT * FROM public.cliente_documentos`)).length, 2);
  await assert.rejects(() => inserir(VEND_A, CLI_A, `${CLI_A}/a.pdf`), /duplicate key|unique/, "o mesmo arquivo não é registrado duas vezes");
  await assert.rejects(() => como(db, VEND_A, `INSERT INTO public.cliente_documentos (cliente_id, nome, tamanho_bytes, storage_path, enviado_por) VALUES ($1, 'v.pdf', 0, 'z', $2)`, [CLI_A, VEND_A]), /check/i, "arquivo vazio é recusado");
});
