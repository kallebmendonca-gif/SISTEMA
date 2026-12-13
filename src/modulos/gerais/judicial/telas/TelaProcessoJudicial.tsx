import { useCallback, useEffect, useState } from 'react';
import {
  EstadoCarregando,
  EstadoErro,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { FichaCliente } from '../../clientes/componentes/FichaCliente';
import { AbaProcessoJudicial } from '../componentes/AbaProcessoJudicial';
import { formatarCpfBr } from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  ConfiguracaoJudicial,
  OpcaoAdvogado,
  ProcessoJudicialDetalhe,
} from '../tipos';

export default function TelaProcessoJudicial() {
  const { irPara } = useNavegacao();
  const { processoId } = useParametrosRota();

  const podeCriar = usePermissao('judicial:processo:criar');
  const podeGerenciar = usePermissao('judicial:prazo:gerenciar');
  const podeEditar = podeCriar || podeGerenciar;

  const [processo, definirProcesso] = useState<ProcessoJudicialDetalhe | null>(
    null,
  );
  const [config, definirConfig] = useState<ConfiguracaoJudicial | null>(null);
  const [advogados, definirAdvogados] = useState<OpcaoAdvogado[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregarConfig = useCallback(async () => {
    const c = await servicoJudicialApi.obterConfiguracao();
    definirConfig(c);
  }, []);

  const carregar = useCallback(async () => {
    if (!processoId) {
      definirErro('Processo não informado.');
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const [p, c, a] = await Promise.all([
        servicoJudicialApi.obterProcesso(processoId),
        servicoJudicialApi.obterConfiguracao(),
        servicoJudicialApi.listarAdvogados(),
      ]);
      definirProcesso(p);
      definirConfig(c);
      definirAdvogados(a);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar processo');
    } finally {
      definirCarregando(false);
    }
  }, [processoId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (carregando) return <EstadoCarregando variante="ficha" />;
  if (erro || !processo || !config) {
    return (
      <EstadoErro
        mensagem={erro ?? 'Processo não encontrado.'}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }

  const totalProcessosCliente = processo.outrosProcessosCliente.length;

  return (
    <FichaCliente
      key={processo.id}
      clienteId={processo.clienteId}
      abaInicial="processo"
      trilha={['Início', 'Judicial', processo.clienteNome]}
      aoVoltar={() => irPara('/judicial')}
      rotuloVoltar="Judicial"
      resumoFallback={{
        nome: processo.clienteNome,
        cpf: formatarCpfBr(processo.clienteCpf),
        regiaoNome: processo.regiaoNome,
        localidadeNome: processo.localidadeNome,
      }}
      abasExtras={[
        {
          id: 'processo',
          rotulo:
            totalProcessosCliente > 1
              ? `Processos (${totalProcessosCliente})`
              : 'Processo',
          icone: 'gavel',
          conteudo: (
            <AbaProcessoJudicial
              processo={processo}
              configuracao={config}
              advogados={advogados}
              podeEditar={podeEditar}
              aoAtualizar={definirProcesso}
              aoRecarregarConfig={carregarConfig}
            />
          ),
        },
      ]}
    />
  );
}
