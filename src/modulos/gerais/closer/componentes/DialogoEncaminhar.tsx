import { useEffect, useState } from 'react';
import { AreaTexto, Botao, Campo, EstadoCarregando, EstadoErro, Icone, Mensagem, Modal, Selecao, useAviso } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { usePermissao } from '../../../../nucleo/acessos';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { emitirMudancaServico } from '../../../../nucleo/servico/mudanca';
import type { SetorProduto } from '../../../../nucleo/tipos';
import { ICONE_SETOR_PRODUTO, ROTULO_SETOR_PRODUTO } from '../servicos/servicoProdutosApi';
import { ROTULO_ETAPA, servicoVendasApi, type AlternativaDoContrato, type Encaminhamento, type EtapaVenda, type ItemDoServico } from '../servicos/servicoVendasApi';

const nomeSetor = (s: string) => ROTULO_SETOR_PRODUTO[s as SetorProduto] ?? s;

export interface PropriedadesDialogoEncaminhar {
  /** o produto da venda */
  itemId: string;
  /** a que o contrato prevê: o produto não é possível e ela segue no lugar */
  alternativa: AlternativaDoContrato | null;
  aoFechar: () => void;
  aoEncaminhar: () => void;
}

/** O setor viu que o caso é de outro: escolhe o produto certo e o motivo. Com alternativa no contrato, ela é o destino. */
export function DialogoEncaminhar({ itemId, alternativa, aoFechar, aoEncaminhar }: PropriedadesDialogoEncaminhar) {
  const { notificar } = useAviso();
  const comAlternativa = alternativa !== null;
  const [dados, definirDados] = useState<Encaminhamento | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const [setor, definirSetor] = useState<SetorProduto | ''>((alternativa?.setor as SetorProduto) ?? '');
  const [produto, definirProduto] = useState('');
  const [beneficio, definirBeneficio] = useState('');
  const [falta, definirFalta] = useState('');
  const [motivo, definirMotivo] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [destino, definirDestino] = useState<{ para: EtapaVenda; falta: string[]; aviso: string | null } | null>(null);
  const [enviando, definirEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    definirErro(null);
    servicoVendasApi.destinos(itemId, comAlternativa).then(
      (d) => vivo && definirDados(d),
      (e) => vivo && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'),
    );
    return () => {
      vivo = false;
    };
  }, [itemId, comAlternativa, recarga]);

  const pronto = comAlternativa || (Boolean(produto) && (setor !== 'previdenciario' || Boolean(beneficio)));
  // o que falta na pasta muda o destino: confere a cada escolha
  useEffect(() => {
    let vivo = true;
    if (!pronto) {
      definirDestino(null);
      return;
    }
    const t = window.setTimeout(() => {
      servicoVendasApi.conferirDestino(itemId, { alternativa: comAlternativa, produto, beneficio, falta }).then(
        (d) => vivo && definirDestino(d),
        () => vivo && definirDestino(null),
      );
    }, 350);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [itemId, comAlternativa, pronto, produto, beneficio, falta]);

  const setores = [...new Set((dados?.produtos ?? []).map((p) => p.setor))];
  const doSetor = (dados?.produtos ?? []).filter((p) => p.setor === setor);

  function escolherSetor(s: SetorProduto) {
    definirSetor(s);
    const unico = (dados?.produtos ?? []).filter((p) => p.setor === s);
    definirProduto(unico.length === 1 ? unico[0].id : '');
    definirBeneficio('');
    definirErros({});
  }

  async function enviar() {
    const f: Record<string, string> = {};
    if (!comAlternativa && !setor) f.setor = 'Escolha o setor.';
    else if (!comAlternativa && !produto) f.produto = 'Escolha o produto.';
    if (!comAlternativa && setor === 'previdenciario' && !beneficio) f.beneficio = 'Escolha o benefício.';
    if (motivo.trim().length < 3) f.motivo = 'Informe o motivo.';
    if (Object.keys(f).length) {
      definirErros(f);
      return;
    }
    definirEnviando(true);
    try {
      const { para } = await servicoVendasApi.encaminhar(itemId, { alternativa: comAlternativa, produto, beneficio, falta, motivo });
      notificar({ tom: 'sucesso', titulo: para === 'setor' ? `Encaminhado: ${nomeSetor(setor)}` : `Encaminhado: ${ROTULO_ETAPA[para]}` });
      aoEncaminhar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível encaminhar' });
    } finally {
      definirEnviando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={() => !enviando && aoFechar()}
      titulo={comAlternativa ? 'Não é possível' : 'Encaminhar a outro setor'}
      rodape={
        dados && !dados.impedimento ? (
          <Botao carregando={enviando} onClick={() => void enviar()}>
            {comAlternativa ? 'Seguir com a alternativa' : 'Encaminhar'}
          </Botao>
        ) : undefined
      }
    >
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => definirRecarga((n) => n + 1)} />
      ) : !dados ? (
        <EstadoCarregando variante="cartoes" quantidade={1} />
      ) : dados.impedimento ? (
        <Mensagem>{dados.impedimento}</Mensagem>
      ) : (
        <div className="space-y-5">
          <div className="closer-rota">
            <div>
              <Icone nome={ICONE_SETOR_PRODUTO[dados.setor as SetorProduto] ?? 'briefcase'} tamanho={18} />
              <span>
                <strong>{dados.nome}</strong>
                <small>{nomeSetor(dados.setor)}</small>
              </span>
            </div>
            <Icone nome="arrow-right" tamanho={18} />
            <div data-destino={destino ? true : undefined}>
              <Icone nome={setor ? ICONE_SETOR_PRODUTO[setor] : 'help'} tamanho={18} />
              <span>
                <strong>{alternativa?.nome ?? doSetor.find((p) => p.id === produto)?.nome ?? '—'}</strong>
                {destino && <small>{destino.para === 'setor' ? nomeSetor(setor) : `Passa antes por: ${ROTULO_ETAPA[destino.para]}`}</small>}
              </span>
            </div>
          </div>

          {!comAlternativa && (
            <div>
              <div className="closer-setores" role="group" aria-label="Setor de destino">
                {setores.map((s) => (
                  <button key={s} type="button" aria-pressed={s === setor} disabled={enviando} onClick={() => escolherSetor(s)}>
                    <Icone nome={ICONE_SETOR_PRODUTO[s]} tamanho={20} />
                    {nomeSetor(s)}
                  </button>
                ))}
              </div>
              {erros.setor && (
                <p role="alert" className="mt-1.5 text-sm text-perigo">
                  {erros.setor}
                </p>
              )}
            </div>
          )}

          {!comAlternativa && setor && (
            <Selecao
              rotulo="Produto"
              obrigatorio
              placeholder="Escolha"
              disabled={enviando}
              valor={produto}
              aoMudar={(v) => {
                definirProduto(v);
                definirErros((a) => ({ ...a, produto: '' }));
              }}
              opcoes={doSetor.map((p) => ({ valor: p.id, rotulo: p.nome }))}
              erro={erros.produto || undefined}
            />
          )}
          {!comAlternativa && setor === 'previdenciario' && (
            <Selecao
              rotulo="Benefício"
              obrigatorio
              placeholder="Escolha"
              disabled={enviando}
              valor={beneficio}
              aoMudar={(v) => {
                definirBeneficio(v);
                definirErros((a) => ({ ...a, beneficio: '' }));
              }}
              opcoes={dados.beneficios.map((b) => ({ valor: b.id, rotulo: b.nome }))}
              erro={erros.beneficio || undefined}
            />
          )}
          <AreaTexto
            rotulo="Motivo"
            obrigatorio
            caixa="livre"
            linhas={2}
            maxCaracteres={500}
            disabled={enviando}
            valor={motivo}
            aoMudar={(v) => {
              definirMotivo(v);
              definirErros((a) => ({ ...a, motivo: '' }));
            }}
            erro={erros.motivo || undefined}
          />
          <Campo rotulo="Documento que falta" caixa="livre" maxCaracteres={200} disabled={enviando} valor={falta} aoMudar={definirFalta} erro={erros.falta || undefined} />
          {destino && (destino.falta.length > 0 || destino.aviso) && (
            <Mensagem>{destino.falta.length ? `Falta na pasta: ${destino.falta.join(' · ')}` : destino.aviso}</Mensagem>
          )}
        </div>
      )}
    </Modal>
  );
}

