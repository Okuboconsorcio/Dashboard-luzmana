# Painel Luzmana — instruções para Claude e Codex

Sistema interno da Luzmana (painel.luzmana.com.br). Leia o README antes de mexer.

## Regras
- Nada em produção (deploy, DNS, Supabase) sem o OK do Nicolas. Branch → PR → preview → OK → merge.
- Sem senha, token ou chave no repositório. Segredos só no `.env.local` e nas variáveis da Vercel.
- O painel só LÊ a planilha de vendas. Nunca gravar nela.
- Banco: Supabase `portal-okubo`, schema `painel_luzmana`. Não tocar nos schemas `polaris`,
  `leads_luzmana` nem nos outros a partir daqui. Exceção: o `leads_luzmana` é LIDO (nunca gravado)
  pelas funções `painel_luzmana.leads_campanha_dia` e `leads_das_vendas`.
- Leads: só a captação própria da Luzmana; nada da agência (decisão do Nicolas, 27/11/2026). Só master e
  diretoria veem. Na Meta o painel só lê (insights e histórico de aportes).
- Migração nova = arquivo novo em `supabase/migrations/`. Destrutiva: escreve o arquivo, não roda.
- `npm run build` limpo antes de qualquer push.
- Tudo em português do Brasil: nomes de arquivos, funções, variáveis e textos.
- Dados de teste ficam em `dados-locais/` (fora do git) e logins de teste usam `@painel.test`.

## Mapa
- `src/lib/planilha.ts`: leitura da aba `VENDAS -LM` (colunas pelo nome do cabeçalho).
- `src/lib/sessao.ts`: login próprio (bcrypt + cookie JWT). Não usa o Supabase Auth.
- `src/lib/equipes.ts`: equipes, metas e o que cada supervisora enxerga.
- `src/lib/fechamento.ts`: Excel e PDF do fechamento (porte de `relatorios.py` do Streamlit).
- `src/lib/ciclos.ts` e `src/lib/metas.ts`: vindos do Polaris (ciclo 20→19, dias úteis, ritmo da meta).
