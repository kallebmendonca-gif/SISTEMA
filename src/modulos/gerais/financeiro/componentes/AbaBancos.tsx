import { useCallback, useEffect, useState } from 'react';
import { Abas, CartaoConta, Dinheiro, EstadoCarregando, EstadoErro, NoTopo, Painel, Selecao } from '../../../../design-system';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { hojeIso, limitesDoMes, mesAtual, opcoesMeses } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, RespostaTesouraria } from '../tipos';
import { AbaExtrato } from './AbaExtrato';
import { SemConta } from './SemConta';
import { Transferencias } from './Transferencias';

type ParteBancos = 'pendente' | 'sem_conta' | 'transferencias' | 'conciliado' | 'ignorado';

/** Bancos: o saldo de cada conta e o que falta para ele bater com o banco (extrato a conciliar, valor sem conta). */
export function AbaBancos({ configuracao: cfg, podeEditar }: { configuracao: ConfiguracaoFinanceiro; podeEditar: boolean }) {
  const [mes, definirMes] = useEstadoGuardado('bancos.mes', mesAtual());
  // sem escolha, abre no que há a resolver
  const [escolhida, definirEscolhida] = useEstadoGuardado<ParteBancos | null>('bancos.parte', null);
  const [dados, definirDados] = useState<RespostaTesouraria | null>(null);
  const [aConciliar, definirAConciliar] = useState(0);
  const [semConta, definirSemConta] = useState(0);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const { de, ate } = limitesDoMes(mes);
      const [saldos, extrato, semDono] = await Promise.all([
        // o mês corrente vai até hoje
        servicoFinanceiroApi.obterTesouraria(de, mes === mesAtual() ? hojeIso() : ate),
        servicoFinanceiroApi.listarExtrato('pendente', ''),
        servicoFinanceiroApi.listarLancamentos({ conta: 'sem', situacao: 'pago' }, 1),
      ]);
      definirAConciliar(extrato.pendentes);
      definirSemConta(semDono.total);
      definirDados(saldos);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [mes]);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  // a conta desativada só aparece se ainda tem saldo
  const contas = (dados?.contas ?? []).filter((c) => c.saldo !== 0 || cfg.contas.some((x) => x.id === c.id && x.ativo));
  const total = contas.reduce((s, c) => s + c.saldo, 0) + (dados?.semConta ?? 0);
  const parte: ParteBancos = escolhida ?? (!aConciliar && semConta ? 'sem_conta' : 'pendente');
  const mudou = () => void carregar();

  return (
    <div className="flex flex-col gap-4">
      <NoTopo lugar="seletores">
        <Selecao aria-label="Mês" className="w-44" valor={mes} aoMudar={definirMes} opcoes={opcoesMeses()} />
      </NoTopo>
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={mudou} />
      ) : !dados ? (
        <EstadoCarregando />
      ) : (
        <>
          <div className="nova-carteira">
            <div className="nova-bolso">
              <Painel>
                <p className="text-base font-medium">Saldo total</p>
                <div>
                  <Dinheiro valor={total} tamanho="lg" />
                  <p className="rotulo mt-2">{contas.length} contas</p>
                </div>
              </Painel>
            </div>
            <div className="nova-cartoes">
              {contas.map((c) => (
                <CartaoConta key={c.id} nome={c.rotulo} saldo={c.saldo} />
              ))}
              {dados.semConta !== 0 && <CartaoConta nome="Sem conta" saldo={dados.semConta} falta icone="alert-triangle" />}
            </div>
          </div>

          <Abas
            variante="internas"
            itens={[
              { id: 'pendente', rotulo: 'A conciliar', contador: aConciliar },
              { id: 'sem_conta', rotulo: 'Sem conta', contador: semConta },
              { id: 'transferencias', rotulo: 'Transferências', contador: dados.itens.length },
              { id: 'conciliado', rotulo: 'Conciliados' },
              { id: 'ignorado', rotulo: 'Ignorados' },
            ]}
            ativa={parte}
            aoSelecionar={(id) => definirEscolhida(id as ParteBancos)}
          />
          {parte === 'transferencias' ? (
            <Transferencias itens={dados.itens} configuracao={cfg} podeEditar={podeEditar} aoMudar={mudou} />
          ) : parte === 'sem_conta' ? (
            <SemConta configuracao={cfg} podeEditar={podeEditar} aoMudar={mudou} />
          ) : (
            <AbaExtrato key={parte} configuracao={cfg} situacao={parte} aoMudar={mudou} />
          )}
        </>
      )}
    </div>
  );
}
