/** Os três tipos de login do painel. Vendedor não tem login. */
export type TipoUsuario = "master" | "diretoria" | "supervisao";

export const TIPOS: { valor: TipoUsuario; nome: string }[] = [
  { valor: "master", nome: "Master" },
  { valor: "diretoria", nome: "Diretoria" },
  { valor: "supervisao", nome: "Supervisão" },
];

export function nomeDoTipo(tipo: string): string {
  return TIPOS.find((t) => t.valor === tipo)?.nome ?? tipo;
}

/** Master e diretoria administram: avisos, equipes, metas, usuários e relatórios. */
export function ehGestor(tipo: string): boolean {
  return tipo === "master" || tipo === "diretoria";
}

export type Usuario = {
  id: string;
  nome: string;
  email: string;
  tipo: TipoUsuario;
  equipe_id: string | null;
  ativo: boolean;
  ultimo_acesso: string | null;
  criado_em: string;
};

/** O time. `nome_planilha` = como a supervisora aparece na coluna SUPERVISÃO. */
export type Equipe = {
  id: string;
  nome: string;
  nome_planilha: string;
  ativa: boolean;
};

/** A pessoa, com os nomes com que aparece na coluna OPERADOR(A). */
export type Vendedor = {
  id: string;
  nome: string;
  nomes_planilha: string[];
};

/** "Vendedor na equipe X com meta Y, do ciclo A ao B (vazio = segue valendo)." */
export type Alocacao = {
  id: string;
  vendedor_id: string;
  equipe_id: string;
  meta: number;
  ciclo_inicio: string;
  ciclo_fim: string | null;
};

export type EventoHistorico = {
  id: string;
  quando: string;
  autor_nome: string | null;
  acao: string;
  vendedor_nome: string | null;
  equipe_nome: string | null;
  ciclo: string | null;
  detalhe: string | null;
};

export type Aviso = {
  id: string;
  titulo: string;
  texto: string;
  fixado: boolean;
  autor_nome: string | null;
  criado_em: string;
};
