"use client";

import { useState } from "react";

/** Campo de anexos com o total escolhido e o aviso de limite antes de enviar. */
export default function CampoAnexos({ limite }: { limite: number }) {
  const [total, setTotal] = useState(0);
  const [qtd, setQtd] = useState(0);
  const mb = (b: number) => (b / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const passou = total > limite;

  return (
    <div>
      <label className="rotulo-campo">Anexos (opcional · até {mb(limite)} MB no total)</label>
      <input
        type="file"
        name="anexos"
        multiple
        onChange={(e) => {
          const arquivos = Array.from(e.target.files ?? []);
          setQtd(arquivos.length);
          setTotal(arquivos.reduce((s, f) => s + f.size, 0));
        }}
        className="block w-full text-sm text-cinza file:mr-3 file:rounded-lg file:border-0 file:bg-tinta file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-grafite"
      />
      {qtd > 0 && (
        <p className={`mt-1 text-xs ${passou ? "font-semibold text-red-700" : "text-tenue"}`}>
          {qtd} {qtd === 1 ? "arquivo" : "arquivos"} · {mb(total)} MB
          {passou && " — passou do limite, tire algum arquivo"}
        </p>
      )}
    </div>
  );
}
