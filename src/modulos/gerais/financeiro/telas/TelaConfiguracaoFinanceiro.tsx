import { useRef } from 'react';
import { MesaFormulario, useAviso, useCartoesEdicao, useModoEdicao } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { CentrosDeCusto } from '../componentes/CentrosDeCusto';
import { ContasConfiguracao } from '../componentes/ContasConfiguracao';
import { LancamentosAutomaticos } from '../componentes/LancamentosAutomaticos';
import { PlanoDeContas } from '../componentes/PlanoDeContas';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';

const CARTOES = {
  contas: { titulo: 'Contas', erros: /^contas/ },
  plano: { titulo: 'Plano de contas', erros: /^(classes|categorias)/ },
  centros: { titulo: 'Centros de custo', erros: /^centros/ },
  entra: { titulo: 'Quando o cliente paga', erros: /^(contaPorForma|categoriaPorModulo|categoriaPorParte)/ },
  sai: { titulo: 'Quando o escritório paga a equipe', erros: /^(categoriaComissoes|categoriaPorFolha|centroSede)/ },
};

export type SecaoFinanceiro = keyof typeof CARTOES;

export default function TelaConfiguracaoFinanceiro({
  secao,
  original,
  aoSalvar,
}: {
  secao: SecaoFinanceiro;
  original: ConfiguracaoFinanceiro;
  aoSalvar: (salvo: ConfiguracaoFinanceiro) => void;
}) {
  const podeEditar = usePermissao('financeiro:config:editar');
  const { notificar } = useAviso();
  const edicao = useModoEdicao(original);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: () => salvar() });
  const seq = useRef(0);

  async function salvar(mudanca: (a: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro = (a) => a) {
    await edicao.executarSalvamento(async (rascunho) => {
      const salvo = await servicoFinanceiroApi.salvarConfiguracao(mudanca(rascunho));
      aoSalvar(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });
  }

  const comuns = {
    cfg: edicao.editando ? edicao.rascunho : original,
    cartao: cartao(secao),
    erros: edicao.erros,
    atualizar: edicao.atualizar,
    limparErro: edicao.limparErro,
  };
  const daLista = {
    ...comuns,
    remover: (f: (a: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro) => void salvar(f),
    chaveNova: (prefixo: string) => {
      seq.current += 1;
      return `${prefixo}-novo-${seq.current}`;
    },
  };

  if (secao === 'contas') return <ContasConfiguracao {...daLista} />;
  if (secao === 'plano') return <PlanoDeContas {...daLista} />;
  if (secao === 'centros') return <CentrosDeCusto {...daLista} />;
  return (
    <MesaFormulario>
      <LancamentosAutomaticos {...comuns} parte={secao} />
    </MesaFormulario>
  );
}
