import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Botao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaDoTempoPorDia,
  ModeloFicha,
  Retrato,
  Selo,
  useAviso,
} from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useServicoAberto } from '../../../../nucleo/servico';
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
} from '../servicos/codigosClientes';
import { useFichaCliente } from '../servicos/useClientes';
import { DOCUMENTO_FOTO, useFotoCliente } from '../servicos/useFotoCliente';
import { Acervo } from './Acervo';
import { DadosPessoaisFichaCliente } from './DadosPessoaisFichaCliente';
import { ModalSenhaGov } from './ModalSenhaGov';
import { SituacaoFichaCliente } from './SituacaoFichaCliente';
import type { EventoHistoricoCliente } from '../tipos';

const TEMPO_OCULTAR_SENHA_MS = 30_000;

const ABAS_BASE: ItemAba[] = [
  { id: 'situacao', rotulo: 'Situação', icone: 'briefcase' },
  { id: 'documentos', rotulo: 'Documentos', icone: 'folder' },
  { id: 'historia', rotulo: 'História', icone: 'clock' },
  { id: 'cadastro', rotulo: 'Cadastro', icone: 'user' },
];

export interface AbaExtraFichaCliente {
  id: string;
  rotulo: string;
  icone?: string;
  contador?: number;
  conteudo: ReactNode;
}

export interface ResumoFallbackCliente {
  nome: string;
  cpf: string;
  regiaoNome?: string;
  localidadeNome?: string | null;
}

export interface PropriedadesFichaCliente {
  clienteId?: string;
  abasExtras?: AbaExtraFichaCliente[];
  abaInicial?: string;
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  resumoFallback?: ResumoFallbackCliente;
}

