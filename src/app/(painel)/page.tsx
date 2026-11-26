import Link from "next/link";
import { banco } from "@/lib/banco";
import { exigirSessao } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { cicloAtual, hojeIso } from "@/lib/ciclos";
import { carregarEquipes, equipesVisiveis, linhasDeMeta } from "@/lib/equipes";
import type { Aviso } from "@/lib/tipos";
import PainelMeta from "@/components/painel-meta";
import ErroPlanilha from "@/components/erro-planilha";
import BotaoAtualizar from "@/components/botao-atualizar";
import Avisos from "./avisos";

export default async function InicioPage() {
  const s = await exigirSessao();
  const ciclo = cicloAtual();
  const hoje = hojeIso();

  const { data: avisos } = await banco()
    .from("avisos")
    .select("id, titulo, texto, fixado, autor_nome, criado_em")
    .order("fixado", { ascending: false })
    .order("criado_em", { ascending: false })
    .limit(30);

  const equipes = equipesVisiveis(await carregarEquipes(), s);

  let erroPlanilha = "";
  let lidaEm: number | undefined;
  let vendasDoCiclo: Awaited<ReturnType<typeof lerVendas>>["vendas"] = [];
  try {
    const base = await lerVendas();
    lidaEm = base.lidaEm;
    vendasDoCiclo = base.vendas.filter((v) => v.data >= ciclo.inicio && v.data <= ciclo.fim);
  } catch (e) {
    erroPlanilha = (e as Error).message;
  }

  const saudacao = (() => {
    const h = Number(
      new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })
    );
    return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  })();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="olho">Início</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]">
            {saudacao}, {s.nome.split(" ")[0]}.
          </h1>
          <p className="mt-1 text-sm text-cinza">
            Ciclo {ciclo.nome}: de {ciclo.inicio.split("-").reverse().join("/")} a{" "}
            {ciclo.fim.split("-").reverse().join("/")}.
          </p>
        </div>
        {lidaEm !== undefined && <BotaoAtualizar lidaEm={lidaEm} />}
      </header>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Metas */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="sobrancelha">{s.gestor ? "Metas das equipes" : "Meta da minha equipe"}</h2>
            <Link href="/equipes" className="link text-xs">
              Ver equipes →
            </Link>
          </div>

          {erroPlanilha && <ErroPlanilha mensagem={erroPlanilha} />}

          {!erroPlanilha && equipes.length === 0 && (
            <p className="painel px-5 py-6 text-sm text-cinza">
              {s.gestor
                ? "Nenhuma supervisora cadastrada ainda. Crie os logins de supervisão em Usuários e monte as equipes em Equipes."
                : "Sua equipe ainda não foi montada. Peça à diretoria para cadastrar seus vendedores."}
            </p>
          )}

          {!erroPlanilha &&
            equipes.map((e) => (
              <PainelMeta
                key={e.supervisora.id}
                titulo={s.gestor ? `Equipe ${e.supervisora.nome}` : "Minha equipe"}
                linhas={linhasDeMeta(e, vendasDoCiclo)}
                ciclo={ciclo}
                hoje={hoje}
                mostrarEquipe={!s.gestor}
              />
            ))}
        </section>

        {/* Avisos */}
        <Avisos avisos={(avisos ?? []) as Aviso[]} podeEditar={s.gestor} />
      </div>
    </div>
  );
}
