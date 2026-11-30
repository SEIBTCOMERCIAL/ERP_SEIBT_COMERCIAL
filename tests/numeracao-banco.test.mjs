// Numeração das propostas (migrations 002 + 027) e gravação dos totais em centavos, num Postgres isolado em memória
// (PGlite). Não usa o banco real. Rodar:  PGLITE_DIR=<pasta com @electric-sql/pglite> node --test tests/numeracao-banco.test.mjs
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

/** Recorta do arquivo de migration só o bloco "CREATE OR REPLACE FUNCTION public.<nome>" até o "$$;" final. */
function funcao(arquivo, nome) {
  const sql = readFileSync(join(aqui, "..", "supabase", "migrations", arquivo), "utf8");
  const ini = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${nome}`);
  assert.ok(ini >= 0, `${nome} não encontrada em ${arquivo}`);
  const fim = sql.indexOf("$$;", sql.indexOf("AS $$", ini) + 5);
  return sql.slice(ini, fim + 3);
}

const ANO = new Date().getFullYear(); // o banco usa o ano do momento da criação

async function preparar() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.sequencias_proposta (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ano integer NOT NULL UNIQUE, ultimo_numero integer NOT NULL DEFAULT 0,
      atualizado_em timestamptz NOT NULL DEFAULT now(), prefixo text NOT NULL DEFAULT '', digitos integer NOT NULL DEFAULT 4);
    CREATE TABLE public.propostas (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero integer, numero_completo text, revisao text,
      proposta_original_id uuid, valor_total numeric(15,2));
    CREATE TABLE public.itens_proposta (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), proposta_id uuid, total numeric(15,2));
  `);
  await db.exec(funcao("002_functions.sql", "next_proposta_numero"));
  await db.exec(funcao("027_numeracao_por_ano.sql", "handle_proposta_numero"));
  await db.exec(`CREATE TRIGGER trg_numero BEFORE INSERT ON public.propostas FOR EACH ROW EXECUTE FUNCTION public.handle_proposta_numero();`);
  return db;
}

const nova = async (db, extra = "") => (await db.query(`INSERT INTO public.propostas (valor_total${extra ? ", " + extra.split("=")[0] : ""}) VALUES (0${extra ? ", " + extra.split("=")[1] : ""}) RETURNING id, numero, numero_completo`)).rows[0];

t("ano sem formato especial: 0001/AAAA, 0002/AAAA …", async () => {
  const db = await preparar();
  const a = await nova(db);
  const b = await nova(db);
  assert.equal(a.numero_completo, `0001/${ANO}`);
  assert.equal(b.numero_completo, `0002/${ANO}`);
});

t("ano com prefixo e dígitos configurados (ex.: SB01/2026)", async () => {
  const db = await preparar();
  await db.query(`INSERT INTO public.sequencias_proposta (ano, ultimo_numero, prefixo, digitos) VALUES ($1, 0, 'SB', 2)`, [ANO]);
  assert.equal((await nova(db)).numero_completo, `SB01/${ANO}`);
  assert.equal((await nova(db)).numero_completo, `SB02/${ANO}`);
});

t("revisão herda o número do original e não consome a sequência", async () => {
  const db = await preparar();
  await db.query(`INSERT INTO public.sequencias_proposta (ano, ultimo_numero, prefixo, digitos) VALUES ($1, 0, 'SB', 2)`, [ANO]);
  const original = await nova(db);
  const rev = (await db.query(`INSERT INTO public.propostas (valor_total, proposta_original_id, revisao) VALUES (0, $1, 'A') RETURNING numero_completo`, [original.id])).rows[0];
  assert.equal(rev.numero_completo, `SB01 A/${ANO}`);
  assert.equal((await nova(db)).numero_completo, `SB02/${ANO}`);
});

t("números não se repetem com várias criações seguidas", async () => {
  const db = await preparar();
  const numeros = [];
  for (let i = 0; i < 25; i++) numeros.push((await nova(db)).numero);
  assert.equal(new Set(numeros).size, 25);
  assert.deepEqual(numeros, Array.from({ length: 25 }, (_, i) => i + 1));
});

t("totais gravados em centavos (o resíduo de casas decimais da conta some ao gravar)", async () => {
  const db = await preparar();
  const p = await nova(db);
  await db.query(`INSERT INTO public.itens_proposta (proposta_id, total) VALUES ($1, $2)`, [p.id, 1893.6000000000001]);
  const { rows } = await db.query(`SELECT total::text AS total FROM public.itens_proposta WHERE proposta_id = $1`, [p.id]);
  assert.equal(rows[0].total, "1893.60");
});
