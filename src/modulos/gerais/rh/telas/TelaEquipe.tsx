import { useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Campo,
  EstadoCarregando,
  EstadoErro,
  Icone,
  juntarClasses,
  mascararCpf,
  NumerosRecorte,
  Rede,
} from '../../../../design-system';
import { iniciais } from '../../../../design-system/utilitarios/iniciais';
import { SePode } from '../../../../nucleo/acessos';
import { nomeCurto } from '../../../../nucleo/casca/regioesInicio';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import type { PessoaEquipe, SituacaoAcessoEquipe } from '../../../../nucleo/tipos';
import { ModalNovaPessoa } from '../componentes/ModalNovaPessoa';
import { CENTRO, contarAcessos, montarRede, pessoasDoLugar, SEM_REGIAO } from '../servicos/redeEquipe';
import { ESTILO_SITUACAO_ACESSO } from '../servicos/regrasEquipe';
import { useEquipe } from '../servicos/useEquipe';

const TODAS = 'todas';
const SITUACOES = Object.keys(ESTILO_SITUACAO_ACESSO) as SituacaoAcessoEquipe[];
const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** a equipe em rede: o escritório no centro, as regiões em volta e, ao lado, as pessoas do lugar escolhido */
export default function TelaEquipe() {
  const { irPara } = useNavegacao();
  const { config } = useConfiguracao();
  const { pessoas, carregando, erro, recarregar } = useEquipe({});
  const [situacao, definirSituacao] = useEstadoGuardado<string>('equipe.situacao', TODAS);
  const [lugar, definirLugar] = useEstadoGuardado('equipe.lugar', '');
  const [busca, definirBusca] = useEstadoGuardado('equipe.busca', '');
  const [incluindo, definirIncluindo] = useState(false);
  const guardarRolagem = useRolagemGuardada('equipe', !carregando);

  const contagem = useMemo(() => contarAcessos(pessoas), [pessoas]);
  // a situação que deixou de existir não esvazia a tela
  const ativa = situacao !== TODAS && contagem.has(situacao as SituacaoAcessoEquipe) ? situacao : TODAS;
  const naSituacao = useMemo(() => (ativa === TODAS ? pessoas : pessoas.filter((p) => p.situacaoAcesso === ativa)), [pessoas, ativa]);
  const rede = useMemo(() => montarRede(naSituacao, config.unidades), [naSituacao, config.unidades]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void recarregar()} />;

  const ponto = (p: PessoaEquipe) => ({ id: p.id, nome: p.nome, vazado: p.situacaoAcesso !== 'ativo' });
  const lugares = [
    ...rede.regioes.map((g) => ({ id: g.id, nome: nomeCurto(g.nome), pontos: g.pessoas.map(ponto) })),
    ...(rede.semRegiao.length ? [{ id: SEM_REGIAO, nome: 'Sem região', pontos: rede.semRegiao.map(ponto), solto: true }] : []),
  ];

  const termo = normalizar(busca.trim());
  const digitos = busca.replace(/\D/g, '');
  const achou = (p: PessoaEquipe) =>
    !termo || normalizar(`${p.nome} ${p.email ?? ''} ${p.cargo ?? ''}`).includes(termo) || (digitos.length >= 3 && (p.cpf ?? '').replace(/\D/g, '').includes(digitos));
  // a busca olha a equipe toda, não só o lugar aberto
  const doLugar = termo ? null : pessoasDoLugar(rede, lugar);
  const blocos = doLugar
    ? [
        { titulo: '', lista: doLugar.daqui },
        { titulo: 'Atendem também outras regiões', lista: doLugar.tambem },
      ].filter((b) => b.lista.length > 0)
    : [{ titulo: '', lista: naSituacao.filter(achou) }];
  const quantos = blocos.reduce((s, b) => s + b.lista.length, 0);
  const tituloLista =
    termo || !doLugar
      ? 'Equipe'
      : lugar === CENTRO
        ? 'Várias regiões'
        : lugar === SEM_REGIAO
          ? 'Sem região'
          : (rede.regioes.find((g) => g.id === lugar)?.nome ?? '');

  const abrir = (p: PessoaEquipe) => {
    guardarRolagem();
    irPara(`/administrativo/equipe/${p.id}`);
  };

  return (
    <>
      <CabecalhoPagina titulo="Equipe" trilha={['Início', 'Administrativo', 'Equipe']} />
      {carregando && pessoas.length === 0 ? (
        <EstadoCarregando variante="cartoes" quantidade={4} />
      ) : (
        <>
          <NumerosRecorte
            rotulo="Situação do acesso"
            ativo={ativa}
            aoEscolher={definirSituacao}
            itens={[
              { id: TODAS, rotulo: 'Pessoas', valor: pessoas.length },
              ...SITUACOES.filter((s) => contagem.has(s)).map((s) => ({
                id: s,
                rotulo: s === 'ativo' ? 'Com acesso' : ESTILO_SITUACAO_ACESSO[s].rotulo,
                valor: contagem.get(s)!,
              })),
            ]}
          />
          <div className="nova-equipe">
            <Rede
              rotulo="Equipe por região"
              centro={{ id: CENTRO, valor: naSituacao.length, nome: naSituacao.length === 1 ? 'pessoa' : 'pessoas', pontos: rede.centro.map(ponto) }}
              nos={lugares}
              ativo={termo ? '' : lugar}
              aoEscolher={(id) => {
                definirBusca('');
                definirLugar(id);
              }}
            />
            {/* no celular, os mesmos lugares em linha */}
            <div className="lugares" role="group" aria-label="Equipe por região">
              {[{ id: '', nome: 'Todas', total: naSituacao.length }, ...(rede.centro.length ? [{ id: CENTRO, nome: 'Várias regiões', total: rede.centro.length }] : []), ...lugares.map((l) => ({ ...l, total: l.pontos.length }))].map((l) => (
                <button key={l.id} type="button" aria-pressed={!termo && l.id === (doLugar ? lugar : '')} onClick={() => { definirBusca(''); definirLugar(l.id); }}>
                  {l.nome} <b>{l.total}</b>
                </button>
              ))}
            </div>
            <section className="nova-painel pessoas" aria-label={tituloLista}>
              <header>
                <h2>
                  {tituloLista}
                  <small> ({quantos})</small>
                </h2>
                <SePode permissao="rh:equipe:editar">
                  <Botao icone="plus" onClick={() => definirIncluindo(true)}>
                    Pessoa
                  </Botao>
                </SePode>
              </header>
              <Campo tipo="busca" aria-label="Buscar na equipe" placeholder="Nome, cargo, e-mail ou CPF" valor={busca} aoMudar={definirBusca} />
              <div className="lista">
                {quantos === 0 && <p className="nova-vazio">Ninguém aqui</p>}
                {blocos.map((b) => (
                  <section key={b.titulo}>
                    {b.titulo && <h3>{b.titulo}</h3>}
                    <ul>
                      {b.lista.map((p) => (
                        <li key={p.id}>
                          <button type="button" onClick={() => abrir(p)}>
                            <span className={juntarClasses('nova-bola', p.situacaoAcesso !== 'ativo' && 'vazada')} aria-hidden="true">
                              {iniciais(p.nome)}
                            </span>
                            <span className="quem">
                              <strong>{p.nome}</strong>
                              <small>{[p.cargo || 'Sem cargo', p.cargoNaFolha === false && 'fora da folha', ativa === TODAS && p.situacaoAcesso !== 'ativo' && ESTILO_SITUACAO_ACESSO[p.situacaoAcesso].rotulo.toLowerCase()].filter(Boolean).join(' · ')}</small>
                              <small className="tabular-nums">{[p.telefone, p.cpf && mascararCpf(p.cpf)].filter(Boolean).join(' · ')}</small>
                            </span>
                            <Icone nome="chevron-right" tamanho={15} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
      <ModalNovaPessoa
        aberto={incluindo}
        aoFechar={() => definirIncluindo(false)}
        aoCriar={(id) => {
          definirIncluindo(false);
          irPara(`/administrativo/equipe/${id}`);
        }}
      />
    </>
  );
}
