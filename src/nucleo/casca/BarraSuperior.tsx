import { useEffect, useMemo, useRef, useState } from 'react';
import { Botao, Campo, ID_TOPO_SELETORES, ID_TOPO_TITULO, ListaFlutuante, OpcaoFlutuante } from '../../design-system';
import { useBuscaClientes } from '../../modulos/gerais/clientes/servicos/useClientes';
import { usePermissao } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';

export interface PropriedadesBarraSuperior {
  aoAbrirMenuMobile: () => void;
}

/** o alto da página: o título com o que ele recorta (ciclo, mês) e a busca de cliente. Sem cor própria: a do escritório é da lateral */
export function BarraSuperior({ aoAbrirMenuMobile }: PropriedadesBarraSuperior) {
  const { config } = useConfiguracao();
  const { irPara, caminhoAtual } = useNavegacao();
  // na lista de clientes a busca da própria lista já faz isso: não repetir
  const podeVerClientes = usePermissao('clientes:cliente:ver') && caminhoAtual !== '/clientes';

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

  return (
    <header className="sticky top-0 z-30 bg-fundo px-4 lg:px-8">
      <div className="flex flex-wrap items-center gap-x-3 md:h-topo md:flex-nowrap md:gap-x-4">
        <Botao
          variante="fantasma"
          tamanho="sm"
          apenasIcone
          icone="menu"
          aria-label="Abrir menu"
          onClick={aoAbrirMenuMobile}
          className="-ml-2 md:hidden"
        />

        {/* a página põe aqui a trilha e o título (CabecalhoPagina) */}
        <div id={ID_TOPO_TITULO} className="flex h-topo min-w-0 items-center" />

        {/* e aqui os seletores da página (mês, ciclo), junto do título que eles recortam */}
        <div id={ID_TOPO_SELETORES} className="flex max-w-full shrink-0 items-center gap-2 empty:hidden max-md:ml-auto" />

        {podeVerClientes && (
          <div className="flex min-w-0 max-md:basis-full max-md:pb-3 md:flex-1 md:justify-end">
            <div ref={containerBuscaRef} className="relative w-full max-w-md">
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
                placeholder="Buscar cliente por nome ou CPF"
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
          </div>
        )}
      </div>
    </header>
  );
}
