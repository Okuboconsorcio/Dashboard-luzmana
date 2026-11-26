/**
 * Chave para comparar nomes vindos da planilha com os cadastrados no painel:
 * sem acento, maiúsculo e com espaços simples. "Ana  Sabino" = "ANA SABINO".
 */
export function chaveNome(nome: string | null | undefined): string {
  return String(nome ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/** Texto da planilha limpo: espaços simples e sem sobras nas pontas. */
export function limpar(valor: string | null | undefined): string {
  return String(valor ?? "").replace(/\s+/g, " ").trim();
}
