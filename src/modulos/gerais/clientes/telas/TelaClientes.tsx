import { useEffect, useMemo, useState } from 'react';
import { ModeloLista } from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { AbaConfiguracoesClientes } from '../componentes/AbaConfiguracoesClientes';
import { AbaListaClientes } from '../componentes/AbaListaClientes';
import { AbaValidacaoApp } from '../componentes/AbaValidacaoApp';
import { useContadorPendentesApp } from '../servicos/useClientes';

export default function TelaClientes() {
  const podeValidarApp = usePermissao('clientes:validacao-app:executar');
  const podeConfigurar = usePermissao('clientes:configuracao:editar');
  const pendentesApp = useContadorPendentesApp(podeValidarApp);

  const abas = useMemo<ItemAba[]>(() => {
    const lista: ItemAba[] = [
      { id: 'clientes', rotulo: 'Clientes', icone: 'users' },
    ];
    if (podeValidarApp) {
      lista.push({
        id: 'validacao',
        rotulo: 'Validação do APP',
        icone: 'check-circle',
        contador: pendentesApp,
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
  }, [podeValidarApp, podeConfigurar, pendentesApp]);

  const [abaAtiva, definirAbaAtiva] = useState('clientes');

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
      {abaAtiva === 'validacao' && podeValidarApp && <AbaValidacaoApp />}
      {abaAtiva === 'configuracoes' && podeConfigurar && (
        <AbaConfiguracoesClientes />
      )}
    </ModeloLista>
  );
}
