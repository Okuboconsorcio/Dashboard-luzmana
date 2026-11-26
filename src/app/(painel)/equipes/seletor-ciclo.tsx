"use client";

import { useRouter } from "next/navigation";
import type { Ciclo } from "@/lib/ciclos";

export default function SeletorCiclo({ ciclos, atual }: { ciclos: Ciclo[]; atual: string }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-xs text-cinza">
      Ciclo
      <select
        value={atual}
        onChange={(e) => router.push(`/equipes?ciclo=${e.target.value}`)}
        className="campo !w-auto !py-1.5"
      >
        {ciclos.map((c) => (
          <option key={c.chave} value={c.chave}>
            {c.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
