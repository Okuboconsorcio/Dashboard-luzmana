import { exigirSessao } from "@/lib/sessao";
import { finalizado, minhaVez } from "@/lib/chamados";
import { chamadosVisiveis, quem } from "@/lib/chamados-servidor";
import ListaFiltrada from "../lista-filtrada";

export const metadata = { title: "Caixa de entrada · Chamados" };

export default async function Caixa() {
  const s = await exigirSessao();
  const q = quem(s);
  const abertos = (await chamadosVisiveis(s)).filter((c) => !finalizado(c));
  return (
    <ListaFiltrada
      titulo="Chamados em aberto"
      chamados={abertos}
      minhaVezIds={abertos.filter((c) => minhaVez(c, q)).map((c) => c.id)}
      vazio="Nenhum chamado em aberto."
    />
  );
}
