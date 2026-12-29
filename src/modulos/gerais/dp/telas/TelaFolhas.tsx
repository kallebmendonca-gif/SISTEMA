import { useCallback, useEffect, useState } from 'react';
import {
  Botao,
  BotaoPilula,
  CabecalhoPagina,
  Dinheiro,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  LinhaItem,
  Modal,
  Painel,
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

const situacao = (f: ResumoFolha) => (f.situacao === 'aberta' ? 'Aberta' : `Paga em ${formatarDataBr(f.pagamentoEm ?? '')}`);
const pessoas = (f: ResumoFolha) => `${f.totais.pessoas} ${f.totais.pessoas === 1 ? 'pessoa' : 'pessoas'}`;

/** a folha da vez em destaque e, abaixo, as outras, da mais recente para a mais antiga */
export default function TelaFolhas() {
  const podeEditar = usePermissao('dp:folha:editar');
  const { irPara } = useNavegacao();
  const [itens, definirItens] = useState<ResumoFolha[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [abrindo, definirAbrindo] = useState(false);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirItens((await servicoDpApi.listarFolhas()).itens);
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
  const outras = itens?.filter((f) => f !== daVez) ?? [];
  const abrir = podeEditar && (
    <BotaoPilula tom="papel" icone="plus" onClick={() => definirAbrindo(true)}>
      Abrir folha
    </BotaoPilula>
  );

  return (
    <>
      <CabecalhoPagina titulo="Folha de pagamento" trilha={['Início', 'Administrativo', 'Folha de pagamento']} />
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !itens ? (
        <EstadoCarregando />
      ) : (
        <div className="space-y-3.5">
          {daVez ? (
            <Painel heroi titulo={tituloFolha(daVez.tipo, daVez.mes)} acoes={abrir} className="nova-folha">
              <div>
                <p className="rotulo">Líquido</p>
                <Dinheiro valor={daVez.totais.liquido} tamanho="xl" />
              </div>
              <dl>
                {[
                  ['Situação', situacao(daVez)],
                  ['Pessoas', daVez.totais.pessoas],
                  ['Proventos', formatarMoedaBrl(daVez.totais.proventos)],
                  ['Descontos', formatarMoedaBrl(daVez.totais.descontos)],
                ].map(([rotulo, valor]) => (
                  <div key={rotulo}>
                    <dt className="rotulo">{rotulo}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
              </dl>
              <BotaoPilula tom="vidro" onClick={() => ver(daVez)}>
                Ver folha
              </BotaoPilula>
            </Painel>
          ) : (
            <Painel heroi titulo="Nenhuma folha aberta" acoes={abrir} />
          )}
          {outras.length > 0 && (
            <Painel titulo="Outras folhas" quantos={outras.length}>
              <div className="nova-rola">
                {outras.map((f) => (
                  <LinhaItem
                    key={f.id}
                    icone="briefcase"
                    titulo={tituloFolha(f.tipo, f.mes)}
                    apoio={`${pessoas(f)} · ${situacao(f)}`}
                    valor={formatarMoedaBrl(f.totais.liquido)}
                    valorApoio={`${formatarMoedaBrl(f.totais.proventos)} − ${formatarMoedaBrl(f.totais.descontos)}`}
                    aoClicar={() => ver(f)}
                  />
                ))}
              </div>
            </Painel>
          )}
        </div>
      )}
      <ModalAbrirFolha aberto={abrindo} aoFechar={() => definirAbrindo(false)} aoAbrir={(id) => irPara(`/administrativo/folha/${id}`)} />
    </>
  );
}

function ModalAbrirFolha({ aberto, aoFechar, aoAbrir }: { aberto: boolean; aoFechar: () => void; aoAbrir: (id: string) => void }) {
  const { notificar } = useAviso();
  const [tipo, definirTipo] = useState<TipoFolha>('mensal');
  const [mes, definirMes] = useState(mesAtual());
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirTipo('mensal');
    definirMes(mesAtual());
    definirErros({});
  }, [aberto]);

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
      aberto={aberto}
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
