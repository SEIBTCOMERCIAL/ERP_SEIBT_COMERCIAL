-- Importar dados do PDF no cadastro de clientes.
-- 1) Campos que a ficha cadastral costuma trazer e o cadastro ainda não tinha (todos opcionais; nada muda nos registros atuais).
-- 2) Documentos do cliente (PDF da ficha) em armazenamento privado, com as mesmas regras de acesso do cliente.
-- 3) Consulta de duplicidade pela identificação fiscal que responde só "existe / não existe" (não revela dados).

ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS inscricao_estadual text,
  ADD COLUMN IF NOT EXISTS cep                text,
  ADD COLUMN IF NOT EXISTS logradouro         text,
  ADD COLUMN IF NOT EXISTS numero             text,
  ADD COLUMN IF NOT EXISTS complemento        text,
  ADD COLUMN IF NOT EXISTS bairro             text,
  ADD COLUMN IF NOT EXISTS telefones          text,
  ADD COLUMN IF NOT EXISTS email              text,
  ADD COLUMN IF NOT EXISTS site               text;

COMMENT ON COLUMN public.clientes.endereco IS 'Endereço em uma linha (montado a partir de logradouro, número, complemento e bairro quando informados).';

-- ─── Documentos do cliente ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.cliente_documentos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id    uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  tipo          text NOT NULL DEFAULT 'ficha_cadastral' CHECK (tipo IN ('ficha_cadastral', 'outro')),
  nome          text NOT NULL,
  mime_type     text NOT NULL DEFAULT 'application/pdf',
  tamanho_bytes bigint NOT NULL CHECK (tamanho_bytes > 0),
  storage_path  text NOT NULL UNIQUE,
  enviado_por   uuid REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_em     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cliente_documentos_cliente ON public.cliente_documentos(cliente_id, criado_em DESC);

ALTER TABLE public.cliente_documentos ENABLE ROW LEVEL SECURITY;

-- Quem enxerga o cliente enxerga os documentos dele (a regra de acesso do cliente vale aqui também).
DROP POLICY IF EXISTS "cliente_documentos_read" ON public.cliente_documentos;
CREATE POLICY "cliente_documentos_read" ON public.cliente_documentos
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = cliente_id));

DROP POLICY IF EXISTS "cliente_documentos_insert" ON public.cliente_documentos;
CREATE POLICY "cliente_documentos_insert" ON public.cliente_documentos
  FOR INSERT TO authenticated
  WITH CHECK (enviado_por = auth.uid() AND EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = cliente_id));

DROP POLICY IF EXISTS "cliente_documentos_delete" ON public.cliente_documentos;
CREATE POLICY "cliente_documentos_delete" ON public.cliente_documentos
  FOR DELETE TO authenticated
  USING (enviado_por = auth.uid() OR public.get_my_perfil() = 'admin');

-- Armazenamento privado: o acesso aos arquivos é sempre por link temporário gerado pelo sistema. Só PDF, até 15 MB.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
SELECT 'cliente-documentos', 'cliente-documentos', false, 15728640, ARRAY['application/pdf']
WHERE NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'cliente-documentos');

-- ─── Duplicidade pela identificação fiscal ─────────────────────────────────────
-- Responde apenas se já existe um cliente ativo com o mesmo documento (só dígitos; ou o texto exato para
-- identificações estrangeiras). Não devolve nenhum dado do cliente.
CREATE OR REPLACE FUNCTION public.cliente_documento_existe(p_documento text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_documento IS NULL OR btrim(p_documento) = '' THEN false
    WHEN length(regexp_replace(p_documento, '\D', '', 'g')) = 14 THEN EXISTS (
      SELECT 1 FROM public.clientes
      WHERE deleted_at IS NULL AND regexp_replace(coalesce(cnpj, ''), '\D', '', 'g') = regexp_replace(p_documento, '\D', '', 'g'))
    ELSE EXISTS (
      SELECT 1 FROM public.clientes
      WHERE deleted_at IS NULL AND upper(btrim(coalesce(cnpj, ''))) = upper(btrim(p_documento)))
  END
$$;

REVOKE ALL ON FUNCTION public.cliente_documento_existe(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cliente_documento_existe(text) TO authenticated;
