import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  LinhaDoTempo,
  Selo,
} from '../../../../design-system';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { formatarDataHoraBr, formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { rotuloOrigemLead } from '../servicos/codigosCloser';
import { SITUACOES_VENDA, servicoVendasApi, type DetalheVenda } from '../servicos/servicoVendasApi';

const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;
const diaHora = (iso: string) =>
  iso.length >= 16 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}` : iso;

const ROTULO_ACAO: Record<string, string> = {
  registrar_venda: 'Venda registrada',
  aprovar: 'Qualificada na validação',
  rejeitar: 'Desqualificada na validação',
  editar_venda: 'Venda corrigida',
};

/** Uma venda: o que o closer lançou e o caminho dela depois da validação. */
export default function TelaVendaCloser() {
  const { id } = useParametrosRota<{ id: string }>();
  const { irPara, voltar } = useNavegacao();
  const [venda, definirVenda] = useState<DetalheVenda | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  async function carregar() {
    definirErro(null);
    try {
      definirVenda(await servicoVendasApi.obter(id ?? ''));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!venda) return <EstadoCarregando variante="ficha" />;

  const sit = SITUACOES_VENDA[venda.situacao];
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={venda.clienteNome}
        trilha={['Início', 'Canal Closer', venda.clienteNome]}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
              Voltar
            </Botao>
            {venda.clienteId && (
              <Botao variante="secundaria" icone="user" onClick={() => irPara(`/clientes/${venda.clienteId}`)}>
                Ficha
              </Botao>
            )}
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-texto-suave">
        <span className="tabular-nums">{formatarCpf(venda.clienteCpf)}</span>
        <Selo tom={sit.tom}>{sit.rotulo}</Selo>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Cartao>
            <CabecalhoCartao titulo="Venda" />
            <CorpoCartao>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <Dado rotulo="Produto" valor={venda.produtoNome} />
                {venda.valor !== null && <Dado rotulo="Valor" valor={formatarMoedaSimples(venda.valor)} />}
                <Dado rotulo="Closer" valor={venda.closerNome} />
                <Dado rotulo="Assinatura" valor={diaHora(venda.assinadoEm)} />
                <div>
                  <dt className="text-xs text-texto-suave">Origem do lead</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 text-texto">
                    {rotuloOrigemLead(venda.origemLead)}
                    {venda.viaIa && (
                      <span className="inline-flex items-center gap-0.5 text-xs text-primaria">
                        <Icone nome="sparkles" tamanho={12} /> IA
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
              {venda.observacoes && (
                <p className="mt-4 whitespace-pre-line border-t border-borda pt-3 text-sm text-texto">{venda.observacoes}</p>
              )}
            </CorpoCartao>
          </Cartao>

          <Cartao>
            <CabecalhoCartao titulo="Andamento" />
            <CorpoCartao>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-texto-suave">Validação</dt>
                  <dd className="mt-0.5">
                    <Selo tom={sit.tom}>{sit.rotulo}</Selo>
                  </dd>
                </div>
                {venda.validadoEm && <Dado rotulo="Em" valor={formatarDataHoraBr(venda.validadoEm)} />}
                {venda.validadoPor && <Dado rotulo="Por" valor={venda.validadoPor} />}
                {venda.servicoSetor && <Dado rotulo="Setor" valor={venda.servicoSetor} />}
                {venda.servicoSituacao && <Dado rotulo="Situação do serviço" valor={venda.servicoSituacao} />}
              </dl>
              {venda.situacao === 'desqualificada' && venda.motivo && (
                <p className="mt-4 border-t border-borda pt-3 text-sm text-perigo">{venda.motivo}</p>
              )}
            </CorpoCartao>
          </Cartao>
        </div>

        <Cartao>
          <CabecalhoCartao titulo="Histórico" />
          <CorpoCartao>
            {venda.historico.length === 0 ? (
              <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
            ) : (
              <LinhaDoTempo
                eventos={venda.historico.map((h) => ({
                  id: h.id,
                  titulo: ROTULO_ACAO[h.acao] ?? h.acao,
                  autor: h.autor ?? undefined,
                  data: formatarDataHoraBr(h.em),
                }))}
              />
            )}
          </CorpoCartao>
        </Cartao>
      </div>
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd className="mt-0.5 text-texto">{valor || '—'}</dd>
    </div>
  );
}
