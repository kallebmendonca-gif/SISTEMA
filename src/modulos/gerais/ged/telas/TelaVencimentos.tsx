import { useMemo, useState } from 'react';
import { Botao, CabecalhoPagina, Campo, EstadoCarregando, EstadoErro, EstadoVazio, Filtros, Modal, useAviso } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import { SeletorRecorte } from '../componentes/SeletorRecorte';
import { VisorArquivo } from '../componentes/VisorArquivo';
import { colunasVencimento, combina, nomeItem } from '../servicos/regrasGed';
import { servicoGed } from '../servicos/servicoGedApi';
import { usePainelGed } from '../servicos/usePainelGed';
import type { VencimentoGed } from '../tipos';

/** o que venceu e o que vence nos próximos meses; a data certa do documento se informa aqui */
export default function TelaVencimentos() {
  const { notificar } = useAviso();
  const painel = usePainelGed(true);
  const { dados } = painel;
  const [busca, definirBusca] = useState('');
  const [tipo, definirTipo] = useState('');
  const [aberto, definirAberto] = useState<VencimentoGed | null>(null);
  const [data, definirData] = useState('');
  const [erro, definirErro] = useState<string | undefined>();
  const [salvando, definirSalvando] = useState(false);

  const tipos = dados?.tipos_documento ?? [];
  const todos = useMemo(() => dados?.vencimentos ?? [], [dados]);
  const colunas = useMemo(
    () => (dados ? colunasVencimento(todos.filter((v) => (!tipo || v.tipo === tipo) && combina(v, busca)), dados.hoje) : []),
    [dados, todos, tipo, busca],
  );

  const abrir = (v: VencimentoGed) => {
    definirAberto(v);
    definirData(v.data_informada ? v.data : '');
    definirErro(undefined);
  };
  async function salvar() {
    if (!aberto) return;
    definirSalvando(true);
    definirErro(undefined);
    try {
      await servicoGed.identificar({ cliente_id: aberto.cliente_id, caminho: aberto.caminho, tipo: aberto.tipo, emitido_em: data });
      definirAberto(null);
      notificar({ tom: 'sucesso', titulo: 'Data salva' });
      await painel.recarregar();
    } catch (e) {
      definirErro((e instanceof ErroApi && e.campos?.emitido_em) || (e instanceof Error ? e.message : 'Não foi possível salvar'));
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <>
      <CabecalhoPagina titulo="Vencimentos" trilha={['Início', 'GED', 'Vencimentos']} seletores={<SeletorRecorte painel={painel} comTodos />} />
      {painel.erro && !dados ? (
        <EstadoErro mensagem={painel.erro} aoTentarNovamente={() => void painel.recarregar()} />
      ) : !dados ? (
        <EstadoCarregando variante="cartoes" quantidade={6} />
      ) : !todos.length ? (
        <EstadoVazio icone="calendar" titulo="Nenhum documento com validade" />
      ) : (
        <div className="space-y-4">
          <Filtros
            busca={busca}
            aoMudarBusca={definirBusca}
            placeholderBusca="Nome ou CPF"
            selecoes={[
              { id: 'tipo', rotulo: 'Documento', valor: tipo, aoMudar: definirTipo, opcoes: [{ valor: '', rotulo: 'Todos' }, ...tipos.filter((t) => dados.validades[t.id] !== undefined).map((t) => ({ valor: t.id, rotulo: t.rotulo }))] },
            ]}
            temFiltroAtivo={Boolean(busca || tipo)}
            aoLimpar={() => {
              definirBusca('');
              definirTipo('');
            }}
          />
          <div className="ged-regua">
            {colunas.map((c) => (
              <section key={c.id} data-vencidos={c.vencidos} data-vazia={!c.itens.length || undefined} aria-label={c.rotulo}>
                <header>
                  <h2>{c.rotulo}</h2>
                  <p>{c.itens.length}</p>
                </header>
                <ul>
                  {c.itens.map((v) => (
                    <li key={`${v.cliente_id}|${v.caminho}`}>
                      <button type="button" onClick={() => abrir(v)}>
                        <time dateTime={v.vence_em ?? undefined}>{formatarDataIsoBr(v.vence_em)}</time>
                        <strong>{v.tipo && nomeItem([v.tipo], tipos)}</strong>
                        <span>{v.nome}</span>
                        <small>{v.regiao_nome}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
      <Modal
        aberto={aberto !== null}
        aoFechar={() => !salvando && definirAberto(null)}
        tamanho="xl"
        titulo={aberto?.tipo ? nomeItem([aberto.tipo], tipos) : ''}
        descricao={aberto ? `${aberto.nome} · ${aberto.vencido ? 'Venceu' : 'Vence'} em ${formatarDataIsoBr(aberto.vence_em)}` : undefined}
        rodape={
          aberto?.pode_identificar ? (
            <Botao carregando={salvando} disabled={!data || (aberto.data_informada && data === aberto.data)} onClick={() => void salvar()}>
              Salvar data
            </Botao>
          ) : undefined
        }
      >
        {aberto && (
          <div className="ged-data">
            <VisorArquivo clienteId={aberto.cliente_id} caminho={aberto.caminho} />
            <div>
              {aberto.pode_identificar ? (
                <Campo rotulo="Data do documento" tipo="data" max={dados?.hoje} disabled={salvando} valor={data} aoMudar={(v) => { definirData(v); definirErro(undefined); }} erro={erro} />
              ) : (
                <p>Data do documento: {aberto.data_informada ? formatarDataIsoBr(aberto.data) : 'não informada'}</p>
              )}
              {!aberto.data_informada && <p>Contado pela data do arquivo: {formatarDataIsoBr(aberto.data)}</p>}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
