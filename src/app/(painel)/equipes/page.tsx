import { exigirSessao } from "@/lib/sessao";
import { lerVendas, type Venda } from "@/lib/planilha";
import { cicloAtual, hojeIso, listarCiclos } from "@/lib/ciclos";
import { carregarEquipes, equipesVisiveis, linhasDeMeta } from "@/lib/equipes";
import { chaveNome } from "@/lib/texto";
import Cabecalho from "@/components/cabecalho";
import PainelMeta from "@/components/painel-meta";
import ErroPlanilha from "@/components/erro-planilha";
import GestaoEquipe from "./gestao-equipe";
import SeletorCiclo from "./seletor-ciclo";

export const metadata = { title: "Equipes" };

export default async function EquipesPage({
  searchParams,
}: {
  searchParams: Promise<{ ciclo?: string }>;
}) {
  const s = await exigirSessao();
  const { ciclo: chave } = await searchParams;
  const ciclos = listarCiclos(14);
  const ciclo = ciclos.find((c) => c.chave === chave) ?? cicloAtual();
  const hoje = hojeIso();

  const todas = await carregarEquipes();
  const equipes = equipesVisiveis(todas, s);

  let erro = "";
  let lidaEm: number | undefined;
  let vendas: Venda[] = [];
  let operadoresPlanilha: string[] = [];
  try {
    const base = await lerVendas();
    lidaEm = base.lidaEm;
    vendas = base.vendas.filter((v) => v.data >= ciclo.inicio && v.data <= ciclo.fim);
    // Sugestões de nome: quem vendeu nos últimos ciclos (como está na planilha).
    const desde = ciclos[Math.min(3, ciclos.length - 1)].inicio;
    operadoresPlanilha = [
      ...new Set(base.vendas.filter((v) => v.data >= desde).map((v) => v.operador)),
    ]
      .filter((n) => n && n !== "SEM OPERADOR")
      .sort();
  } catch (e) {
    erro = (e as Error).message;
  }

  // Vendedores que aparecem na planilha no ciclo e não estão em nenhuma equipe:
  // as vendas deles não entram em meta nenhuma.
  const cadastrados = new Set(todas.flatMap((e) => e.vendedores.map((v) => chaveNome(v.nome))));
  const semEquipe = new Map<string, { credito: number; supervisao: string }>();
  for (const v of vendas) {
    if (v.operador === "SEM OPERADOR" || cadastrados.has(chaveNome(v.operador))) continue;
    const atual = semEquipe.get(v.operador) ?? { credito: 0, supervisao: v.supervisao };
    atual.credito += v.credito;
    semEquipe.set(v.operador, atual);
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho
        bloco="Equipes"
        titulo={s.gestor ? "Equipes de vendas" : "Minha equipe"}
        resumo={
          s.gestor
            ? "Monte a equipe de cada supervisora e defina a meta de cada vendedor. A meta da supervisora é a soma da equipe."
            : "Andamento da meta da sua equipe no ciclo."
        }
        lidaEm={lidaEm}
        acoes={<SeletorCiclo ciclos={ciclos} atual={ciclo.chave} />}
      />

      {erro && <ErroPlanilha mensagem={erro} />}

      {equipes.length === 0 && (
        <p className="painel px-5 py-6 text-sm text-cinza">
          {s.gestor
            ? "Nenhuma supervisora cadastrada. Crie os logins do tipo Supervisão em Usuários; cada uma vira uma equipe aqui."
            : "Sua equipe ainda não foi montada. Peça à diretoria para cadastrar seus vendedores."}
        </p>
      )}

      <div className="grid gap-6 2xl:grid-cols-2">
        {equipes.map((e) => (
          <div key={e.supervisora.id} className="flex flex-col gap-3">
            <PainelMeta
              titulo={`Equipe ${e.supervisora.nome}`}
              linhas={linhasDeMeta(e, vendas)}
              ciclo={ciclo}
              hoje={hoje}
              mostrarEquipe={!s.gestor}
            />
            {s.gestor && (
              <GestaoEquipe
                supervisora={{ id: e.supervisora.id, nome: e.supervisora.nome }}
                vendedores={e.vendedores}
                linhas={linhasDeMeta(e, vendas)}
                outrasEquipes={todas
                  .filter((o) => o.supervisora.id !== e.supervisora.id)
                  .map((o) => ({ id: o.supervisora.id, nome: o.supervisora.nome }))}
                sugestoes={operadoresPlanilha.filter((n) => !cadastrados.has(chaveNome(n)))}
              />
            )}
          </div>
        ))}
      </div>

      {s.gestor && semEquipe.size > 0 && (
        <section className="painel border-amber-200 p-5">
          <h2 className="sobrancelha !text-amber-800">Vendedores da planilha sem equipe no ciclo</h2>
          <p className="mt-1 text-sm text-cinza">
            As vendas destes nomes não entram em nenhuma meta. Adicione-os à equipe certa acima (o nome
            precisa ser igual ao da coluna OPERADOR(A)).
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {[...semEquipe.entries()]
              .sort((a, b) => b[1].credito - a[1].credito)
              .map(([nome, d]) => (
                <li key={nome} className="rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-900">
                  {nome} <span className="text-amber-900/60">· {d.supervisao}</span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}
