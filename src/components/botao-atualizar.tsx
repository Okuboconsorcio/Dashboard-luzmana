"use client";

import { useTransition } from "react";
import { atualizarPlanilha } from "@/app/(painel)/acoes-gerais";

/** Mostra quando a planilha foi lida e força uma nova leitura. */
export default function BotaoAtualizar({ lidaEm }: { lidaEm: number }) {
  const [pendente, iniciar] = useTransition();
  const hora = new Date(lidaEm).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <button
      type="button"
      onClick={() => iniciar(() => atualizarPlanilha())}
      disabled={pendente}
      className="btn btn-contorno !px-3 !py-1.5 !text-xs !font-medium"
      title="Ler a planilha de vendas de novo"
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-3.5 w-3.5 ${pendente ? "animate-spin" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
      </svg>
      {pendente ? "Atualizando…" : `Planilha lida às ${hora}`}
    </button>
  );
}
