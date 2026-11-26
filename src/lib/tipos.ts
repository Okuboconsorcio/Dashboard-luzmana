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
  nome_planilha: string | null;
  ativo: boolean;
  ultimo_acesso: string | null;
  criado_em: string;
};

export type Vendedor = {
  id: string;
  nome: string;
  supervisora_id: string;
  meta: number;
};

export type Aviso = {
  id: string;
  titulo: string;
  texto: string;
  fixado: boolean;
  autor_nome: string | null;
  criado_em: string;
};
