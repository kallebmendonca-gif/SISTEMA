import { useCallback, useEffect, useMemo, useState } from 'react';
import { CabecalhoPagina, EstadoCarregando, EstadoErro, EstadoVazio, Filtros, Icone, diaLocal, textoDias } from '../../../../design-system';
import { diasAtePrazo } from '../../../../design-system/utilitarios/prazos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import type { SetorProduto } from '../../../../nucleo/tipos';
import { ROTULO_SETOR_PRODUTO, rotuloOrigemRetorno } from '../../closer/servicos/servicoProdutosApi';
import { filtrarVendas, servicoVendasApi, voltouDoSetor, type PastaVenda, type Venda } from '../../closer/servicos/servicoVendasApi';

/** há quanto tempo a pasta espera a conferência */
function espera(v: Venda): string {
  const desde = v.produtos.filter((p) => p.etapa === 'controladoria').map((p) => p.etapaEm).sort()[0] || v.pastaFechadaEm;
  if (!desde) return '';
  const dias = -diasAtePrazo(diaLocal(desde));
  return dias <= 0 ? 'Desde hoje' : `Há ${textoDias(dias)}`;
}

/** A fila da Controladoria: as pastas completas, com os papéis à mostra; as que o setor devolveu vêm primeiro. */
export default function TelaControladoria() {
  const { irPara } = useNavegacao();
  const [vendas, definirVendas] = useState<Venda[] | null>(null);
  const [pastas, definirPastas] = useState<Record<string, PastaVenda>>({});
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useEstadoGuardado('controladoria.busca', '');

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirVendas(await servicoVendasApi.controladoria());
      // os documentos vêm do servidor de arquivos, depois da fila
      servicoVendasApi.pastas().then(definirPastas, () => undefined);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);
  const guardarRolagem = useRolagemGuardada('controladoria', vendas !== null);

  const itens = useMemo(() => filtrarVendas(vendas ?? [], busca), [vendas, busca]);

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Controladoria" trilha={['Início', 'Controladoria']} />
      <Filtros busca={busca} aoMudarBusca={definirBusca} placeholderBusca="Nome ou CPF" temFiltroAtivo={Boolean(busca)} aoLimpar={() => definirBusca('')} />
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !vendas ? (
        <EstadoCarregando variante="cartoes" quantidade={6} />
      ) : itens.length === 0 ? (
        <EstadoVazio icone="shield-check" titulo={busca ? 'Nenhuma pasta encontrada' : 'Nenhuma pasta a conferir'} />
      ) : (
        <ul className="closer-carteira">
          {itens.map((v) => (
            <Pasta
              key={v.id}
              venda={v}
              pasta={pastas[v.id]}
              aoAbrir={() => {
                guardarRolagem();
                irPara(`/controladoria/${v.id}`);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

const FOLHAS = 3;

function Pasta({ venda: v, pasta, aoAbrir }: { venda: Venda; pasta?: PastaVenda; aoAbrir: () => void }) {
  const daqui = v.produtos.filter((p) => p.etapa === 'controladoria');
  const exige = [...new Map(daqui.flatMap((p) => pasta?.itens[p.id]?.exige ?? []).map((e) => [e.nome, e])).values()];
  // o que falta aparece na frente
  const folhas = [...exige].sort((a, b) => Number(a.situacao === 'ok') - Number(b.situacao === 'ok')).slice(0, FOLHAS);
  const retorno = daqui.find((p) => p.retorno && p.retorno.de !== 'controladoria')?.retorno;
  const total = exige.length ? `${exige.filter((e) => e.situacao === 'ok').length} de ${exige.length}` : pasta ? String(pasta.documentos) : '';
  return (
    <li>
      <button type="button" data-voltou={voltouDoSetor(v) || undefined} onClick={aoAbrir}>
        <span className="papeis" aria-hidden="true">
          {(folhas.length ? folhas : [null, null]).map((f, i) => (
            <span key={f?.nome ?? i} data-falta={(f && f.situacao !== 'ok') || undefined}>
              {f && (
                <>
                  <Icone nome={f.situacao === 'ok' ? 'check' : 'file-plus'} tamanho={12} />
                  {f.nome}
                </>
              )}
            </span>
          ))}
        </span>
        <span className="bolso">
          <strong>{v.clienteNome}</strong>
          <span className="produtos">
            {daqui.map((p) => (
              <span key={p.id}>
                {p.nome}
                <small>{ROTULO_SETOR_PRODUTO[p.setor as SetorProduto] ?? p.setor}</small>
              </span>
            ))}
          </span>
          {retorno && (
            <em>
              {rotuloOrigemRetorno(retorno.de)}: {retorno.motivo}
            </em>
          )}
          <span className="pe">
            <span>
              {espera(v)}
              {v.pastaFechadaPor && <small>{v.pastaFechadaPor}</small>}
            </span>
            {total && (
              <span title="Documentos">
                <Icone nome="file-text" tamanho={14} />
                {total}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
