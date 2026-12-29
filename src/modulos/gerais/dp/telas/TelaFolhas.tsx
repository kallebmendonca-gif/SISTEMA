import { useCallback, useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  Icone,
  Modal,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { mesAtual, opcoesMeses } from '../../financeiro/servicos/codigosFinanceiro';
import { tituloFolha, TIPOS_FOLHA } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { ResumoFolha, TipoFolha } from '../tipos';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const situacao = (f: ResumoFolha) => (f.situacao === 'aberta' ? 'Aberta' : `Paga em ${formatarDataBr(f.pagamentoEm ?? '')}`);
const pessoas = (f: ResumoFolha) => `${f.totais.pessoas} ${f.totais.pessoas === 1 ? 'pessoa' : 'pessoas'}`;

/** o ano da folha mês a mês, com a folha da vez em destaque no mês dela */
export default function TelaFolhas() {
  const podeEditar = usePermissao('dp:folha:editar');
  const { irPara } = useNavegacao();
  const [itens, definirItens] = useState<ResumoFolha[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  /** o mês para o qual se abre a folha */
  const [abrindo, definirAbrindo] = useState<string | null>(null);
  const [ano, definirAno] = useState(() => Number(mesAtual().slice(0, 4)));

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const { itens: folhas } = await servicoDpApi.listarFolhas();
      definirItens(folhas);
      // abre no ano da folha que pede providência
      const daVez = folhas.find((f) => f.situacao === 'aberta') ?? folhas[0];
      if (daVez) definirAno(Number(daVez.mes.slice(0, 4)));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const ver = (f: ResumoFolha) => irPara(`/administrativo/folha/${f.id}`);
  // a aberta pede providência; sem nenhuma aberta, a mais recente
  const daVez = itens?.find((f) => f.situacao === 'aberta') ?? itens?.[0];
  const doMes = (mes: string) => (itens ?? []).filter((f) => f.mes.slice(0, 7) === mes);
  const abriveis = new Set(opcoesMeses().map((o) => o.valor));

  return (
    <>
      <CabecalhoPagina titulo="Folha de pagamento" trilha={['Início', 'Administrativo', 'Folha de pagamento']} />
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !itens ? (
        <EstadoCarregando />
      ) : (
        <section className="nova-painel nova-ano" aria-label={`Folhas de ${ano}`}>
          <header>
            <div>
              <button type="button" className="passo" aria-label="Ano anterior" onClick={() => definirAno(ano - 1)}>
                <Icone nome="chevron-left" tamanho={16} />
              </button>
              <h2>{ano}</h2>
              <button type="button" className="passo" aria-label="Próximo ano" onClick={() => definirAno(ano + 1)}>
                <Icone nome="chevron-right" tamanho={16} />
              </button>
            </div>
            {podeEditar && (
              <Botao icone="plus" onClick={() => definirAbrindo(mesAtual())}>
                Abrir folha
              </Botao>
            )}
          </header>
          <ol>
            {MESES.map((nome, i) => {
              const mes = `${ano}-${String(i + 1).padStart(2, '0')}`;
              const folhas = doMes(mes);
              return (
                <li key={mes} aria-current={mes === mesAtual() ? 'date' : undefined}>
                  <h3>{nome}</h3>
                  {folhas.map((f) => (
                    <button key={f.id} type="button" className="do-mes" data-da-vez={f === daVez || undefined} onClick={() => ver(f)}>
                      {f.tipo !== 'mensal' && <small>{TIPOS_FOLHA[f.tipo]}</small>}
                      <b>{formatarMoedaBrl(f.totais.liquido)}</b>
                      <small>
                        {formatarMoedaBrl(f.totais.proventos)} − {formatarMoedaBrl(f.totais.descontos)}
                      </small>
                      <small>
                        {situacao(f)} · {pessoas(f)}
                      </small>
                    </button>
                  ))}
                  {podeEditar && folhas.length === 0 && abriveis.has(mes) && (
                    <button type="button" className="abrir" aria-label={`Abrir folha de ${nome} de ${ano}`} title="Abrir folha" onClick={() => definirAbrindo(mes)}>
                      <Icone nome="plus" tamanho={16} />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <ModalAbrirFolha mesInicial={abrindo} aoFechar={() => definirAbrindo(null)} aoAbrir={(id) => irPara(`/administrativo/folha/${id}`)} />
    </>
  );
}

function ModalAbrirFolha({ mesInicial, aoFechar, aoAbrir }: { mesInicial: string | null; aoFechar: () => void; aoAbrir: (id: string) => void }) {
  const { notificar } = useAviso();
  const [tipo, definirTipo] = useState<TipoFolha>('mensal');
  const [mes, definirMes] = useState(mesAtual());
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!mesInicial) return;
    definirTipo('mensal');
    definirMes(mesInicial);
    definirErros({});
  }, [mesInicial]);

  // o 13º: a 1ª parcela em novembro, a 2ª em dezembro do ano escolhido
  const ano = new Date().getFullYear();
  const anos = [ano + 1, ano, ano - 1].map((a) => ({ valor: String(a), rotulo: String(a) }));

  async function abrir() {
    definirSalvando(true);
    definirErros({});
    try {
      const f = await servicoDpApi.abrirFolha(mes, tipo);
      notificar({ tom: 'sucesso', titulo: 'Folha aberta' });
      aoAbrir(f.id);
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao abrir' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={mesInicial !== null}
      aoFechar={aoFechar}
      titulo="Abrir folha"
      tamanho="sm"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao carregando={salvando} onClick={() => void abrir()}>
            Abrir
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <Selecao
          rotulo="Tipo"
          valor={tipo}
          aoMudar={(v) => {
            const t = v as TipoFolha;
            definirTipo(t);
            definirMes(t === 'mensal' ? mesAtual() : `${mes.slice(0, 4)}-${t === 'decimo_1' ? '11' : '12'}`);
          }}
          opcoes={(Object.keys(TIPOS_FOLHA) as TipoFolha[]).map((t) => ({ valor: t, rotulo: TIPOS_FOLHA[t] }))}
          erro={erros.tipo}
        />
        {tipo === 'mensal' ? (
          <Selecao rotulo="Mês" valor={mes} aoMudar={definirMes} opcoes={opcoesMeses()} erro={erros.mes} />
        ) : (
          <Selecao
            rotulo="Ano"
            valor={mes.slice(0, 4)}
            aoMudar={(a) => definirMes(`${a}-${tipo === 'decimo_1' ? '11' : '12'}`)}
            opcoes={anos}
            erro={erros.mes}
          />
        )}
      </div>
    </Modal>
  );
}
