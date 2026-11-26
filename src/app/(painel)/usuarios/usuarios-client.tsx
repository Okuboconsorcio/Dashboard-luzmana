"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { TIPOS, nomeDoTipo, type Equipe, type TipoUsuario, type Usuario } from "@/lib/tipos";
import { dataHoraBr } from "@/lib/formato";
import { criarUsuario, editarUsuario, excluirUsuario, trocarSenha, type Estado } from "./actions";

type Eu = { id: string; tipo: TipoUsuario };

export default function UsuariosClient({
  usuarios,
  equipes,
  eu,
}: {
  usuarios: Usuario[];
  equipes: Equipe[];
  eu: Eu;
}) {
  const [criando, setCriando] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [senhaDe, setSenhaDe] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<Estado>({});
  const [pendente, iniciar] = useTransition();

  const podeMexer = (tipo: string) => eu.tipo === "master" || tipo !== "master";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-cinza">
          {usuarios.filter((u) => u.ativo).length} ativos · {usuarios.length} no total
        </p>
        {!criando && (
          <button onClick={() => setCriando(true)} className="btn btn-azul">
            + Novo usuário
          </button>
        )}
      </div>

      {criando && <FormUsuario eu={eu} equipes={equipes} aoFechar={() => setCriando(false)} />}

      {mensagem.erro && <p className="aviso-erro">{mensagem.erro}</p>}
      {mensagem.ok && <p className="aviso-ok">{mensagem.ok}</p>}

      <section className={`painel overflow-x-auto ${pendente ? "opacity-60" : ""}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="cabecalho-tabela border-b border-linha text-left">
              <th className="px-5 py-3">Nome</th>
              <th className="px-4 py-3">E-mail</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Equipe</th>
              <th className="px-4 py-3">Último acesso</th>
              <th className="px-5 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <FragmentoUsuario
                key={u.id}
                u={u}
                eu={eu}
                equipes={equipes}
                podeMexer={podeMexer(u.tipo)}
                editando={editando === u.id}
                trocandoSenha={senhaDe === u.id}
                aoEditar={() => {
                  setEditando(editando === u.id ? null : u.id);
                  setSenhaDe(null);
                }}
                aoSenha={() => {
                  setSenhaDe(senhaDe === u.id ? null : u.id);
                  setEditando(null);
                }}
                aoFechar={() => {
                  setEditando(null);
                  setSenhaDe(null);
                }}
                aoExcluir={() => {
                  if (!confirm(`Excluir o acesso de ${u.nome}? Isso não pode ser desfeito.`)) return;
                  iniciar(async () => setMensagem(await excluirUsuario(u.id)));
                }}
              />
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function FragmentoUsuario({
  u,
  eu,
  equipes,
  podeMexer,
  editando,
  trocandoSenha,
  aoEditar,
  aoSenha,
  aoFechar,
  aoExcluir,
}: {
  u: Usuario;
  eu: Eu;
  equipes: Equipe[];
  podeMexer: boolean;
  editando: boolean;
  trocandoSenha: boolean;
  aoEditar: () => void;
  aoSenha: () => void;
  aoFechar: () => void;
  aoExcluir: () => void;
}) {
  return (
    <>
      <tr className={`whitespace-nowrap border-b border-linha/70 ${u.ativo ? "" : "text-tenue"}`}>
        <td className="px-5 py-3 font-medium">
          {u.nome}
          {u.id === eu.id && <span className="ml-2 text-xs font-normal text-azul">(você)</span>}
          {!u.ativo && <span className="ml-2 rounded bg-papel px-1.5 py-0.5 text-[0.65rem] uppercase">inativo</span>}
        </td>
        <td className="px-4 py-3">{u.email}</td>
        <td className="px-4 py-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              u.tipo === "master" ? "bg-tinta text-white" : u.tipo === "diretoria" ? "bg-azul text-white" : "bg-azul/10 text-azul-escuro"
            }`}
          >
            {nomeDoTipo(u.tipo)}
          </span>
        </td>
        <td className="px-4 py-3 text-cinza">{equipes.find((e) => e.id === u.equipe_id)?.nome ?? "—"}</td>
        <td className="px-4 py-3 text-cinza">{u.ultimo_acesso ? dataHoraBr(u.ultimo_acesso) : "nunca entrou"}</td>
        <td className="px-5 py-3 text-right">
          {podeMexer ? (
            <div className="flex justify-end gap-3 text-xs">
              <button onClick={aoEditar} className="link">Editar</button>
              <button onClick={aoSenha} className="link">Trocar senha</button>
              {u.id !== eu.id && (
                <button onClick={aoExcluir} className="font-medium text-red-700 hover:underline">Excluir</button>
              )}
            </div>
          ) : (
            <span className="text-xs text-tenue">só o master</span>
          )}
        </td>
      </tr>
      {editando && (
        <tr className="border-b border-linha bg-papel/60">
          <td colSpan={6} className="px-5 py-4">
            <FormUsuario eu={eu} equipes={equipes} usuario={u} aoFechar={aoFechar} />
          </td>
        </tr>
      )}
      {trocandoSenha && (
        <tr className="border-b border-linha bg-papel/60">
          <td colSpan={6} className="px-5 py-4">
            <FormSenha usuario={u} aoFechar={aoFechar} />
          </td>
        </tr>
      )}
    </>
  );
}

