import { useEffect, useMemo, useState } from 'react';
import { ModeloLista } from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { AbaConfiguracoesClientes } from '../componentes/AbaConfiguracoesClientes';
import { AbaListaClientes } from '../componentes/AbaListaClientes';
import { AbaValidacao } from '../componentes/AbaValidacao';
import { useContadoresValidacao } from '../servicos/useClientes';

export default function TelaClientes() {
  const { buscaAtual } = useNavegacao();
  const podeValidar = usePermissao('clientes:validacao-app:executar');
  const podeConfigurar = usePermissao('clientes:configuracao:editar');
  const { emAnalise, reservado, total } = useContadoresValidacao(podeValidar);

  const abas = useMemo<ItemAba[]>(() => {
    const lista: ItemAba[] = [
      { id: 'clientes', rotulo: 'Clientes', icone: 'users' },
    ];
    if (podeValidar) {
      lista.push({
        id: 'validacao',
        rotulo: 'Validação',
        icone: 'check-circle',
        contador: total,
      });
    }
    if (podeConfigurar) {
      lista.push({
        id: 'configuracoes',
        rotulo: 'Configurações',
        icone: 'settings',
      });
    }
    return lista;
  }, [podeValidar, podeConfigurar, total]);

  const abaDaUrl = useMemo(() => {
    const params = new URLSearchParams(buscaAtual);
    if (params.get('cadastro')) return 'validacao';
    return params.get('aba');
  }, [buscaAtual]);

  const [abaAtiva, definirAbaAtiva] = useState(() =>
    abaDaUrl === 'validacao' && podeValidar ? 'validacao' : 'clientes',
  );

  useEffect(() => {
    if (abaDaUrl && abas.some((a) => a.id === abaDaUrl)) {
      definirAbaAtiva(abaDaUrl);
    }
  }, [abaDaUrl, abas]);

  useEffect(() => {
    if (!abas.some((a) => a.id === abaAtiva)) {
      definirAbaAtiva('clientes');
    }
  }, [abas, abaAtiva]);

  return (
    <ModeloLista
      titulo="Clientes"
      trilha={['Início', 'Clientes']}
      abas={{
        ativa: abaAtiva,
        aoSelecionar: definirAbaAtiva,
        itens: abas,
      }}
    >
      {abaAtiva === 'clientes' && <AbaListaClientes />}
      {abaAtiva === 'validacao' && podeValidar && (
        <AbaValidacao emAnalise={emAnalise} reservado={reservado} />
      )}
      {abaAtiva === 'configuracoes' && podeConfigurar && (
        <AbaConfiguracoesClientes />
      )}
    </ModeloLista>
  );
}
