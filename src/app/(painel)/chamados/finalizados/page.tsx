import { exigirSessao } from "@/lib/sessao";
import { finalizado } from "@/lib/chamados";
import { chamadosVisiveis } from "@/lib/chamados-servidor";
import ListaFiltrada from "../lista-filtrada";

export const metadata = { title: "Finalizados · Chamados" };

export default async function Finalizados() {
  const s = await exigirSessao();
  const fechados = (await chamadosVisiveis(s)).filter(finalizado);
  return <ListaFiltrada titulo="Chamados finalizados" chamados={fechados} minhaVezIds={[]} vazio="Nenhum chamado finalizado." />;
}