function FormUsuario({
  eu,
  equipes,
  usuario,
  aoFechar,
}: {
  eu: Eu;
  equipes: Equipe[];
  usuario?: Usuario;
  aoFechar: () => void;
}) {
  const [estado, acao, enviando] = useActionState<Estado, FormData>(
    usuario ? editarUsuario : criarUsuario,
    {}
  );
  const [tipo, setTipo] = useState<string>(usuario?.tipo ?? "supervisao");
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok && !usuario && form.current) {
      // O reset devolveria o "Tipo" para a 1ª opção só na tela; volta tela e estado juntos.
      form.current.reset();
      (form.current.elements.namedItem("tipo") as HTMLSelectElement).value = "supervisao";
      setTipo("supervisao");
    }
  }, [estado, usuario]);

  const tipos = TIPOS.filter((t) => eu.tipo === "master" || t.valor !== "master");

  return (
    <form ref={form} action={acao} className={`${usuario ? "" : "painel p-5"} flex flex-col gap-3`}>
      {usuario && <input type="hidden" name="id" value={usuario.id} />}
      {!usuario && <h3 className="font-semibold">Novo usuário</h3>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="rotulo-campo">Nome</label>
          <input name="nome" required defaultValue={usuario?.nome} className="campo" />
        </div>
        <div>
          <label className="rotulo-campo">E-mail (login)</label>
          <input name="email" type="email" required defaultValue={usuario?.email} className="campo" />
        </div>
        <div>
          <label className="rotulo-campo">Tipo de usuário</label>
          <select
            name="tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            disabled={usuario?.id === eu.id}
            className="campo"
          >
            {tipos.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.nome}
              </option>
            ))}
          </select>
          {/* select desabilitado não vai no formulário */}
          {usuario?.id === eu.id && <input type="hidden" name="tipo" value={tipo} />}
        </div>
        {tipo === "supervisao" ? (
          <div>
            <label className="rotulo-campo">Equipe dela</label>
            <select name="equipe_id" required defaultValue={usuario?.equipe_id ?? ""} className="campo">
              <option value="" disabled>
                Escolha a equipe
              </option>
              {equipes
                .filter((e) => e.ativa || e.id === usuario?.equipe_id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
            </select>
          </div>
        ) : (
          <div />
        )}
        {!usuario && (
          <div>
            <label className="rotulo-campo">Senha inicial (mín. 10 caracteres)</label>
            <input name="senha" type="password" required minLength={10} autoComplete="new-password" className="campo" />
          </div>
        )}
        {usuario && (
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input
              type="checkbox"
              name="ativo"
              defaultChecked={usuario.ativo}
              disabled={usuario.id === eu.id}
              className="h-4 w-4 accent-azul"
            />
            Ativo (pode entrar)
            {usuario.id === eu.id && <input type="hidden" name="ativo" value="on" />}
          </label>
        )}
      </div>
      {estado.erro && <p className="aviso-erro">{estado.erro}</p>}
      {estado.ok && <p className="aviso-ok">{estado.ok}</p>}
      <div className="flex gap-2">
        <button disabled={enviando} className="btn btn-azul">
          {enviando ? "Salvando…" : usuario ? "Salvar" : "Criar acesso"}
        </button>
        <button type="button" onClick={aoFechar} className="btn btn-contorno">
          Fechar
        </button>
      </div>
    </form>
  );
}

function FormSenha({ usuario, aoFechar }: { usuario: Usuario; aoFechar: () => void }) {
  const [estado, acao, enviando] = useActionState<Estado, FormData>(trocarSenha, {});
  return (
    <form action={acao} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={usuario.id} />
      <div>
        <label className="rotulo-campo">Nova senha para {usuario.nome} (mín. 10 caracteres)</label>
        <input name="senha" type="password" required minLength={10} autoComplete="new-password" className="campo !w-72" />
      </div>
      <button disabled={enviando} className="btn btn-azul">
        {enviando ? "Trocando…" : "Trocar senha"}
      </button>
      <button type="button" onClick={aoFechar} className="btn btn-contorno">
        Fechar
      </button>
      {estado.erro && <p className="aviso-erro w-full">{estado.erro}</p>}
      {estado.ok && <p className="aviso-ok w-full">{estado.ok}</p>}
    </form>
  );
}
