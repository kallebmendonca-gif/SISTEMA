import { useEffect, useMemo, useRef, useState } from 'react';
import { Campo, ListaFlutuante, OpcaoFlutuante } from '../../design-system';
import { useBuscaClientes } from '../../modulos/gerais/clientes/servicos/useClientes';
import { usePermissao } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';

/** acha um cliente de qualquer tela e abre a ficha */
export function BuscaCliente({ rotulo = 'Buscar cliente por nome ou CPF' }: { rotulo?: string }) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const podeVerClientes = usePermissao('clientes:cliente:ver');

  const [termoBusca, definirTermoBusca] = useState('');
  const [mostrarResultados, definirMostrarResultados] = useState(false);
  const containerBuscaRef = useRef<HTMLDivElement>(null);

  const { resultados, buscando } = useBuscaClientes(termoBusca, podeVerClientes);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  useEffect(() => {
    function aoClicarFora(evento: MouseEvent) {
      if (
        containerBuscaRef.current &&
        !containerBuscaRef.current.contains(evento.target as Node)
      ) {
        definirMostrarResultados(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, []);

  if (!podeVerClientes) return null;
  return (
    <div ref={containerBuscaRef} className="relative w-full">
      <Campo
        tipo="busca"
        valor={termoBusca}
        aoMudar={(v) => {
          definirTermoBusca(v);
          if (v.trim().length >= 2) definirMostrarResultados(true);
        }}
        onFocus={() => {
          if (resultados.length > 0) definirMostrarResultados(true);
        }}
        placeholder={rotulo}
        aria-label="Buscar cliente por nome ou CPF"
      />

      {mostrarResultados && termoBusca.trim().length >= 2 && (
        <ListaFlutuante
          rotulo="Resultados da busca"
          mensagem={buscando ? 'Buscando...' : resultados.length === 0 ? 'Nenhum cliente encontrado' : undefined}
        >
          {resultados.map((cli) => (
            <OpcaoFlutuante
              key={cli.id}
              detalhe={`${cli.cpf} · ${mapaUnidades[cli.regiaoId] ?? cli.regiaoId}`}
              aoEscolher={() => {
                definirMostrarResultados(false);
                definirTermoBusca('');
                irPara(`/clientes/${cli.id}`);
              }}
            >
              {cli.nome}
            </OpcaoFlutuante>
          ))}
        </ListaFlutuante>
      )}
    </div>
  );
}
