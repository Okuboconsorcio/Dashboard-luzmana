import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente do Supabase (projeto portal-okubo, schema painel_luzmana).
 *
 * Usa a chave SECRETA e por isso só existe no servidor — o "server-only" acima
 * faz o build falhar se alguém importar este arquivo num componente de tela.
 * Quem decide o que cada login pode ver/alterar é o código do painel
 * (lib/sessao.ts e as actions), não o banco.
 */

function novoCliente() {

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) {
    throw new Error(
      "Faltam SUPABASE_URL e/ou SUPABASE_SECRET_KEY nas variáveis de ambiente."
    );
  }

  return createClient(url, chave, {
    db: { schema: "painel_luzmana" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

let cliente: ReturnType<typeof novoCliente> | null = null;

export function banco() {
  if (!cliente) cliente = novoCliente();
  return cliente;
}
