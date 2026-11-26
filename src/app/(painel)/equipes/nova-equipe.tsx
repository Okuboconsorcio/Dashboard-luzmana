"use client";

import { useActionState, useState } from "react";
import { criarEquipe, type Estado } from "./actions";

/** Nova equipe (quando entrar outra supervisora). */
export default function NovaEquipe() {
  const [aberto, setAberto] = useState(false);
  const [estado, acao, enviando] = useActionState<Estado, FormData>(async (anterior, dados) => {
    const r = await criarEquipe(anterior, dados);
    if (r.ok) setAberto(false); // fechar desmonta o formulário: não precisa limpar
    return r;
  }, {});

  if (!aberto) {
    return (
      <div>
        <button onClick={() => setAberto(true)} className="btn btn-contorno">
          + Nova equipe
        </button>
      </div>
    );
  }

  return (
    <form action={acao} className="painel flex flex-wrap items-end gap-3 p-5">
      <div className="min-w-[200px] flex-1">
        <label className="rotulo-campo">Nome da equipe (supervisora)</label>
        <input name="nome" required className="campo" placeholder="Ex.: Joyce Silva" />
      </div>
      <div className="min-w-[200px] flex-1">
        <label className="rotulo-campo">Como aparece na coluna SUPERVISÃO</label>
        <input name="nome_planilha" required className="campo" placeholder="Ex.: JOYCE SILVA" />
      </div>
      <button disabled={enviando} className="btn btn-azul">
        {enviando ? "Criando…" : "Criar equipe"}
      </button>
      <button type="button" onClick={() => setAberto(false)} className="btn btn-contorno">
        Cancelar
      </button>
      {estado.erro && <p className="aviso-erro w-full">{estado.erro}</p>}
      <p className="w-full text-xs text-tenue">
        Depois, ligue o login da supervisora a esta equipe em Usuários.
      </p>
    </form>
  );
}
