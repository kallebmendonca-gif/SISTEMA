import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Campo,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { SITUACAO_FERIAS, TIPO_OCORRENCIA } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { ConfiguracaoDp, PessoaDp } from '../tipos';
import { ModalPessoaDp } from './ModalPessoaDp';

const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** quem está na folha: férias do período em aberto e quem está fora hoje */
export function AbaPessoasDp({ podeEditar }: { podeEditar: boolean }) {
  const [pessoas, definirPessoas] = useState<PessoaDp[] | null>(null);
  const [cfg, definirCfg] = useState<ConfiguracaoDp | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState('');
  const [aberta, definirAberta] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const [p, c] = await Promise.all([servicoDpApi.listarPessoas(), servicoDpApi.obterConfiguracao()]);
      definirPessoas(p.itens);
      definirCfg(c);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const colunas = useMemo<ColunaTabela<PessoaDp>[]>(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        renderizar: (p) => (
          <div>
            <p className={`font-medium ${p.desligamento ? 'text-texto-suave' : 'text-texto'}`}>{p.nome}</p>
            {p.cargo && <p className="text-xs text-texto-suave">{p.cargo}</p>}
          </div>
        ),
      },
      {
        id: 'admissao',
        cabecalho: 'Admissão',
        renderizar: (p) => <span className="tabular-nums">{formatarDataBr(p.admissao)}</span>,
      },
      {
        id: 'ferias',
        cabecalho: 'Férias',
        renderizar: (p) =>
          p.ferias ? (
            <div className="flex flex-wrap items-center gap-2">
              <Selo tom={SITUACAO_FERIAS[p.ferias.situacao].tom} semIcone>
                {SITUACAO_FERIAS[p.ferias.situacao].rotulo}
              </Selo>
              <span className="text-xs tabular-nums text-texto-suave">
                {p.ferias.dias} dias até {formatarDataBr(p.ferias.limite)}
              </span>
            </div>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
      {
        id: 'hoje',
        cabecalho: 'Hoje',
        renderizar: (p) =>
          p.desligamento ? (
            <span className="text-sm text-texto-suave">Desligado em {formatarDataBr(p.desligamento)}</span>
          ) : p.ausente ? (
            <span className="text-sm">
              {TIPO_OCORRENCIA[p.ausente.tipo]} até {formatarDataBr(p.ausente.fim)}
            </span>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
    ],
    [],
  );

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!pessoas || !cfg) return <EstadoCarregando />;

  const termo = normalizar(busca.trim());
  const filtradas = termo ? pessoas.filter((p) => normalizar(p.nome).includes(termo)) : pessoas;
  const pessoa = pessoas.find((p) => p.id === aberta) ?? null;

  return (
    <div className="space-y-4">
      <Campo tipo="busca" aria-label="Buscar" placeholder="Buscar por nome" valor={busca} aoMudar={definirBusca} />
      <Tabela
        compacta
        dados={filtradas}
        colunas={colunas}
        obterChave={(p) => p.id}
        aoClicarLinha={(p) => definirAberta(p.id)}
        vazioTitulo="Ninguém na folha"
      />
      <ModalPessoaDp
        pessoa={pessoa}
        configuracao={cfg}
        podeEditar={podeEditar}
        aoFechar={() => definirAberta(null)}
        aoMudar={(p) => definirPessoas((l) => (l ?? []).map((x) => (x.id === p.id ? p : x)))}
      />
    </div>
  );
}
