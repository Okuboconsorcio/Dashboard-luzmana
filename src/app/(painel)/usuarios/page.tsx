import { banco } from "@/lib/banco";
import { exigirGestor } from "@/lib/sessao";
import type { Equipe, Usuario } from "@/lib/tipos";
import Cabecalho from "@/components/cabecalho";
import UsuariosClient from "./usuarios-client";

export const metadata = { title: "Usuários" };

export default async function UsuariosPage() {
  const s = await exigirGestor();
  const { data: equipes } = await banco().from("equipes").select("id, nome, nome_planilha, ativa").order("nome");
  const { data } = await banco()
    .from("usuarios")
    .select("id, nome, email, tipo, equipe_id, ativo, ultimo_acesso, criado_em")
    .order("ativo", { ascending: false })
    .order("tipo")
    .order("nome");

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho
        bloco="Administração"
        titulo="Usuários"
        resumo="Quem acessa o painel. Só master e diretoria veem esta tela; só o master mexe em outro master."
      />
      <UsuariosClient
        usuarios={(data ?? []) as Usuario[]}
        equipes={(equipes ?? []) as Equipe[]}
        eu={{ id: s.id, tipo: s.tipo }}
      />
    </div>
  );
}
