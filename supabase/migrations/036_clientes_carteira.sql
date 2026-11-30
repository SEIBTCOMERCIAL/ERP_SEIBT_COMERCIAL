-- Carteira de clientes: busca sem diferença de acento/maiúsculas, CNPJ com ou sem pontuação e indicadores
-- comerciais por cliente (propostas abertas, último contato, retorno atrasado) calculados no banco, numa consulta só.
-- Aditiva: não altera nem apaga dados. Rodar DEPOIS do arquivo 022 (usa propostas.retomada_prevista).
-- A visão usa as permissões de quem consulta (security_invoker): cada pessoa só vê os clientes, propostas e
-- acompanhamentos que já pode ver hoje; as contagens seguem a mesma regra.

-- Remove acentos e passa para minúsculas sem depender de extensões (mesmo resultado em qualquer banco).
CREATE OR REPLACE FUNCTION public.sem_acento(t text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT translate(lower(coalesce(t, '')),
    'áàâãäåéèêëíìîïóòôõöúùûüçñýÿ',
    'aaaaaaeeeeiiiiooooouuuucnyy');
$$;

CREATE OR REPLACE VIEW public.clientes_carteira WITH (security_invoker = true) AS
SELECT
  c.id, c.razao_social, c.nome_fantasia, c.cnpj, c.segmento, c.porte, c.status, c.pais, c.estado, c.cidade,
  c.endereco, c.responsavel_id, c.representante_id, c.criado_por, c.criado_em, c.atualizado_em,
  coalesce(nullif(btrim(c.nome_fantasia), ''), c.razao_social)                         AS nome_exibicao,
  public.sem_acento(coalesce(nullif(btrim(c.nome_fantasia), ''), c.razao_social))       AS ordem_nome,
  regexp_replace(coalesce(c.cnpj, ''), '\D', '', 'g')                                   AS cnpj_digitos,
  public.sem_acento(concat_ws(' ', c.razao_social, c.nome_fantasia, c.cnpj, c.cidade, c.estado, c.pais)) AS busca,
  coalesce(pa.abertas, 0)                                                               AS propostas_abertas,
  uc.ultimo_contato,
  coalesce(pa.atrasado, false)                                                          AS retorno_atrasado
FROM public.clientes c
LEFT JOIN LATERAL (
  SELECT
    count(*) FILTER (WHERE p.status IN ('rascunho', 'elaboracao', 'aguardando_precificacao', 'enviada', 'em_negociacao', 'stand_by'))::int AS abertas,
    -- Mesma regra da tela de propostas: congelada vale a retomada prevista; as demais, a próxima ação do acompanhamento mais recente.
    bool_or(
      p.status IN ('rascunho', 'elaboracao', 'aguardando_precificacao', 'enviada', 'em_negociacao', 'stand_by')
      AND CASE
        WHEN p.status = 'stand_by' THEN p.retomada_prevista < (now() AT TIME ZONE 'America/Sao_Paulo')::date
        ELSE (
          SELECT f.proxima_acao_data FROM public.followups f
           WHERE f.proposta_id = p.id AND f.proxima_acao_data IS NOT NULL
           ORDER BY f.data_contato DESC, f.criado_em DESC
           LIMIT 1
        ) < (now() AT TIME ZONE 'America/Sao_Paulo')::date
      END
    ) AS atrasado
  FROM public.propostas p
  WHERE p.cliente_id = c.id AND p.deleted_at IS NULL
) pa ON true
LEFT JOIN LATERAL (
  -- Último contato comercial registrado (acompanhamentos das propostas), nunca a data de alteração do cadastro.
  SELECT max(f.data_contato) AS ultimo_contato
  FROM public.followups f
  JOIN public.propostas p ON p.id = f.proposta_id
  WHERE p.cliente_id = c.id AND p.deleted_at IS NULL
) uc ON true
WHERE c.deleted_at IS NULL;

GRANT SELECT ON public.clientes_carteira TO authenticated;

CREATE INDEX IF NOT EXISTS idx_propostas_cliente_vivas ON public.propostas(cliente_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_followups_proposta_data ON public.followups(proposta_id, data_contato DESC, criado_em DESC);

-- ─── INSTRUÇÕES DE APLICAÇÃO ─────────────────────────────────────────────────────────────────
-- Supabase → SQL Editor → New query → cole TODO este arquivo → Run ("Success. No rows returned").
-- Pode ser executado de novo sem efeito colateral. Sem ele, a tela de Clientes funciona, mas a busca
-- diferencia acentos e os filtros "com propostas abertas" e "retorno atrasado" ficam indisponíveis.
