import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useConfiguracaoClientes } from '../servicos/useClientes';

export function AbaConfiguracoesClientes() {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const { configClientes, carregando, salvando, salvar } =
    useConfiguracaoClientes();

  const [novoItemChecklist, definirNovoItemChecklist] = useState('');
  const [regiaoSelecionada, definirRegiaoSelecionada] = useState(
    config.unidades[0]?.id ?? '',
  );
  const [novaLocalidade, definirNovaLocalidade] = useState('');
  const [novaOrigem, definirNovaOrigem] = useState('');

  useEffect(() => {
    if (
      config.unidades.length > 0 &&
      !config.unidades.some((u) => u.id === regiaoSelecionada)
    ) {
      definirRegiaoSelecionada(config.unidades[0].id);
    }
  }, [config.unidades, regiaoSelecionada]);

  if (carregando || !configClientes) {
    return <EstadoCarregando variante="linhas" quantidade={4} />;
  }

  async function adicionarChecklist() {
    const rotulo = novoItemChecklist.trim();
    if (!rotulo || !configClientes) return;
    await salvar({
      ...configClientes,
      checklistApp: [
        ...configClientes.checklistApp,
        { id: `chk-${Date.now()}`, rotulo },
      ],
    });
    definirNovoItemChecklist('');
    notificar({ tom: 'sucesso', titulo: 'Item adicionado ao checklist' });
  }

  async function removerChecklist(id: string) {
    if (!configClientes) return;
    await salvar({
      ...configClientes,
      checklistApp: configClientes.checklistApp.filter((i) => i.id !== id),
    });
    notificar({ tom: 'info', titulo: 'Item removido' });
  }

  async function adicionarLocalidade() {
    const loc = novaLocalidade.trim();
    if (!loc || !regiaoSelecionada || !configClientes) return;
    const atuais = configClientes.localidadesPorRegiao[regiaoSelecionada] ?? [];
    if (atuais.includes(loc)) return;
    await salvar({
      ...configClientes,
      localidadesPorRegiao: {
        ...configClientes.localidadesPorRegiao,
        [regiaoSelecionada]: [...atuais, loc],
      },
    });
    definirNovaLocalidade('');
    notificar({ tom: 'sucesso', titulo: 'Localidade adicionada' });
  }

  async function removerLocalidade(loc: string) {
    if (!regiaoSelecionada || !configClientes) return;
    const atuais = configClientes.localidadesPorRegiao[regiaoSelecionada] ?? [];
    await salvar({
      ...configClientes,
      localidadesPorRegiao: {
        ...configClientes.localidadesPorRegiao,
        [regiaoSelecionada]: atuais.filter((item) => item !== loc),
      },
    });
    notificar({ tom: 'info', titulo: 'Localidade removida' });
  }

  async function adicionarOrigem() {
    const orig = novaOrigem.trim();
    if (!orig || !configClientes || configClientes.origens.includes(orig))
      return;
    await salvar({
      ...configClientes,
      origens: [...configClientes.origens, orig],
    });
    definirNovaOrigem('');
    notificar({ tom: 'sucesso', titulo: 'Origem adicionada' });
  }

  async function removerOrigem(orig: string) {
    if (!configClientes) return;
    await salvar({
      ...configClientes,
      origens: configClientes.origens.filter((o) => o !== orig),
    });
    notificar({ tom: 'info', titulo: 'Origem removida' });
  }

  const localidadesAtuais =
    configClientes.localidadesPorRegiao[regiaoSelecionada] ?? [];

  return (
    <div className="space-y-6">
      {/* Checklist da validação do APP */}
      <Cartao>
        <CabecalhoCartao titulo="Checklist da validação do APP" />
        <CorpoCartao className="space-y-4">
          <ul className="divide-y divide-borda rounded-padrao border border-borda">
            {configClientes.checklistApp.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
              >
                <span className="text-texto">{item.rotulo}</span>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  apenasIcone
                  icone="trash"
                  aria-label={`Remover ${item.rotulo}`}
                  disabled={salvando}
                  onClick={() => void removerChecklist(item.id)}
                />
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Campo
                rotulo="Novo item"
                valor={novoItemChecklist}
                aoMudar={definirNovoItemChecklist}
                placeholder="Nome do item de conferência"
              />
            </div>
            <Botao
              variante="primaria"
              icone="plus"
              carregando={salvando}
              disabled={!novoItemChecklist.trim()}
              onClick={() => void adicionarChecklist()}
            >
              Adicionar
            </Botao>
          </div>
        </CorpoCartao>
      </Cartao>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Localidades por região */}
        <Cartao>
          <CabecalhoCartao
            titulo={`Localidades por ${config.escritorio.rotulos.unidade ?? 'região'}`}
          />
          <CorpoCartao className="space-y-4">
            <Selecao
              rotulo={config.escritorio.rotulos.unidade ?? 'Região'}
              valor={regiaoSelecionada}
              aoMudar={definirRegiaoSelecionada}
              opcoes={config.unidades.map((u) => ({
                valor: u.id,
                rotulo: u.nome,
              }))}
            />

            <div className="flex flex-wrap gap-2">
              {localidadesAtuais.length === 0 ? (
                <p className="text-sm text-texto-suave">
                  Nenhuma localidade cadastrada
                </p>
              ) : (
                localidadesAtuais.map((loc) => (
                  <span
                    key={loc}
                    className="inline-flex items-center gap-1.5 rounded-full border border-borda bg-superficie-elevada px-3 py-1 text-xs font-medium text-texto"
                  >
                    <span>{loc}</span>
                    <button
                      type="button"
                      onClick={() => void removerLocalidade(loc)}
                      aria-label={`Remover ${loc}`}
                      className="text-texto-suave hover:text-perigo cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Campo
                  rotulo="Nova localidade"
                  valor={novaLocalidade}
                  aoMudar={definirNovaLocalidade}
                  placeholder="Município ou comunidade"
                />
              </div>
              <Botao
                variante="secundaria"
                icone="plus"
                carregando={salvando}
                disabled={!novaLocalidade.trim()}
                onClick={() => void adicionarLocalidade()}
              >
                Adicionar
              </Botao>
            </div>
          </CorpoCartao>
        </Cartao>

        {/* Origens de cliente */}
        <Cartao>
          <CabecalhoCartao titulo="Origens de cliente" />
          <CorpoCartao className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {configClientes.origens.map((orig) => (
                <span
                  key={orig}
                  className="inline-flex items-center gap-1.5 rounded-full border border-borda bg-superficie-elevada px-3 py-1 text-xs font-medium text-texto"
                >
                  <span>{orig}</span>
                  <button
                    type="button"
                    onClick={() => void removerOrigem(orig)}
                    aria-label={`Remover ${orig}`}
                    className="text-texto-suave hover:text-perigo cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Campo
                  rotulo="Nova origem"
                  valor={novaOrigem}
                  aoMudar={definirNovaOrigem}
                  placeholder="Canal ou origem"
                />
              </div>
              <Botao
                variante="secundaria"
                icone="plus"
                carregando={salvando}
                disabled={!novaOrigem.trim()}
                onClick={() => void adicionarOrigem()}
              >
                Adicionar
              </Botao>
            </div>
          </CorpoCartao>
        </Cartao>
      </div>
    </div>
  );
}