/** no trabalho do setor: o que o Canal Closer vendeu, com a venda à mão e o encaminhamento a outro setor */
export function ProdutoDoCloser({ servicoId, versao, aoEncaminhar }: { servicoId: string; versao?: string; aoEncaminhar: () => void }) {
  const { modulosAtivos } = useModulos();
  const { irPara } = useNavegacao();
  const veVendas = usePermissao('closer:venda:ver');
  const ligado = modulosAtivos.some((m) => m.id === 'closer');
  const [itens, definirItens] = useState<ItemDoServico[]>([]);
  const [encaminhando, definirEncaminhando] = useState<ItemDoServico | null>(null);

  useEffect(() => {
    let vivo = true;
    definirItens([]);
    if (ligado)
      servicoVendasApi.itensDoServico(servicoId).then(
        (r) => vivo && definirItens(r),
        // sem a venda, o serviço segue como está
        () => undefined,
      );
    return () => {
      vivo = false;
    };
  }, [ligado, servicoId, versao]);

  return (
    <>
      {itens.map((i) => (
        <section key={i.id} className="closer-tira" aria-label="Venda do Canal Closer">
          <Icone nome="handshake" tamanho={18} />
          <p>
            <strong>{i.nome}</strong>
            {(i.impedimento || i.alternativa) && <small>{i.impedimento ?? `Alternativa no contrato: ${i.alternativa?.nome}`}</small>}
          </p>
          {veVendas && (
            <Botao variante="fantasma" tamanho="sm" onClick={() => irPara(`/closer/vendas/${i.vendaId}`)}>
              Ver a venda
            </Botao>
          )}
          {!i.impedimento && (
            <Botao variante="secundaria" tamanho="sm" icone={i.alternativa ? 'ban' : 'arrow-left-right'} onClick={() => definirEncaminhando(i)}>
              {i.alternativa ? 'Não é possível' : 'Encaminhar a outro setor'}
            </Botao>
          )}
        </section>
      ))}
      {encaminhando && (
        <DialogoEncaminhar
          itemId={encaminhando.id}
          alternativa={encaminhando.alternativa}
          aoFechar={() => definirEncaminhando(null)}
          aoEncaminhar={() => {
            definirEncaminhando(null);
            definirItens([]);
            emitirMudancaServico();
            aoEncaminhar();
          }}
        />
      )}
    </>
  );
}
