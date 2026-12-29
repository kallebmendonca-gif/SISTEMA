import { useMemo, useState } from 'react';
import { Botao, CabecalhoPagina, Campo, EstadoCarregando, EstadoErro, EstadoVazio, Icone, useAviso } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { SeletorRecorte } from '../componentes/SeletorRecorte';
import { VisorArquivo } from '../componentes/VisorArquivo';
import { combina, nomeArquivo } from '../servicos/regrasGed';
import { servicoGed } from '../servicos/servicoGedApi';
import { usePainelGed } from '../servicos/usePainelGed';

const chaveDe = (cliente: string, caminho: string) => `${cliente}|${caminho}`;

/** os arquivos cujo nome não diz o que são: a pessoa vê e escolhe; o arquivo não muda */
export default function TelaIdentificar() {
  const { notificar } = useAviso();
  const { buscaAtual } = useNavegacao();
  const pedido = new URLSearchParams(buscaAtual).get('cliente');
  const painel = usePainelGed(true);
  const { dados } = painel;
  const [busca, definirBusca] = useState('');
  const [feitos, definirFeitos] = useState<Set<string>>(new Set());
  const [chave, definirChave] = useState('');
  const [tipo, definirTipo] = useState('');
  const [data, definirData] = useState('');
  const [erros, definirErros] = useState<Record<string, string | undefined>>({});
  const [salvando, definirSalvando] = useState(false);

  const clientes = useMemo(
    () =>
      (dados?.identificar ?? [])
        .map((c) => ({ ...c, arquivos: c.arquivos.filter((a) => !feitos.has(chaveDe(c.cliente_id, a.caminho))) }))
        .filter((c) => c.arquivos.length && combina(c, busca)),
    [dados, feitos, busca],
  );
  const fila = clientes.flatMap((c) => c.arquivos.map((a) => ({ c, a, chave: chaveDe(c.cliente_id, a.caminho) })));
  const atual = fila.find((x) => x.chave === chave) ?? (chave ? undefined : fila.find((x) => x.c.cliente_id === pedido)) ?? fila[0];

  const abrir = (nova: string) => {
    definirChave(nova);
    definirTipo('');
    definirData('');
    definirErros({});
  };

  async function salvar() {
    if (!atual || !tipo) return;
    definirSalvando(true);
    definirErros({});
    try {
      await servicoGed.identificar({ cliente_id: atual.c.cliente_id, caminho: atual.a.caminho, tipo, emitido_em: data || null });
      const i = fila.indexOf(atual);
      const proximo = fila[i + 1] ?? fila[i - 1];
      definirFeitos((f) => new Set(f).add(atual.chave));
      abrir(proximo?.chave ?? '');
      notificar({ tom: 'sucesso', titulo: 'Documento identificado' });
    } catch (e) {
      definirErros(e instanceof ErroApi && e.campos ? e.campos : { geral: e instanceof Error ? e.message : 'Não foi possível salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const sugestao = atual?.a.sugestao;
  const tipos = (dados?.tipos_documento ?? []).filter((t) => t.ativo || t.id === sugestao).sort((a, b) => Number(b.id === sugestao) - Number(a.id === sugestao));

  return (
    <>
      <CabecalhoPagina titulo="A identificar" trilha={['Início', 'GED', 'A identificar']} seletores={<SeletorRecorte painel={painel} comTodos />} />
      {painel.erro && !dados ? (
        <EstadoErro mensagem={painel.erro} aoTentarNovamente={() => void painel.recarregar()} />
      ) : !dados ? (
        <EstadoCarregando variante="cartoes" quantidade={3} />
      ) : !atual && !busca ? (
        <EstadoVazio icone="check-circle" titulo="Nenhum documento a identificar" />
      ) : (
        <div className="ged-bancada">
          <aside aria-label="Arquivos">
            <Campo tipo="busca" caixa="livre" aria-label="Buscar cliente" placeholder="Nome ou CPF" valor={busca} aoMudar={definirBusca} />
            <ul>
              {clientes.map((c) => (
                <li key={c.cliente_id}>
                  <h2>{c.nome}</h2>
                  {c.arquivos.map((a) => {
                    const k = chaveDe(c.cliente_id, a.caminho);
                    return (
                      <button key={k} type="button" aria-pressed={k === atual?.chave} disabled={salvando} onClick={() => abrir(k)}>
                        <Icone nome="file" tamanho={16} />
                        <span>{a.caminho}</span>
                      </button>
                    );
                  })}
                </li>
              ))}
            </ul>
          </aside>
          {atual && (
            <>
              <section className="folha" aria-label={atual.a.caminho}>
                <VisorArquivo clienteId={atual.c.cliente_id} caminho={atual.a.caminho} />
              </section>
              <section className="escolha" aria-label="Que documento é">
                <header>
                  <p>{atual.c.nome}</p>
                  <h2>{nomeArquivo(atual.a.caminho)}</h2>
                </header>
                <div className="tipos" role="radiogroup" aria-label="Documento">
                  {tipos.map((t) => (
                    <button key={t.id} type="button" role="radio" aria-checked={t.id === tipo} disabled={salvando || !atual.c.pode_identificar} onClick={() => { definirTipo(t.id); definirErros({}); }}>
                      {t.rotulo}
                      {t.id === sugestao && <small>Sugestão pelo nome</small>}
                    </button>
                  ))}
                </div>
                {atual.c.pode_identificar && (
                  <footer>
                    {dados.validades[tipo] !== undefined && (
                      <Campo rotulo="Data do documento" tipo="data" max={dados.hoje} disabled={salvando} valor={data} aoMudar={definirData} erro={erros.emitido_em} />
                    )}
                    {(erros.geral ?? erros.tipo) && <p role="alert">{erros.geral ?? erros.tipo}</p>}
                    <Botao icone="check" disabled={!tipo} carregando={salvando} onClick={() => void salvar()}>
                      Salvar
                    </Botao>
                  </footer>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </>
  );
}
