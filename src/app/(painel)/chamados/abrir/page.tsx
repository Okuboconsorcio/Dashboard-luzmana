import { exigirSessao } from "@/lib/sessao";
import { destinatarios, quem } from "@/lib/chamados-servidor";
import { nomeDoTipo } from "@/lib/tipos";
import FormAbrir from "./form-abrir";

export const metadata = { title: "Abrir chamado" };

export default async function AbrirChamado() {
  const s = await exigirSessao();
  const pessoas = (await destinatarios(s)).map((p) => ({ id: p.id, nome: `${p.nome} (${nomeDoTipo(p.tipo)})` }));
  return <FormAbrir ehAdm={quem(s).ehAdm} pessoas={pessoas} />;
}
