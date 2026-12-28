-- ============================================================================
-- UAI UNIFORMES - Integração Completa do Sistema de Produção (ERP) ao Supabase
-- ============================================================================
-- Compatível com o projeto Supabase já usado pelo site público (Lovable).
-- NÃO altera nem remove tabelas/policies/RPCs existentes do site:
--   - public.user_roles
--   - public.has_role(uuid, public.app_role)
--   - public.update_updated_at_column()
--   - public.orcamentos
--   - public.save_orcamento(...)
--   - storage bucket: orcamento-artes
--
-- Segurança:
--   Todas as tabelas erp_* exigem usuário autenticado com role 'admin'
--   (public.has_role(auth.uid(), 'admin')), impedindo que visitantes que
--   criem conta comum ('user') no site acessem dados internos da fábrica.
-- ============================================================================

-- Garante que a função update_updated_at_column exista
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. CLIENTES DO ERP
CREATE TABLE IF NOT EXISTS public.erp_customers (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL DEFAULT '',
  responsible TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Responsável',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  cnpj TEXT NOT NULL DEFAULT '',
  cpf TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  city TEXT DEFAULT '',
  uf TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.erp_customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_customers" ON public.erp_customers;
CREATE POLICY "Admins manage erp_customers"
  ON public.erp_customers FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_customers_updated_at ON public.erp_customers;
CREATE TRIGGER update_erp_customers_updated_at
  BEFORE UPDATE ON public.erp_customers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. PEDIDOS DE PRODUÇÃO
CREATE TABLE IF NOT EXISTS public.erp_orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT '',
  customer_responsible TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT 'Tradicional',
  stage TEXT NOT NULL DEFAULT 'Corte',
  value NUMERIC(12,2) NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 0,
  order_date TEXT,
  delivery_date TEXT,
  is_priority BOOLEAN NOT NULL DEFAULT false,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_erp_orders_stage ON public.erp_orders(stage);
CREATE INDEX IF NOT EXISTS idx_erp_orders_customer_id ON public.erp_orders(customer_id);

ALTER TABLE public.erp_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_orders" ON public.erp_orders;
CREATE POLICY "Admins manage erp_orders"
  ON public.erp_orders FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_orders_updated_at ON public.erp_orders;
CREATE TRIGGER update_erp_orders_updated_at
  BEFORE UPDATE ON public.erp_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. ORÇAMENTOS INTERNOS (com vínculo opcional ao orçamento do site)
CREATE TABLE IF NOT EXISTS public.erp_quotes (
  id TEXT PRIMARY KEY,
  site_orcamento_id UUID REFERENCES public.orcamentos(id) ON DELETE SET NULL,
  customer_id TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT '',
  creation_date TEXT NOT NULL DEFAULT '',
  expiration_date TEXT NOT NULL DEFAULT '',
  product_type TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  print_type TEXT NOT NULL DEFAULT '',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.erp_quotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_quotes" ON public.erp_quotes;
CREATE POLICY "Admins manage erp_quotes"
  ON public.erp_quotes FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_quotes_updated_at ON public.erp_quotes;
CREATE TRIGGER update_erp_quotes_updated_at
  BEFORE UPDATE ON public.erp_quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. FUNCIONÁRIOS / USUÁRIOS DA EQUIPE
CREATE TABLE IF NOT EXISTS public.erp_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  avatar TEXT DEFAULT '/avatars/01.png',
  role TEXT NOT NULL DEFAULT 'Vendedor',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.erp_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_users" ON public.erp_users;
CREATE POLICY "Admins manage erp_users"
  ON public.erp_users FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_users_updated_at ON public.erp_users;
CREATE TRIGGER update_erp_users_updated_at
  BEFORE UPDATE ON public.erp_users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. FLUXO DE CAIXA DIÁRIO
CREATE TABLE IF NOT EXISTS public.erp_cash_flow (
  date TEXT PRIMARY KEY,
  initial_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  transactions JSONB NOT NULL DEFAULT '[]'::jsonb,
  balance JSONB NOT NULL DEFAULT '{"cash":0,"coins":0}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.erp_cash_flow ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_cash_flow" ON public.erp_cash_flow;
CREATE POLICY "Admins manage erp_cash_flow"
  ON public.erp_cash_flow FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_cash_flow_updated_at ON public.erp_cash_flow;
CREATE TRIGGER update_erp_cash_flow_updated_at
  BEFORE UPDATE ON public.erp_cash_flow
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6. ESTOQUE DE MALHAS / MATERIAIS
CREATE TABLE IF NOT EXISTS public.erp_inventory (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'Outros',
  name TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  quantity NUMERIC(12,3) NOT NULL DEFAULT 0,
  supplier TEXT NOT NULL DEFAULT '',
  last_updated TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.erp_inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_inventory" ON public.erp_inventory;
CREATE POLICY "Admins manage erp_inventory"
  ON public.erp_inventory FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_inventory_updated_at ON public.erp_inventory;
CREATE TRIGGER update_erp_inventory_updated_at
  BEFORE UPDATE ON public.erp_inventory
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 7. CONFIGURAÇÕES E TABELA DE CUSTOS (CPV / CMV)
-- Chaves usadas: 'categories' e 'cost_rates'
CREATE TABLE IF NOT EXISTS public.erp_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.erp_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage erp_settings" ON public.erp_settings;
CREATE POLICY "Admins manage erp_settings"
  ON public.erp_settings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_erp_settings_updated_at ON public.erp_settings;
CREATE TRIGGER update_erp_settings_updated_at
  BEFORE UPDATE ON public.erp_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 8. BUCKET PRIVADO PARA LAYOUTS E COMPROVANTES DO ERP
INSERT INTO storage.buckets (id, name, public)
VALUES ('erp-media', 'erp-media', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Admins can select erp-media" ON storage.objects;
CREATE POLICY "Admins can select erp-media"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'erp-media' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can insert erp-media" ON storage.objects;
CREATE POLICY "Admins can insert erp-media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'erp-media' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can update erp-media" ON storage.objects;
CREATE POLICY "Admins can update erp-media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'erp-media' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can delete erp-media" ON storage.objects;
CREATE POLICY "Admins can delete erp-media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'erp-media' AND public.has_role(auth.uid(), 'admin'));

-- 9. HABILITAR REALTIME (sincronização instantânea entre dispositivos)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'orcamentos',
    'erp_customers',
    'erp_orders',
    'erp_quotes',
    'erp_users',
    'erp_cash_flow',
    'erp_inventory',
    'erp_settings'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION WHEN duplicate_object THEN
      -- Tabela já está na publicação
      NULL;
    END;
  END LOOP;
END $$;

