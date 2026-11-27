-- Chamados (porte do sistema de chamados do painel Streamlit, chamados_v2.py).
--
-- Regras que vieram de lá:
--  - o chamado nasce de uma venda da planilha (contrato/CPF) e copia os dados dela;
--  - quem não é master abre para o "ADM" (= os logins master); tipo OUTROS vai
--    para uma pessoa escolhida; o master escolhe o destino;
--  - a "vez" de responder alterna entre quem abriu e quem recebeu;
--  - só o master muda status e prioridade; prioridade define o prazo
--    (URGENTE 1 dia, ALTA 2, MÉDIA 4, BAIXA 6). Passou do prazo = atrasado
--    (calculado na leitura, não gravado);
--  - chamado finalizado (RESOLVIDO, ENCERRADO, CANCELADO) não recebe resposta.
--
-- Anexos: bucket privado "painel-luzmana-chamados" no Storage; o download passa
-- pelo painel, que confere se a pessoa pode ver o chamado.

create table painel_luzmana.chamados (
  id                  bigint generated always as identity primary key,
  criado_em           timestamptz not null default now(),
  criado_por_id       uuid references painel_luzmana.usuarios (id) on delete set null,
  criado_por_nome     text not null,
  tipo                text not null,
  descricao           text not null,
  status              text not null default 'ABERTO' check (
    status in ('ABERTO', 'EM ANÁLISE', 'AGUARDANDO RESPOSTA', 'RESOLVIDO', 'ENCERRADO', 'CANCELADO')
  ),
  prioridade          text check (prioridade in ('URGENTE', 'ALTA', 'MÉDIA', 'BAIXA')),
  prazo_limite        timestamptz,
  -- Para quem foi aberto: o ADM (logins master) ou uma pessoa.
  destino_adm         boolean not null default true,
  destino_usuario_id  uuid references painel_luzmana.usuarios (id) on delete set null,
  destino_nome        text,
  -- De quem é a vez de responder.
  vez_adm             boolean not null default true,
  vez_usuario_id      uuid references painel_luzmana.usuarios (id) on delete set null,
  -- Venda (cópia da planilha no momento da abertura).
  linha_planilha      integer,
  contrato            text,
  cliente_nome        text,
  cliente_cpf         text,
  credito             numeric(14, 2),
  supervisao          text,
  operador            text,
  data_venda          date,
  ultima_mensagem     text,
  atualizado_em       timestamptz not null default now(),
  finalizado_em       timestamptz
);
create index chamados_status on painel_luzmana.chamados (status);
create index chamados_criado_por on painel_luzmana.chamados (criado_por_id);
create index chamados_destino on painel_luzmana.chamados (destino_usuario_id);
create index chamados_vez on painel_luzmana.chamados (vez_usuario_id);
create index chamados_contrato on painel_luzmana.chamados (contrato);

create table painel_luzmana.chamados_mensagens (
  id              bigint generated always as identity primary key,
  chamado_id      bigint not null references painel_luzmana.chamados (id) on delete cascade,
  criado_em       timestamptz not null default now(),
  autor_id        uuid references painel_luzmana.usuarios (id) on delete set null,
  autor_nome      text not null,
  mensagem        text not null,
  -- Mudanças feitas pelo master junto com a resposta (para o histórico).
  status_novo     text,
  prioridade_nova text
);
create index chamados_mensagens_chamado on painel_luzmana.chamados_mensagens (chamado_id, criado_em);
create index chamados_mensagens_autor on painel_luzmana.chamados_mensagens (autor_id);

create table painel_luzmana.chamados_anexos (
  id           uuid primary key default gen_random_uuid(),
  chamado_id   bigint not null references painel_luzmana.chamados (id) on delete cascade,
  mensagem_id  bigint references painel_luzmana.chamados_mensagens (id) on delete cascade,
  nome         text not null,
  caminho      text not null unique,
  tamanho      integer not null default 0,
  tipo_mime    text,
  criado_em    timestamptz not null default now()
);
create index chamados_anexos_chamado on painel_luzmana.chamados_anexos (chamado_id);
create index chamados_anexos_mensagem on painel_luzmana.chamados_anexos (mensagem_id);

alter table painel_luzmana.chamados          enable row level security;
alter table painel_luzmana.chamados_mensagens enable row level security;
alter table painel_luzmana.chamados_anexos    enable row level security;

revoke all on all tables in schema painel_luzmana from public, anon, authenticated;
grant all on all tables in schema painel_luzmana to service_role;
grant usage, select on all sequences in schema painel_luzmana to service_role;

-- Bucket privado dos anexos (sem política: só a chave secreta acessa).
insert into storage.buckets (id, name, public, file_size_limit)
values ('painel-luzmana-chamados', 'painel-luzmana-chamados', false, 4718592)
on conflict (id) do nothing;
