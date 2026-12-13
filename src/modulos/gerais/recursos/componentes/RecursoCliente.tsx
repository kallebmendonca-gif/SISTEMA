import { useCallback, useEffect, useState } from 'react';
import { EstadoCarregando, EstadoErro, mascararCpf } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { FichaCliente } from '../../clientes/componentes/FichaCliente';
import {
  ID_ABA_RECURSO,
  ROTULO_ABA_RECURSO,
  ROTULO_VERTICAL_RECURSO,
} from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type { ModuloRecurso, RespostaDetalheRecurso } from '../tipos';
import { AbaRecursoCliente } from './AbaRecursoCliente';

export interface PropriedadesRecursoCliente {
  modulo: ModuloRecurso;
  recursoId: string;
}

/**
 * Tela do Recurso de um cliente: usa a mesma FichaCliente com a aba Recurso aberta primeiro.
 * Parametrizada por vertical para poder ser registrada em Recursos ou dentro de cada vertical.
 */
export function RecursoCliente({ modulo, recursoId }: PropriedadesRecursoCliente) {
  const { irPara } = useNavegacao();
  const { config } = useConfiguracao();
  const podeEditarPermissao = usePermissao('recursos:processo:editar');

  const [dados, definirDados] = useState<RespostaDetalheRecurso | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [carregando, definirCarregando] = useState(true);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const r = await servicoRecursosApi.obter(recursoId);
      definirDados(r);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar recurso');
    } finally {
      definirCarregando(false);
    }
  }, [recursoId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erro && !dados) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  }
  if (carregando && !dados) {
    return <EstadoCarregando variante="ficha" />;
  }
  if (!dados) return null;

  const { recurso, config: configRecurso, historico } = dados;
  const moduloEfetivo = recurso.modulo || modulo;
  const rotuloVertical =
    config.escritorio.rotulos[moduloEfetivo] ?? ROTULO_VERTICAL_RECURSO[moduloEfetivo];
  const podeEditar = podeEditarPermissao && recurso.podeEditar;

  const resumoFallback = recurso.clienteResumo
    ? {
        nome: recurso.clienteResumo.nome,
        cpf: mascararCpf(recurso.clienteResumo.cpf),
        regiaoNome: recurso.clienteResumo.regiaoNome ?? undefined,
        localidadeNome: recurso.clienteResumo.localidadeNome ?? undefined,
      }
    : undefined;

  return (
    <FichaCliente
      clienteId={recurso.clienteId}
      abaInicial={ID_ABA_RECURSO}
      aoVoltar={() => irPara(`/recursos/${moduloEfetivo}`)}
      rotuloVoltar="Recursos"
      trilha={['Início', 'Recursos', rotuloVertical, recurso.clienteResumo?.nome ?? 'Recurso']}
      resumoFallback={resumoFallback}
      abasExtras={[
        {
          id: ID_ABA_RECURSO,
          rotulo: ROTULO_ABA_RECURSO,
          conteudo: (
            <AbaRecursoCliente
              recurso={recurso}
              config={configRecurso}
              historico={historico}
              podeEditar={podeEditar}
              aoAtualizar={carregar}
            />
          ),
        },
      ]}
    />
  );
}
