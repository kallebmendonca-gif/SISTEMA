import { useMemo } from 'react';
import { CampoLeitura, CartaoEditavel, ListaCamposLeitura, useAviso, useModoEdicao } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { ROTULO_TIPO_CLIENTE, rotuloCiclo, rotuloPortaria } from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { EntradaDefeso, RequerimentoDefeso } from '../tipos';
import { CamposEntrada } from './CamposEntrada';

/** a entrada no ciclo de quem ainda tem o RGP a tratar */
export function CartaoEntrada({
  requerimento: r,
  podeEditar,
  aoSalvar,
}: {
  requerimento: RequerimentoDefeso;
  podeEditar: boolean;
  aoSalvar: () => Promise<void>;
}) {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const salvo = useMemo<EntradaDefeso>(
    () => ({ ciclo: r.ciclo, tipoCliente: r.tipoCliente ?? '', portaria: r.portaria ?? '', primeiroRecebimento: r.primeiroRecebimento ?? '' }),
    [r],
  );
  const edicao = useModoEdicao(salvo);
  const portaria = config.defeso.portarias.find((p) => p.id === r.portaria);

  async function salvar() {
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      await servicoDefesoApi.salvarEntrada(r.id, edicao.rascunho);
      edicao.concluir(edicao.rascunho);
      notificar({ tom: 'sucesso', titulo: 'Entrada no ciclo salva' });
      await aoSalvar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) edicao.definirErros(e.campos);
      edicao.definirErroGeral(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      edicao.definirSalvando(false);
    }
  }

  return (
    <CartaoEditavel
      titulo="Entrada no ciclo"
      // depois do requerimento, a entrada não muda (o servidor confere o mesmo)
      podeEditar={podeEditar && (r.situacao === 'em_preparacao' || r.situacao === 'preparado')}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        <ListaCamposLeitura colunas={2}>
          <CampoLeitura rotulo="Ciclo" valor={rotuloCiclo(r.ciclo)} tabular />
          <CampoLeitura rotulo="Classificação" valor={r.tipoCliente ? ROTULO_TIPO_CLIENTE[r.tipoCliente] : null} />
          <CampoLeitura rotulo="Portaria" valor={portaria ? rotuloPortaria(portaria) : r.portaria} tabular />
          <CampoLeitura rotulo="1º recebimento" valor={r.primeiroRecebimento} tabular />
        </ListaCamposLeitura>
      }
      edicao={
        <CamposEntrada
          valor={edicao.rascunho}
          aoMudar={(m, chaves) => {
            edicao.atualizar((atual) => ({ ...atual, ...m }));
            edicao.limparErro(...chaves);
          }}
          erros={edicao.erros}
          desabilitado={edicao.salvando}
        />
      }
    />
  );
}
