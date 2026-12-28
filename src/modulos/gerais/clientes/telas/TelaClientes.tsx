import { useMemo } from 'react';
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

  // a função vem da linha do alto (?aba=); um cadastro aberto pelo endereço é da Validação
  const abaDaUrl = useMemo(() => {
    const params = new URLSearchParams(buscaAtual);
    if (params.get('cadastro')) return 'validacao';
    return params.get('aba');
  }, [buscaAtual]);
  const abaAtiva = abas.find((a) => a.id === abaDaUrl)?.id ?? 'clientes';
  const rotuloAba = abas.find((a) => a.id === abaAtiva)?.rotulo ?? 'Clientes';

  // o cadastro aberto é uma ficha: sai o título e as abas do módulo
  if (abaAtiva === 'validacao' && podeValidar && new URLSearchParams(buscaAtual).get('cadastro')) {
    return <AbaValidacao emAnalise={emAnalise} reservado={reservado} />;
  }

  return (
    <ModeloLista titulo={rotuloAba} trilha={abaAtiva === 'clientes' ? [] : ['Clientes']}>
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
