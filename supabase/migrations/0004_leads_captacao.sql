-- 0004 — Leads da captação própria da Luzmana (pedido do Nicolas, 27/11/2026).
--
-- Só a captação própria (as LPs da Luzmana, schema leads_luzmana). Leads e
-- custos da agência antiga NÃO entram. Só master e diretoria veem (regra no
-- código do painel).
--
-- • O painel só LÊ o leads_luzmana (pelas duas funções abaixo). Não grava nada lá.
-- • Gasto da Meta: copiado da conta "Luzmana - Anuncios" para meta_insights_dia
--   (por anúncio e por dia), pelo próprio painel, ao abrir a tela.
-- • Aportes na conta da Meta: lidos da Meta (origem META) ou lançados à mão
--   pelo master (origem MANUAL).

-- ─── Gasto por anúncio e por dia (cópia da Meta) ───────────────────────────
create table painel_luzmana.meta_insights_dia (
  data          date        not null,
  ad_id         text        not null,
  ad_nome       text,
  adset_id      text,
  adset_nome    text,
  campaign_id   text        not null,
  campaign_nome text,
  gasto         numeric(12,2) not null default 0,
  impressoes    integer     not null default 0,
  alcance       integer     not null default 0,
  cliques_link  integer     not null default 0,
  leads_meta    integer     not null default 0,
  atualizado_em timestamptz not null default now(),
  primary key (data, ad_id)
);
create index meta_insights_dia_campanha on painel_luzmana.meta_insights_dia (campaign_id, data);

-- ─── Aportes (dinheiro colocado na conta de anúncios) ──────────────────────
create table painel_luzmana.meta_aportes (
  id          uuid primary key default gen_random_uuid(),
  data        date          not null,
  valor       numeric(12,2) not null check (valor > 0),
  observacao  text,
  origem      text          not null default 'MANUAL' check (origem in ('MANUAL', 'META')),
  id_meta     text unique,
  criado_por  uuid references painel_luzmana.usuarios(id) on delete set null,
  criado_em   timestamptz   not null default now()
);
create index meta_aportes_data on painel_luzmana.meta_aportes (data);

-- ─── Última leitura da Meta (para não chamar a cada clique) ────────────────
create table painel_luzmana.meta_sincronizacao (
  chave    text primary key,          -- 'insights' | 'aportes'
  rodou_em timestamptz not null,
  ok       boolean     not null,
  detalhe  text
);

alter table painel_luzmana.meta_insights_dia  enable row level security;
alter table painel_luzmana.meta_aportes       enable row level security;
alter table painel_luzmana.meta_sincronizacao enable row level security;

-- ─── Campanha de um lead ───────────────────────────────────────────────────
-- O ID da campanha na Meta quando veio certo; senão o nome (utm_campaign).
-- Lead sem campanha (ou com o "{{campaign.name}}" da Meta sem trocar) fica
-- em "(sem campanha)".
create or replace function painel_luzmana.campanha_do_lead(p_id text, p_nome text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_id ~ '^\d+$' then p_id
    when coalesce(btrim(p_nome), '') = '' or p_nome like '%{{%' then 'nome:(sem campanha)'
    else 'nome:' || btrim(p_nome)
  end
$$;

-- ─── Leads por dia e por campanha ──────────────────────────────────────────
create or replace function painel_luzmana.leads_campanha_dia(p_inicio date, p_fim date)
returns table (dia date, campanha_id text, campanha_nome text, leads bigint)
language sql
stable
set search_path = ''
as $$
  with l as (
    select (n.criado_em at time zone 'America/Sao_Paulo')::date as dia,
           painel_luzmana.campanha_do_lead(n.meta_campaign_id, n.utm_campaign) as chave
      from leads_luzmana.lead n
     where n.criado_em >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
       and n.criado_em <  ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
  ),
  nomes as (  -- o nome mais recente de cada campanha
    select distinct on (painel_luzmana.campanha_do_lead(x.meta_campaign_id, x.utm_campaign))
           painel_luzmana.campanha_do_lead(x.meta_campaign_id, x.utm_campaign) as chave,
           case when x.utm_campaign like '%{{%' then null else nullif(btrim(x.utm_campaign), '') end as nome
      from leads_luzmana.lead x
     order by painel_luzmana.campanha_do_lead(x.meta_campaign_id, x.utm_campaign), x.criado_em desc
  )
  select l.dia, l.chave, coalesce(nm.nome, replace(l.chave, 'nome:', '')), count(*)
    from l left join nomes nm on nm.chave = l.chave
   group by l.dia, l.chave, nm.nome
$$;

-- ─── Leads das vendas da planilha ──────────────────────────────────────────
-- Recebe os IDs (coluna ID da planilha) e os telefones (11 dígitos) das vendas
-- e devolve os leads da captação que batem com eles.
create or replace function painel_luzmana.leads_das_vendas(p_ids uuid[], p_telefones text[])
returns table (id uuid, telefone text, criado_em timestamptz, campanha_id text)
language sql
stable
set search_path = ''
as $$
  select n.id,
         right(regexp_replace(coalesce(n.telefone_e164, ''), '\D', '', 'g'), 11),
         n.criado_em,
         painel_luzmana.campanha_do_lead(n.meta_campaign_id, n.utm_campaign)
    from leads_luzmana.lead n
   where n.id = any(coalesce(p_ids, '{}'))
      or right(regexp_replace(coalesce(n.telefone_e164, ''), '\D', '', 'g'), 11) = any(coalesce(p_telefones, '{}'))
$$;

-- Só o servidor do painel (service_role) usa.
revoke all on all tables in schema painel_luzmana from public, anon, authenticated;
grant all on all tables in schema painel_luzmana to service_role;
revoke all on function painel_luzmana.campanha_do_lead(text, text)                 from public, anon, authenticated;
revoke all on function painel_luzmana.leads_campanha_dia(date, date)               from public, anon, authenticated;
revoke all on function painel_luzmana.leads_das_vendas(uuid[], text[])             from public, anon, authenticated;
grant execute on function painel_luzmana.campanha_do_lead(text, text)              to service_role;
grant execute on function painel_luzmana.leads_campanha_dia(date, date)            to service_role;
grant execute on function painel_luzmana.leads_das_vendas(uuid[], text[])          to service_role;
