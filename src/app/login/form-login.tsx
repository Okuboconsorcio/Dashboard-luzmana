"use client";

import { useActionState } from "react";
import { entrar, type EstadoLogin } from "./actions";

export default function FormLogin() {
  const [estado, acao, enviando] = useActionState<EstadoLogin, FormData>(entrar, {});

  return (
    <form action={acao} className="mt-6 flex flex-col gap-4">
      <div>
        <label htmlFor="email" className="rotulo-campo">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="campo !py-2.5"
        />
      </div>
      <div>
        <label htmlFor="senha" className="rotulo-campo">
          Senha
        </label>
        <input
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          className="campo !py-2.5"
        />
      </div>

      {estado.erro && (
        <p className="aviso-erro" role="alert">
          {estado.erro}
        </p>
      )}

      <button type="submit" disabled={enviando} className="btn btn-azul mt-1 !py-2.5">
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
