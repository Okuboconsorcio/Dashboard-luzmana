# Painel Luzmana

Sistema interno da equipe Luzmana em **painel.luzmana.com.br**. Só entra quem tem login.
Next.js 16 + Tailwind v4, hospedado na Vercel.

## O que tem

| Tela | Quem vê | O que faz |
|---|---|---|
| Início | todos | Avisos (master/diretoria publicam) e andamento da meta da equipe no ciclo |
| Equipes | todos (supervisão vê só a dela) | Master/diretoria montam a equipe de cada supervisora e a meta de cada vendedor (padrão 13 cotas = R$ 780.000). Meta da supervisora = soma da equipe |
| Dashboard de vendas | todos | Filtros (ciclo ou datas, supervisão, operador, auditoria, status), KPIs, barras e pizza por equipe, tabela de supervisão, top 10 vendedores e crédito por dia útil |
| Meus clientes | todos (supervisão vê só a equipe dela) | Igual ao Polaris: filtros, KPIs, lista e ficha completa do cliente |
| Chamados | todos | Abrir chamado a partir de uma venda (contrato ou CPF), conversa com anexos, caixa de entrada e finalizados. O master é o ADM: recebe os chamados e define status e prioridade (prazo: urgente 1 dia, alta 2, média 4, baixa 6). Aviso por e-mail com o visual Luzmana |
| Leads › Dashboard | master e diretoria | Só a captação própria da Luzmana (as LPs; agência não entra): leads por dia e por campanha, gráfico de linhas, vendas desses leads (quais e de qual campanha) e pizza |
| Leads › Custos e resultados | master e diretoria | Gasto da Meta, leads, CPL, vendas, assertividade, custo por venda e por cota, ranking, gráficos e aportes na conta da Meta (lidos da Meta ou lançados à mão pelo master) |
| Relatórios | master e diretoria | Fechamento de vendas em .xlsx e .pdf (mesma regra do Streamlit: só STATUS ATIVO) |
| Usuários | master e diretoria | Criar, editar (nome, e-mail, tipo, ativo), trocar senha e excluir. Só o master mexe em master |

## De onde vêm os dados

- **Vendas:** planilha "ACOMPANHAMENTO VENDAS - LUZMANA", aba `VENDAS -LM` (Google Sheets), só leitura.
  As colunas são achadas pelo nome do cabeçalho. A leitura fica 3 minutos em memória; o botão
  "Planilha lida às…" força uma nova leitura.
- **Logins, equipes, metas, avisos e chamados:** Supabase `portal-okubo`, schema `painel_luzmana`
  (separado do Polaris). Migrações em `supabase/migrations/`. Anexos dos chamados no bucket privado
  `painel-luzmana-chamados` (até 4 MB por mensagem).
- **Leads:** schema `leads_luzmana` (as LPs em simular.luzmana.com.br), **só leitura**, pelas funções
  `painel_luzmana.leads_campanha_dia` e `painel_luzmana.leads_das_vendas`. Venda ↔ lead pela coluna **ID**
  da planilha (o ID do lead) e, sem ID, pelo telefone (lead que chegou antes da venda). O período vale
  para os leads.
- **Gasto e aportes da Meta:** conta `Luzmana - Anuncios` (1649962496930581), lidos pela API da Meta
  (só leitura) ao abrir Custos e resultados, no máximo a cada 15 min, e copiados para
  `painel_luzmana.meta_insights_dia` e `meta_aportes`. Precisa de `META_ADS_TOKEN` (ads_read).
- Ciclo: dia 20 a dia 19, com o nome do mês em que termina. Dias úteis sem feriados nacionais.
- Cota = R$ 60.000. Venda com STATUS cancelado não conta na meta (aparece à parte).

## Rodar no computador

```bash
npm install
cp .env.example .env.local     # preencher (ver o próprio arquivo)
npm run dev                    # http://localhost:3000
```

Para testar sem o Google, aponte `PLANILHA_LOCAL_CSV` para um CSV com o mesmo cabeçalho da aba.

## Primeiro acesso

```bash
npm run criar-usuario          # cria o primeiro master; a senha é digitada no terminal
```

Depois disso, todo o resto (diretoria, supervisoras) é criado na tela **Usuários**. Cada supervisora
é ligada à equipe dela; a equipe guarda o nome como aparece na coluna SUPERVISÃO da planilha.

## Variáveis de ambiente (Vercel > Settings > Environment Variables)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSAO_SEGREDO`, `PLANILHA_VENDAS_ID`, `PLANILHA_VENDAS_ABA`,
`GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` e, para os e-mails dos chamados, `EMAIL_SMTP_USUARIO`,
`EMAIL_SMTP_SENHA` (e opcionalmente `EMAIL_REMETENTE`, `PAINEL_URL`) e, para o gasto da Meta em Leads,
`META_ADS_TOKEN` (opcionais `META_AD_ACCOUNT_ID`, `META_API_VERSION`). Descrição de cada uma em `.env.example`.

## Segurança

- Senhas com bcrypt; 5 erros seguidos bloqueiam o login por 15 minutos.
- Sessão em cookie assinado (12 h). Trocar a senha ou desativar alguém derruba a sessão na hora.
- A chave do Supabase só existe no servidor (`src/lib/banco.ts` tem `server-only`).
- O schema `painel_luzmana` tem RLS ligado e nenhuma política: a chave pública não lê nada.
- Páginas com `noindex` e `X-Frame-Options: DENY`.
