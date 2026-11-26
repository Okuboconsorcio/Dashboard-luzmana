-- Equipes com histórico (pedido do Nicolas, 26/11/2026).
--
-- Antes: vendedor ligado direto ao login da supervisora, com uma meta só.
-- Agora:
--   equipes      — o time (Fernanda Ciatti, Gabriela Faria), independente do login.
--   vendedores   — a pessoa, com todos os nomes com que aparece na planilha
--                  (a planilha tem variações: "LARISA SANTOS", "JOÃO  ARAUJO").
--   alocacoes    — "fulano está na equipe X com meta Y do ciclo A ao ciclo B".
--                  Sair, trocar de equipe ou mudar a meta FECHA a linha no ciclo
--                  anterior e abre outra: o ciclo passado continua com a meta que
--                  teve. Ciclo = "AAAA-MM" do mês em que termina (dia 20 a 19).
--   historico_equipes — registro de quem fez o quê e quando.
--
-- A tabela vendedores antiga estava vazia quando esta migração foi aplicada.

-- ─── Equipes ───────────────────────────────────────────────────────────────
create table painel_luzmana.equipes (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(trim(nome)) > 0),
  -- Como a supervisora aparece na coluna SUPERVISÃO da planilha.
  nome_planilha  text not null unique check (nome_planilha = upper(trim(nome_planilha))),
  ativa          boolean not null default true,
  criado_em      timestamptz not null default now()
);

-- Cada login de supervisão aponta para a sua equipe.
alter table painel_luzmana.usuarios
  add column equipe_id uuid references painel_luzmana.equipes (id) on delete set null;
create index usuarios_equipe on painel_luzmana.usuarios (equipe_id);

-- Equipes a partir das supervisoras já cadastradas.
insert into painel_luzmana.equipes (nome, nome_planilha)
select distinct on (upper(trim(nome_planilha))) initcap(lower(nome)), upper(trim(nome_planilha))
from painel_luzmana.usuarios
where tipo = 'supervisao' and nome_planilha is not null and trim(nome_planilha) <> '';

update painel_luzmana.usuarios u
set equipe_id = e.id
from painel_luzmana.equipes e
where u.tipo = 'supervisao' and upper(trim(u.nome_planilha)) = e.nome_planilha;

alter table painel_luzmana.usuarios drop column nome_planilha;

-- ─── Vendedores (refeita; a antiga estava vazia) ───────────────────────────
drop table painel_luzmana.vendedores;

create table painel_luzmana.vendedores (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (length(trim(nome)) > 0),
  -- Nomes com que a pessoa aparece na coluna OPERADOR(A), em maiúsculas.
  nomes_planilha  text[] not null default '{}',
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create unique index vendedores_nome_unico on painel_luzmana.vendedores (upper(trim(nome)));

-- ─── Alocações: quem está em qual equipe, com qual meta, em quais ciclos ───
create table painel_luzmana.alocacoes (
  id            uuid primary key default gen_random_uuid(),
  vendedor_id   uuid not null references painel_luzmana.vendedores (id) on delete restrict,
  equipe_id     uuid not null references painel_luzmana.equipes (id) on delete restrict,
  meta          numeric(14, 2) not null default 780000 check (meta >= 0),
  ciclo_inicio  text not null check (ciclo_inicio ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Último ciclo em que vale (inclusive). Vazio = continua valendo.
  ciclo_fim     text check (
    ciclo_fim is null
    or (ciclo_fim ~ '^\d{4}-(0[1-9]|1[0-2])$' and ciclo_fim >= ciclo_inicio)
  ),
  criado_em     timestamptz not null default now()
);
create index alocacoes_vendedor on painel_luzmana.alocacoes (vendedor_id);
create index alocacoes_equipe on painel_luzmana.alocacoes (equipe_id);

-- ─── Histórico das equipes ─────────────────────────────────────────────────
create table painel_luzmana.historico_equipes (
  id             uuid primary key default gen_random_uuid(),
  quando         timestamptz not null default now(),
  autor_id       uuid references painel_luzmana.usuarios (id) on delete set null,
  autor_nome     text,
  -- entrada | saida | meta | troca_equipe | nomes | equipe
  acao           text not null,
  vendedor_nome  text,
  equipe_nome    text,
  ciclo          text,
  detalhe        text
);
create index historico_quando on painel_luzmana.historico_equipes (quando desc);
create index historico_autor on painel_luzmana.historico_equipes (autor_id);

-- ─── Segurança (igual ao resto do schema) ──────────────────────────────────
alter table painel_luzmana.equipes           enable row level security;
alter table painel_luzmana.vendedores        enable row level security;
alter table painel_luzmana.alocacoes         enable row level security;
alter table painel_luzmana.historico_equipes enable row level security;

revoke all on all tables in schema painel_luzmana from public, anon, authenticated;
grant all on all tables in schema painel_luzmana to service_role;
