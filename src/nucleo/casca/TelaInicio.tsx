import { useEffect } from 'react';
import { Botao, CabecalhoPagina, Chaves, Icone, MapaVivo, Mensagem } from '../../design-system';
import { useUsuarioAtual } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useEstadoGuardado } from '../navegacao/estadoGuardado';
import { useMapaInicio } from './useMapaInicio';

type Visao = 'organico' | 'digital';

const SEM_INTERIOR = { malhas: [], localidades: [] };

function saudacao(hora: number) {
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** o Início é o mapa: onde estão as bases e os clientes do digital, sem números nem listas */
export function TelaInicio() {
  const usuario = useUsuarioAtual();
  const { config, tema } = useConfiguracao();
  const [visaoGuardada, definirVisao] = useEstadoGuardado<Visao>('inicio.visao', 'organico');
  const [escolhida, definirEscolhida] = useEstadoGuardado<string | null>('inicio.regiao', null);
  const { terra, organico, digital, temDigital, interior, falhou, tentarDeNovo } = useMapaInicio(config.unidades, tema.mapa, escolhida, visaoGuardada === 'digital');
  // enquanto o mapa do Digital não chega, fica o que já está na tela
  const visao: Visao = digital && visaoGuardada === 'digital' ? 'digital' : 'organico';
  const ativa = visao === 'organico' ? (organico.find((o) => o.id === escolhida) ?? null) : null;
  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';

  const perto = !!ativa;
  useEffect(() => {
    if (!perto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) definirEscolhida(null);
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [perto, definirEscolhida]);

  return (
    <div className="space-y-3.5">
      <CabecalhoPagina titulo={primeiroNome ? `${saudacao(new Date().getHours())}, ${primeiroNome}` : 'Início'} />
      {tema.mapa && (
        <section className="nova-palco" aria-label={config.escritorio.rotulos.unidades} data-perto={perto || undefined}>
          {organico.length > 0 && (
            <MapaVivo
              key={visao}
              {...(visao === 'digital' && digital
                ? digital
                : { terra, areas: organico, ativa: ativa?.id ?? null, aoEscolher: definirEscolhida, interior: interior?.regiaoId === escolhida && interior ? interior : SEM_INTERIOR })}
              margens={[190, 90, 60, 150]}
              rotulo={config.escritorio.rotulos.unidades}
            />
          )}
          {temDigital && (
            <Chaves
              rotulo="Clientes no mapa"
              valor={visaoGuardada}
              aoMudar={(v) => {
                definirVisao(v);
                definirEscolhida(null);
              }}
              opcoes={[
                { id: 'organico', rotulo: 'Orgânico' },
                { id: 'digital', rotulo: 'Digital' },
              ]}
            />
          )}
          {falhou && (
            <Mensagem
              tom="alerta"
              role="status"
              acao={
                <Botao variante="secundaria" tamanho="sm" onClick={tentarDeNovo}>
                  Tentar novamente
                </Botao>
              }
            >
              O mapa não carregou
            </Mensagem>
          )}
          {ativa && (
            <div className="nova-perto">
              <button type="button" className="nova-seta" aria-label="Voltar ao mapa inteiro" title="Voltar ao mapa inteiro" onClick={() => definirEscolhida(null)}>
                <Icone nome="arrow-left" tamanho={16} />
              </button>
              <h2>{config.unidades.find((u) => u.id === ativa.id)?.nome ?? ativa.nome}</h2>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