export function FichaCliente({
  clienteId,
  abasExtras = [],
  abaInicial,
  aoVoltar,
  rotuloVoltar,
  resumoFallback,
}: PropriedadesFichaCliente) {
  const { config } = useConfiguracao();
  const { irPara, voltar, origem, buscaAtual } = useNavegacao();
  const { notificar } = useAviso();
  const { moduloDe } = useServicoAberto();

  const permissaoEditar = usePermissao('clientes:cliente:editar');
  const permissaoVerSenha = usePermissao('clientes:senhagov:ver');
  const permissaoVerEquipe = usePermissao('rh:equipe:ver');
  const permissaoAbrirServico = usePermissao('clientes:cliente:criar');

  const {
    cliente,
    historico,
    carregando,
    erro,
    recarregar,
    revelarSenhaGov,
  } = useFichaCliente(clienteId);

  const idsValidos = useMemo(
    () => [...ABAS_BASE.map((a) => a.id), ...abasExtras.map((a) => a.id)],
    [abasExtras],
  );

  const abaPedida = new URLSearchParams(buscaAtual).get('aba');
  const abaPadrao =
    abaInicial && idsValidos.includes(abaInicial)
      ? abaInicial
      : abaPedida && idsValidos.includes(abaPedida)
        ? abaPedida
        : 'situacao';

  const [abaAtiva, definirAbaAtiva] = useState(abaPadrao);
  const [subpastaAcervo, definirSubpastaAcervo] = useState<string | null>(null);
  const [focoAcervo, definirFocoAcervo] = useState<{ documentos: string[]; pedido: number } | null>(null);
  const [envios, definirEnvios] = useState(0);
  const foto = useFotoCliente(cliente?.id ? { tipo: 'cliente', id: cliente?.id } : undefined, envios);
  const [senhaVisivel, definirSenhaVisivel] = useState<string | null>(null);
  const [revelandoSenha, definirRevelandoSenha] = useState(false);

  const [modalSenhaAberto, definirModalSenhaAberto] = useState(false);

  useEffect(() => {
    if (!senhaVisivel) return;
    const temporizador = window.setTimeout(() => {
      definirSenhaVisivel(null);
    }, TEMPO_OCULTAR_SENHA_MS);
    return () => window.clearTimeout(temporizador);
  }, [senhaVisivel]);

  const nomeRegiao = useMemo(() => {
    if (!cliente) return '';
    return (
      cliente.regiaoNome ||
      config.unidades.find((u) => u.id === cliente.regiaoId)?.nome ||
      cliente.regiaoId
    );
  }, [cliente, config.unidades]);

  async function copiarTexto(texto: string, mensagemSucesso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      notificar({ tom: 'sucesso', titulo: mensagemSucesso });
    } catch {
      notificar({ tom: 'alerta', titulo: 'Não foi possível copiar' });
    }
  }

  async function alternarSenhaGov() {
    if (senhaVisivel) {
      definirSenhaVisivel(null);
      return;
    }
    definirRevelandoSenha(true);
    try {
      const senha = await revelarSenhaGov();
      definirSenhaVisivel(senha);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao revelar senha',
      });
    } finally {
      definirRevelandoSenha(false);
    }
  }

  function descreverEvento(ev: EventoHistoricoCliente) {
    const modulo = ev.servico && moduloDe(ev.servico.modulo);
    if (!ev.servico || !modulo) return { titulo: ev.titulo, descricao: ev.detalhe, icone: ev.icone, tom: ev.tom };
    const d = modulo.descreverEvento({ acao: ev.acao, dados: ev.servico.dados });
    return { ...d, titulo: `${ev.servico.titulo} · ${d.titulo}` };
  }

  // vindo de uma fila, volta para ela como estava
  const lidarVoltar = aoVoltar ?? (origem ? voltar : () => irPara('/clientes'));
  const nomeVoltar = rotuloVoltar ?? origem ?? 'Clientes';
  const itensAbas: ItemAba[] = [
    ...ABAS_BASE,
    ...abasExtras.map(({ id, rotulo, icone, contador }) => ({ id, rotulo, icone, contador })),
  ];

  if (carregando) {
    return <EstadoCarregando variante="ficha" />;
  }

  if ((erro || !cliente) && resumoFallback && abasExtras.length > 0) {
    const abaExtra = abasExtras.find((a) => a.id === abaAtiva);

    return (
      <ModeloFicha
        titulo={resumoFallback.nome}
        dados={[
          { rotulo: 'CPF', valor: resumoFallback.cpf },
          { rotulo: 'Região', valor: resumoFallback.regiaoNome },
          { rotulo: 'Localidade', valor: resumoFallback.localidadeNome },
        ]}
        aoVoltar={lidarVoltar}
        rotuloVoltar={nomeVoltar}
        abas={{
          ativa: abaAtiva,
          aoSelecionar: definirAbaAtiva,
          itens: itensAbas,
        }}
      >
        {abaExtra ? (
          abaExtra.conteudo
        ) : (
          <EstadoVazio icone="user" titulo="Dados do cliente indisponíveis" />
        )}
      </ModeloFicha>
    );
  }

  if (erro) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  }

  if (!cliente) {
    return (
      <EstadoVazio
        icone="user"
        titulo="Cliente não encontrado"
        acao={
          <Botao variante="secundaria" onClick={lidarVoltar}>
            Voltar
          </Botao>
        }
      />
    );
  }

  const podeEditar =
    cliente.podeEditar !== undefined ? cliente.podeEditar : permissaoEditar;
  const podeVerSenha =
    cliente.podeVerSenha !== undefined
      ? cliente.podeVerSenha
      : permissaoVerSenha;

  const servicos = cliente.servicos ?? [];

  const { cidade, uf } = cliente.endereco ?? {};
  const municipio = cidade && [uf, cidade].filter(Boolean).join(' - ');
  const abaExtraAtiva = abasExtras.find((a) => a.id === abaAtiva);

  return (
    <ModeloFicha
      titulo={cliente.nome}
      foto={
        <Retrato
          enderecos={foto}
          nome={cliente.nome}
          aoAbrir={() => {
            definirSubpastaAcervo(null);
            definirFocoAcervo((f) => ({ documentos: [DOCUMENTO_FOTO], pedido: (f?.pedido ?? 0) + 1 }));
            definirAbaAtiva('documentos');
          }}
        />
      }
      dados={[
        { rotulo: 'CPF', valor: cliente.cpf },
        { rotulo: 'Nascimento', valor: cliente.nascimento && formatarDataIsoBr(cliente.nascimento) },
        { rotulo: 'Telefone', valor: cliente.telefone },
        { rotulo: 'Município', valor: municipio },
        { rotulo: 'Região', valor: nomeRegiao },
        { rotulo: 'Localidade', valor: cliente.localidadeNome !== municipio ? cliente.localidadeNome : null },
      ]}
      aoVoltar={lidarVoltar}
      rotuloVoltar={nomeVoltar}
      selos={cliente.situacao !== 'ativo' && <Selo>Inativo</Selo>}
      abas={{
        ativa: abaAtiva,
        aoSelecionar: (id) => {
          definirFocoAcervo(null);
          definirAbaAtiva(id);
        },
        itens: itensAbas,
      }}
    >
      {abaAtiva === 'cadastro' && (
        <DadosPessoaisFichaCliente
          cliente={cliente}
          permissaoVerEquipe={permissaoVerEquipe}
          podeEditar={podeEditar}
          aoEditar={() => irPara(`/clientes/${cliente.id}/editar`)}
          podeVerSenha={podeVerSenha}
          senhaVisivel={senhaVisivel}
          revelandoSenha={revelandoSenha}
          aoCopiar={(texto, msg) => void copiarTexto(texto, msg)}
          aoAbrirIndicador={(id) => irPara(`/administrativo/equipe/${id}`)}
          aoAbrirModalSenha={() => definirModalSenhaAberto(true)}
          aoAlternarSenha={() => void alternarSenhaGov()}
        />
      )}

      {abaAtiva === 'situacao' && (
        <SituacaoFichaCliente
          clienteId={cliente.id}
          servicos={servicos}
          pedidos={cliente.pedidos}
          podeValidar={cliente.podeValidar}
          aoPedir={recarregar}
          podeAbrirNovo={permissaoAbrirServico}
          aoVerArquivos={(sub) => {
            definirSubpastaAcervo(sub);
            definirFocoAcervo(null);
            definirAbaAtiva('documentos');
          }}
        />
      )}

      {abaAtiva === 'documentos' && (
        <Acervo
          origem={{ tipo: 'cliente', id: cliente.id }}
          subpasta={subpastaAcervo}
          aoLimparSubpasta={() => definirSubpastaAcervo(null)}
          focar={focoAcervo}
          aoEnviar={() => definirEnvios((n) => n + 1)}
          envio={podeEditar ? { clienteId: cliente.id, subpastas: servicos.flatMap((s) => (s.subpasta ? [s.subpasta] : [])) } : undefined}
        />
      )}

      {abaAtiva === 'historia' &&
        (historico.length === 0 ? (
          <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
        ) : (
          <Cartao>
            <CorpoCartao>
              <LinhaDoTempoPorDia
                eventos={historico.map((ev) => ({
                  id: ev.id,
                  ...descreverEvento(ev),
                  autor: ev.autor,
                  data: formatarDataHoraBr(ev.data),
                }))}
              />
            </CorpoCartao>
          </Cartao>
        ))}

      {abaExtraAtiva?.conteudo}

      {modalSenhaAberto && (
        <ModalSenhaGov
          clienteId={cliente.id}
          nivel={cliente.senhaGov?.nivel ?? 'nao_identificado'}
          situacao={cliente.senhaGov?.situacao ?? 'aguardando'}
          aoFechar={() => definirModalSenhaAberto(false)}
          aoSalvar={() => {
            definirSenhaVisivel(null);
            definirModalSenhaAberto(false);
            recarregar();
          }}
        />
      )}
    </ModeloFicha>
  );
}
