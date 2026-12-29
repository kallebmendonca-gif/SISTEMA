import { useEffect, useRef, useState } from 'react';
import {
  Botao,
  BotaoPilula,
  Campo,
  CaminhoPassos,
  Chaves,
  Dinheiro,
  EstadoCarregando,
  EstadoErro,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  Modal,
  Painel,
  useAviso,
} from '../../../../design-system';
import type { PropriedadesFiltros } from '../../../../design-system';
import { iniciais } from '../../../../design-system/utilitarios/iniciais';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  agirNaRestricao,
  agruparRestricoes,
  desistirDaRestricao,
  listarRestricoes,
  passosDaRestricao,
  ROTULO_GRUPO,
  ROTULO_ORGAO,
  ROTULO_RESTRICAO,
  type FiltroRestricoes,
  type GrupoRestricoes,
  type Restricao,
} from '../servicos/restricoes';

const hojeIso = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const FIM = { paga: 'Parcela paga', acordo: 'Parcela em acordo', sem_parcela: 'Parcela excluída' } as const;

/** Negativação e protesto: o que espera alguém primeiro; o escolhido se abre na lista, com cada passo e quem o deu. */
export function Restricoes({ filtro, barra, aoMudar }: { filtro: FiltroRestricoes; barra: PropriedadesFiltros; aoMudar: () => void }) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const { modulo, regiaoId, busca } = filtro;
  const [lista, definirLista] = useState<Restricao[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const [grupo, definirGrupo] = useState<GrupoRestricoes | null>(null);
  const [aberta, definirAberta] = useState<string | null>(null);
  const [dialogo, definirDialogo] = useState<{ r: Restricao; acao: 'registrar' | 'retirar' } | null>(null);
  const [dados, definirDados] = useState({ data: hojeIso(), orgao: '', protocolo: '' });
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [ocupado, definirOcupado] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    const meu = ++pedido.current;
    definirErro(null);
    listarRestricoes({ modulo, regiaoId, busca }).then(
      (r) => meu === pedido.current && definirLista(r),
      (e) => meu === pedido.current && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'),
    );
  }, [modulo, regiaoId, busca, recarga]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => definirRecarga((n) => n + 1)} />;
  if (!lista) return <EstadoCarregando />;

  const grupos = agruparRestricoes(lista);
  const escolhido: GrupoRestricoes = grupo ?? (grupos.resolver.length ? 'resolver' : 'ativas');
  const vistas = grupos[escolhido];
  const atual = vistas.find((r) => r.id === aberta) ?? (aberta === '' ? null : (vistas[0] ?? null));

  async function executar(acao: () => Promise<unknown>, aviso: string) {
    definirOcupado(true);
    definirErros({});
    try {
      await acao();
      notificar({ tom: 'sucesso', titulo: aviso });
      definirDialogo(null);
      definirRecarga((n) => n + 1);
      aoMudar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirOcupado(false);
    }
  }
  const abrirDialogo = (r: Restricao, acao: 'registrar' | 'retirar') => {
    definirDados({ data: hojeIso(), orgao: '', protocolo: '' });
    definirErros({});
    definirDialogo({ r, acao });
  };

  return (
    <div className="space-y-4">
      <Filtros {...barra} />
      <Painel
        className="nova-restricoes"
        titulo={<Dinheiro valor={vistas.reduce((n, r) => n + r.valor, 0)} tamanho="lg" />}
        acoes={
          <Chaves
            rotulo="Situação"
            opcoes={(Object.keys(ROTULO_GRUPO) as GrupoRestricoes[]).map((id) => ({ id, rotulo: `${ROTULO_GRUPO[id]} ${grupos[id].length}` }))}
            valor={escolhido}
            aoMudar={(g) => {
              definirGrupo(g);
              definirAberta(null);
            }}
          />
        }
      >
        {vistas.length === 0 ? (
          <p className="nova-vazio">Nenhum registro</p>
        ) : (
          <ul>
            {vistas.map((r) => {
              const passos = passosDaRestricao(r);
              const estaAberta = r === atual;
              const prazo = r.retirarAte && `Retirar até ${formatarDataBr(r.retirarAte)}`;
              return (
                <li key={r.id} data-aberta={estaAberta || undefined}>
                  <button type="button" aria-expanded={estaAberta} onClick={() => definirAberta(estaAberta ? '' : r.id)}>
                    <span className="nova-bola" aria-hidden="true">
                      {iniciais(r.clienteNome)}
                    </span>
                    <span className="quem">
                      <strong>{r.clienteNome}</strong>
                      <small>{`${ROTULO_RESTRICAO[r.tipo]} · ${r.descricao}`}</small>
                    </span>
                    {!estaAberta && <CaminhoPassos passos={passos} />}
                    <span className="quanto">
                      <strong>{formatarMoedaBrl(r.valor)}</strong>
                      <small data-alerta={r.etapa === 'a_retirar' || undefined}>{prazo ?? (r.fim ? FIM[r.fim] : `${r.diasAtraso} dias de atraso`)}</small>
                    </span>
                  </button>
                  {estaAberta && (
                    <div className="aberta">
                      <CaminhoPassos passos={passos.map((p) => ({ ...p, apoio: [p.data && formatarDataBr(p.data), p.quem].filter(Boolean).join(' · ') }))} comNomes />
                      <footer>
                        <p>
                          {[
                            r.vencimento && `Venceu em ${formatarDataBr(r.vencimento)}`,
                            [r.orgao, r.protocolo && `nº ${r.protocolo}`].filter(Boolean).join(' '),
                            r.motivo,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <BotaoPilula tom="vidro" onClick={() => irPara(`/cobranca/clientes/${r.clienteId}`)}>
                          Cobrança do cliente
                        </BotaoPilula>
                        {r.podeDesistir && !r.podeDecidir && (
                          <BotaoPilula tom="vidro" disabled={ocupado} onClick={() => void executar(() => desistirDaRestricao(r.id), 'Pedido cancelado')}>
                            Cancelar pedido
                          </BotaoPilula>
                        )}
                        {r.podeDecidir && (
                          <>
                            <BotaoPilula tom="vidro" disabled={ocupado} onClick={() => void executar(() => agirNaRestricao(r.id, 'recusar'), 'Pedido recusado')}>
                              Recusar
                            </BotaoPilula>
                            <BotaoPilula tom="papel" icone="check" disabled={ocupado} onClick={() => void executar(() => agirNaRestricao(r.id, 'aprovar'), 'Pedido aprovado')}>
                              Aprovar
                            </BotaoPilula>
                          </>
                        )}
                        {r.podeRegistrar && (
                          <BotaoPilula tom="papel" onClick={() => abrirDialogo(r, 'registrar')}>
                            {`Registrar ${ROTULO_RESTRICAO[r.tipo].toLowerCase()}`}
                          </BotaoPilula>
                        )}
                        {r.podeRetirar && (
                          <BotaoPilula tom={r.etapa === 'a_retirar' ? 'papel' : 'vidro'} onClick={() => abrirDialogo(r, 'retirar')}>
                            Registrar retirada
                          </BotaoPilula>
                        )}
                      </footer>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Painel>

      <Modal
        aberto={Boolean(dialogo)}
        aoFechar={() => definirDialogo(null)}
        titulo={dialogo?.acao === 'retirar' ? 'Registrar retirada' : dialogo ? `Registrar ${ROTULO_RESTRICAO[dialogo.r.tipo].toLowerCase()}` : ''}
        tamanho="sm"
        rodape={
          <Botao
            icone="check"
            carregando={ocupado}
            onClick={() =>
              dialogo &&
              void executar(
                () => agirNaRestricao(dialogo.r.id, dialogo.acao, dialogo.acao === 'retirar' ? { data: dados.data } : dados),
                dialogo.acao === 'retirar' ? 'Retirada registrada' : `${ROTULO_RESTRICAO[dialogo.r.tipo]} registrad${dialogo.r.tipo === 'protesto' ? 'o' : 'a'}`,
              )
            }
          >
            Registrar
          </Botao>
        }
      >
        {dialogo && (
          <div className="space-y-4">
            <div className="text-sm">
              <p className="font-medium text-texto">{dialogo.r.clienteNome}</p>
              <p className="text-texto-suave">{`${dialogo.r.descricao} · ${formatarMoedaBrl(dialogo.r.valor)}`}</p>
            </div>
            <Campo rotulo="Data" tipo="data" obrigatorio max={hojeIso()} valor={dados.data} aoMudar={(v) => definirDados((x) => ({ ...x, data: v }))} erro={erros.data} />
            {dialogo.acao === 'registrar' && (
              <>
                <Campo rotulo={ROTULO_ORGAO[dialogo.r.tipo]} obrigatorio maxCaracteres={120} valor={dados.orgao} aoMudar={(v) => definirDados((x) => ({ ...x, orgao: v }))} erro={erros.orgao} />
                <Campo rotulo="Protocolo" maxCaracteres={60} valor={dados.protocolo} aoMudar={(v) => definirDados((x) => ({ ...x, protocolo: v }))} erro={erros.protocolo} />
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
