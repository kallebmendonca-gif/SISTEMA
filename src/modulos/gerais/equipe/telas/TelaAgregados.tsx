import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  Filtros,
  ModeloLista,
  Selo,
  Tabela,
  mascararCpf,
  mascararTelefone,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ModalAgregado } from '../componentes/ModalAgregado';
import {
  servicoAgregadosApi,
  type Agregado,
} from '../servicos/servicoAgregadosApi';

const semAcento = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function TelaAgregados() {
  const { notificar } = useAviso();
  const [agregados, definirAgregados] = useState<Agregado[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState('');
  // undefined: fechado; null: novo
  const [emEdicao, definirEmEdicao] = useState<Agregado | null | undefined>(undefined);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      definirAgregados(await servicoAgregadosApi.listar());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar os indicadores.');
    } finally {
      definirCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const copiarLink = useCallback(
    async (a: Agregado) => {
      if (!a.link) return;
      try {
        await navigator.clipboard.writeText(a.link);
        notificar({ tom: 'sucesso', titulo: 'Link copiado' });
      } catch {
        notificar({ tom: 'perigo', titulo: 'Não foi possível copiar o link.' });
      }
    },
    [notificar],
  );

  const visiveis = useMemo(() => {
    const termo = semAcento(busca.trim());
    const digitos = busca.replace(/\D/g, '');
    if (!termo) return agregados;
    return agregados.filter(
      (a) =>
        semAcento(a.nome).includes(termo) ||
        (digitos.length >= 3 && ((a.cpf ?? '').startsWith(digitos) || (a.telefone ?? '').includes(digitos))),
    );
  }, [agregados, busca]);

  const colunas: ColunaTabela<Agregado>[] = useMemo(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (a) => a.nome,
        renderizar: (a) => <span className="font-medium text-texto">{a.nome}</span>,
      },
      {
        id: 'cpf',
        cabecalho: 'CPF',
        renderizar: (a) => (
          <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
            {a.cpf ? mascararCpf(a.cpf) : '—'}
          </span>
        ),
      },
      {
        id: 'telefone',
        cabecalho: 'Telefone',
        renderizar: (a) => (
          <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
            {a.telefone ? mascararTelefone(a.telefone) : '—'}
          </span>
        ),
      },
      {
        id: 'reservas',
        cabecalho: 'Reservas',
        ordenavel: true,
        valorOrdenacao: (a) => a.reservas,
        classeCelula: 'tabular-nums',
        renderizar: (a) => a.reservas,
      },
      {
        id: 'clientes',
        cabecalho: 'Clientes',
        ordenavel: true,
        valorOrdenacao: (a) => a.clientes,
        classeCelula: 'tabular-nums',
        renderizar: (a) => a.clientes,
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (a) => (
          <Selo tom={a.ativo ? 'sucesso' : 'neutro'} semIcone>
            {a.ativo ? 'Ativo' : 'Inativo'}
          </Selo>
        ),
      },
      {
        id: 'acoes',
        cabecalho: '',
        classeCelula: 'text-right whitespace-nowrap',
        renderizar: (a) => (
          <div className="flex justify-end gap-2">
            {a.ativo && a.link && (
              <Botao variante="secundaria" tamanho="sm" icone="copy" onClick={() => void copiarLink(a)}>
                Copiar link
              </Botao>
            )}
            <Botao variante="secundaria" tamanho="sm" icone="pencil" onClick={() => definirEmEdicao(a)}>
              Editar
            </Botao>
          </div>
        ),
      },
    ],
    [copiarLink],
  );

  return (
    <ModeloLista titulo="Equipe" trilha={['Início', 'Equipe']}>
      <div className="space-y-4">
        <Filtros
          busca={busca}
          aoMudarBusca={definirBusca}
          placeholderBusca="Nome, CPF ou telefone"
          temFiltroAtivo={Boolean(busca.trim())}
          aoLimpar={() => definirBusca('')}
          acoes={
            <Botao variante="primaria" icone="plus" onClick={() => definirEmEdicao(null)}>
              Novo indicador
            </Botao>
          }
        />
        <Tabela
          dados={visiveis}
          colunas={colunas}
          obterChave={(a) => a.id}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={carregar}
          vazioTitulo="Nenhum indicador"
          compacta
        />
      </div>

      <ModalAgregado
        aberto={emEdicao !== undefined}
        agregado={emEdicao ?? null}
        aoFechar={() => definirEmEdicao(undefined)}
        aoSalvar={(salvo) => {
          definirEmEdicao(undefined);
          definirAgregados((lista) =>
            lista.some((a) => a.id === salvo.id)
              ? lista.map((a) => (a.id === salvo.id ? salvo : a))
              : [...lista, salvo].sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
          );
        }}
        aoExcluir={(id) => {
          definirEmEdicao(undefined);
          definirAgregados((lista) => lista.filter((a) => a.id !== id));
        }}
      />
    </ModeloLista>
  );
}
