-- Painel Luzmana — schema próprio no projeto Supabase portal-okubo.
--
-- Fica separado do Polaris (schema polaris) e das LPs (schema leads_luzmana).
-- As VENDAS não moram aqui: vêm da planilha do Google Sheets (aba "VENDAS -LM").
-- Aqui ficam só os logins, as equipes com as metas e os avisos.
--
-- Acesso: somente pelo servidor do painel, com a chave secreta (service_role).
-- RLS ligado e nenhuma política: a chave pública (anon) não lê nada daqui.
--
-- Desfazer tudo:  drop schema painel_luzmana cascade;

create schema if not exists painel_luzmana;

-- ─── Logins ────────────────────────────────────────────────────────────────
create table painel_luzmana.usuarios (
  id                uuid primary key default gen_random_uuid(),
  nome              text not null check (length(trim(nome)) > 0),
  email             text not null unique check (email = lower(trim(email))),
  senha_hash        text not null,
  tipo              text not null check (tipo in ('master', 'diretoria', 'supervisao')),
  -- Como a supervisora aparece na coluna SUPERVISÃO da planilha.
  -- Só faz sentido para o tipo 'supervisao'.
  nome_planilha     text,
  ativo             boolean not null default true,
  -- Trava contra chute de senha: 5 erros seguidos bloqueiam por 15 minutos.
  tentativas_falhas integer not null default 0,
  bloqueado_ate     timestamptz,
  -- Sobe a cada troca de senha ou desativação: derruba as sessões abertas.
  sessao_versao     integer not null default 1,
  ultimo_acesso     timestamptz,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);

-- ─── Equipes: vendedores de cada supervisora, com a meta ───────────────────
-- A meta da supervisora NÃO é guardada: é a soma das metas da equipe.
create table painel_luzmana.vendedores (
  id             uuid primary key default gen_random_uuid(),
  -- Como o vendedor aparece na coluna OPERADOR(A) da planilha.
  nome           text not null check (length(trim(nome)) > 0),
  supervisora_id uuid not null references painel_luzmana.usuarios (id) on delete restrict,
  -- Meta do ciclo em reais. Padrão: 13 cotas de R$ 60.000 = R$ 780.000.
  meta           numeric(14, 2) not null default 780000 check (meta >= 0),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- Um vendedor está em uma equipe só (comparação sem diferença de maiúsculas).
create unique index vendedores_nome_unico on painel_luzmana.vendedores (upper(trim(nome)));
create index vendedores_supervisora on painel_luzmana.vendedores (supervisora_id);

-- ─── Avisos da página inicial ──────────────────────────────────────────────
create table painel_luzmana.avisos (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null check (length(trim(titulo)) > 0),
  texto       text not null default '',
  fixado      boolean not null default false,
  autor_id    uuid references painel_luzmana.usuarios (id) on delete set null,
  autor_nome  text,
  criado_em   timestamptz not null default now()
);

create index avisos_ordem on painel_luzmana.avisos (fixado desc, criado_em desc);
create index avisos_autor on painel_luzmana.avisos (autor_id);

-- ─── Segurança ─────────────────────────────────────────────────────────────
alter table painel_luzmana.usuarios   enable row level security;
alter table painel_luzmana.vendedores enable row level security;
alter table painel_luzmana.avisos     enable row level security;

revoke all on schema painel_luzmana from public, anon, authenticated;
revoke all on all tables in schema painel_luzmana from public, anon, authenticated;

grant usage on schema painel_luzmana to service_role;
grant all on all tables in schema painel_luzmana to service_role;
alter default privileges in schema painel_luzmana grant all on tables to service_role;
