import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Botao,
  BotaoPilula,
  CabecalhoPagina,
  CampoLeitura,
  Dinheiro,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  ListaCamposLeitura,
  Modal,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { iniciais } from '../../../../design-system/utilitarios/iniciais';
import { useEscopoPermissao, usePermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ultimosMeses } from '../../closer/servicos/codigosCloser';
import { ContaPessoa } from '../componentes/ContaPessoa';
import { contaDaPessoa, listarPessoas } from '../servicos/pessoasDoMes';
import { autorizarFechamento, obterFechamento, obterGanhos, type Fechamento, type Ganhos, type SituacaoFechamento } from '../servicos/servicoComissoesApi';

const SITUACAO: Record<SituacaoFechamento, string> = {
  aberto: 'Em apuração',
  anterior_aberto: 'Mês anterior pendente',
  pode_fechar: 'Aguardando autorização',
  fechado: 'Autorizado',
};
const MESES = ultimosMeses();
const mensagem = (e: unknown) => (e instanceof Error ? e.message : 'Erro ao carregar');

/** as comissões do mês: quem recebe, à esquerda; a conta da pessoa escolhida, ao lado. Quem só vê a própria encontra só ela */
export default function TelaComissoes() {
  const { notificar } = useAviso();
  const { irPara } = useNavegacao();
  const usuario = useUsuarioAtual();
  const autoriza = usePermissao('comissoes:fechamento:autorizar');
  const veGanhos = usePermissao('comissoes:ganho:ver');
  const veTodos = useEscopoPermissao('comissoes:ganho:ver') === 'todas' && veGanhos;
  const editaRegras = usePermissao('comissoes:regra:editar');
  const veVendas = useModuloAlcancado('closer', 'closer:venda:ver');
  const vePagar = useModuloAlcancado('financeiro', 'financeiro:lancamento:ver');

  // quem autoriza começa pelo mês que já fechou
  const [mes, definirMes] = useState(MESES[autoriza ? 1 : 0].valor);
  const [escolhida, definirEscolhida] = useState('');
  const [fechamento, definirFechamento] = useState<Fechamento | null>(null);
  const [ganhos, definirGanhos] = useState<Ganhos | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [erroConta, definirErroConta] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const [confirmando, definirConfirmando] = useState(false);
  const [enviando, definirEnviando] = useState(false);
  const chegou = useRef(false);

  const semAcesso = !autoriza && !veGanhos;
  useEffect(() => {
    if (semAcesso) irPara('/', { substituir: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semAcesso]);

  useEffect(() => {
    if (!autoriza) return;
    let vivo = true;
    definirErro(null);
    obterFechamento(mes).then(
      (f) => {
        if (!vivo) return;
        const primeira = !chegou.current;
        chegou.current = true;
        // sem nada a autorizar no mês que fechou, abre no atual
        if (primeira && (f.situacao === 'fechado' || !f.itens.length)) definirMes(MESES[0].valor);
        else definirFechamento(f);
      },
      (e) => vivo && definirErro(mensagem(e)),
    );
    return () => {
      vivo = false;
    };
  }, [autoriza, mes, recarga]);

  const podeDetalhar = !escolhida || escolhida === usuario?.pessoaId || veTodos || Boolean(ganhos?.pessoas.some((p) => p.id === escolhida));
  useEffect(() => {
    if (!veGanhos || !podeDetalhar) return;
    let vivo = true;
    definirErroConta(null);
    obterGanhos(mes, escolhida).then(
      (g) => vivo && definirGanhos(g),
      (e) => vivo && definirErroConta(mensagem(e)),
    );
    return () => {
      vivo = false;
    };
  }, [veGanhos, podeDetalhar, mes, escolhida, recarga]);

  const doMes = fechamento?.mes === mes ? fechamento : null;
  const pessoas = useMemo(() => listarPessoas(doMes, ganhos, usuario?.pessoaId ?? ''), [doMes, ganhos, usuario?.pessoaId]);
  const comLista = autoriza || pessoas.length > 1;
  const pronto = (!autoriza || doMes) && (!veGanhos || ganhos || erroConta);

  // a escolhida é sempre alguém da lista
  useEffect(() => {
    if (pronto && comLista && pessoas.length && !pessoas.some((p) => p.id === escolhida)) definirEscolhida(pessoas[0].id);
  }, [pronto, comLista, pessoas, escolhida]);

  async function autorizar() {
    definirEnviando(true);
    try {
      definirFechamento(await autorizarFechamento(mes));
      definirConfirmando(false);
      definirRecarga((n) => n + 1);
      notificar({ tom: 'sucesso', titulo: 'Pagamento autorizado' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível autorizar' });
    } finally {
      definirEnviando(false);
    }
  }

  if (semAcesso) return null;

  const tentar = () => definirRecarga((n) => n + 1);
  const conta = contaDaPessoa(escolhida || (ganhos?.pessoa.id ?? ''), mes, ganhos, doMes);
  const itens = doMes?.itens ?? [];
  const descontos = itens.reduce((t, i) => t + i.descontos + i.saldoAnterior, 0);
  const anterior = MESES[MESES.findIndex((m) => m.valor === mes) + 1];

  return (
    <>
      <CabecalhoPagina
        titulo="Comissões"
        trilha={['Início', 'Financeiro', 'Comissões']}
        seletores={<Selecao aria-label="Mês" className="w-36" valor={mes} aoMudar={definirMes} opcoes={MESES} />}
      />

      {erro && !doMes ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={tentar} />
      ) : !pronto ? (
        <EstadoCarregando />
      ) : (
        <section className="nova-comissoes" data-sozinha={!comLista || undefined} aria-label={`Comissões de ${MESES.find((m) => m.valor === mes)?.rotulo ?? mes}`}>
          {comLista && (
            <div className="quem-recebe">
              {doMes && (
                <header>
                  <p>{SITUACAO[doMes.situacao]}</p>
                  <Dinheiro valor={doMes.total} tamanho="lg" />
                  <small>
                    {doMes.autorizacao
                      ? `${doMes.autorizacao.por} · ${formatarDataBr(doMes.autorizacao.em)}`
                      : `${formatarDataBr(doMes.periodo.inicio)} a ${formatarDataBr(doMes.periodo.fim)}`}
                    {' · '}
                    {itens.length === 1 ? '1 pessoa' : `${itens.length} pessoas`}
                  </small>
                  {descontos !== 0 && <small>Descontos {formatarMoedaBrl(descontos)}</small>}
                </header>
              )}
              <ul>
                {pessoas.map((p) => (
                  <li key={p.id}>
                    <button type="button" aria-pressed={p.id === escolhida} onClick={() => definirEscolhida(p.id)}>
                      <i aria-hidden="true">{iniciais(p.nome)}</i>
                      <span>
                        <strong>{p.nome}</strong>
                        {p.cargo && <small>{p.cargo}</small>}
                      </span>
                      {p.valor !== null && <b>{formatarMoedaBrl(p.valor)}</b>}
                    </button>
                  </li>
                ))}
              </ul>
              {doMes?.situacao === 'pode_fechar' && itens.length > 0 && (
                <BotaoPilula tom="papel" icone="check" onClick={() => definirConfirmando(true)}>
                  Autorizar pagamento
                </BotaoPilula>
              )}
              {doMes?.situacao === 'anterior_aberto' && anterior && (
                <BotaoPilula tom="vidro" icone="chevron-left" onClick={() => definirMes(anterior.valor)}>
                  Abrir {anterior.rotulo}
                </BotaoPilula>
              )}
              {doMes?.situacao === 'fechado' && vePagar && (
                <BotaoPilula tom="vidro" icone="arrow-up-right" onClick={() => irPara('/financeiro?aba=pagar')}>
                  Abrir em Pagar
                </BotaoPilula>
              )}
            </div>
          )}
          {comLista && !pessoas.length ? (
            <div className="conta vazia">
              <p>Nenhuma comissão no mês</p>
              {editaRegras && (
                <BotaoPilula tom="papel" icone="settings" onClick={() => irPara('/financeiro/comissoes/configuracao?secao=regras')}>
                  Regras de comissão
                </BotaoPilula>
              )}
            </div>
          ) : erroConta && !conta ? (
            <EstadoErro mensagem={erroConta} aoTentarNovamente={tentar} />
          ) : (
            <ContaPessoa conta={conta} aoAbrirVenda={veVendas ? (id) => irPara(`/closer/vendas/${id}`) : undefined} />
          )}
        </section>
      )}

      <Modal
        aberto={confirmando}
        aoFechar={() => !enviando && definirConfirmando(false)}
        titulo="Autorizar pagamento"
        tamanho="sm"
        rodape={
          <Botao carregando={enviando} onClick={() => void autorizar()}>
            Autorizar
          </Botao>
        }
      >
        {doMes && (
          <ListaCamposLeitura colunas={2}>
            <CampoLeitura rotulo="Mês" valor={MESES.find((m) => m.valor === mes)?.rotulo ?? mes} />
            <CampoLeitura rotulo="Sai em" valor={formatarDataBr(doMes.pagamentoEm)} />
            <CampoLeitura rotulo="Total" valor={formatarMoedaBrl(doMes.total)} destaque />
            <CampoLeitura rotulo="Pessoas" valor={String(itens.length)} />
          </ListaCamposLeitura>
        )}
      </Modal>
    </>
  );
}
