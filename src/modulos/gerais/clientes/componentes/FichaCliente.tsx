import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Botao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaDoTempo,
  Modal,
  ModeloFicha,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_PENDENCIA,
  ESTILO_SITUACAO_GOV,
  OPCOES_NIVEL_GOV,
  OPCOES_SITUACAO_GOV,
  formatarDataHoraBr,
  formatarDataIsoBr,
  formatarMoedaSimples,
} from '../servicos/codigosClientes';
import { useFichaCliente } from '../servicos/useClientes';
import { Acervo } from './Acervo';
import { DadosPessoaisFichaCliente } from './DadosPessoaisFichaCliente';
import { ListaServicos } from './ListaServicos';
import { ModalNovoServico } from './ModalNovoServico';
import { SITUACOES_DEFESO } from '../../../verticais/defeso/servicos/codigosDefeso';
import type { NivelGov, SituacaoGov } from '../tipos';

const TEMPO_OCULTAR_SENHA_MS = 30_000;

const ROTULOS_SITUACAO: Record<string, Record<string, string>> = {
  defeso: Object.fromEntries(
    Object.entries(SITUACOES_DEFESO).map(([k, v]) => [k, v.rotulo]),
  ),
  previdenciario: { em_preparacao: 'Em preparação' },
};

const ABAS_BASE = ['dados', 'servicos', 'acervo', 'historico'] as const;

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
  trilha?: string[] | ((nomeCliente: string) => string[]);
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  resumoFallback?: ResumoFallbackCliente;
}

export function FichaCliente({
  clienteId,
  abasExtras = [],
  abaInicial,
  trilha,
  aoVoltar,
  rotuloVoltar = 'Clientes',
  resumoFallback,
}: PropriedadesFichaCliente) {
  const { config } = useConfiguracao();
  const { irPara, buscaAtual } = useNavegacao();
  const { notificar } = useAviso();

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
    atualizarSenhaGov,
  } = useFichaCliente(clienteId);

  const idsValidos = useMemo(
    () => [...ABAS_BASE, ...abasExtras.map((a) => a.id)],
    [abasExtras],
  );

  const abaPedida = new URLSearchParams(buscaAtual).get('aba');
  const abaPadrao =
    abaInicial && idsValidos.includes(abaInicial)
      ? abaInicial
      : abaPedida && idsValidos.includes(abaPedida)
        ? abaPedida
        : 'dados';

  const [abaAtiva, definirAbaAtiva] = useState(abaPadrao);
  const [modalServicoAberto, definirModalServicoAberto] = useState(false);
  const [subpastaAcervo, definirSubpastaAcervo] = useState<string | null>(null);
  const [senhaVisivel, definirSenhaVisivel] = useState<string | null>(null);
  const [revelandoSenha, definirRevelandoSenha] = useState(false);

  const [modalSenhaAberto, definirModalSenhaAberto] = useState(false);
  const [novaSenha, definirNovaSenha] = useState('');
  const [novoNivel, definirNovoNivel] = useState<NivelGov>('nao_identificado');
  const [novaSituacao, definirNovaSituacao] =
    useState<SituacaoGov>('aguardando');
  const [errosModalSenha, definirErrosModalSenha] = useState<
    Record<string, string>
  >({});
  const [salvandoSenha, definirSalvandoSenha] = useState(false);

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

  function abrirModalAlterarSenha() {
    if (!cliente) return;
    definirNovaSenha('');
    definirNovoNivel(cliente.senhaGov?.nivel ?? 'nao_identificado');
    definirNovaSituacao(cliente.senhaGov?.situacao ?? 'aguardando');
    definirErrosModalSenha({});
    definirModalSenhaAberto(true);
  }

  async function salvarAlteracaoSenha() {
    if (!cliente) return;
    const payload: {
      senha?: string;
      nivel?: NivelGov;
      situacao?: SituacaoGov;
    } = {};

    if (novaSenha.trim()) payload.senha = novaSenha.trim();
    if (novoNivel !== (cliente.senhaGov?.nivel ?? 'nao_identificado')) {
      payload.nivel = novoNivel;
    }
    if (novaSituacao !== (cliente.senhaGov?.situacao ?? 'aguardando')) {
      payload.situacao = novaSituacao;
    }

    if (Object.keys(payload).length === 0) {
      definirModalSenhaAberto(false);
      return;
    }

    definirSalvandoSenha(true);
    definirErrosModalSenha({});
    try {
      await atualizarSenhaGov(payload);
      definirSenhaVisivel(null);
      definirModalSenhaAberto(false);
      notificar({ tom: 'sucesso', titulo: 'Senha Gov atualizada' });
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErrosModalSenha(e.campos);
        notificar({
          tom: 'perigo',
          titulo: e.message || 'Erro ao atualizar Senha Gov',
        });
      } else {
        notificar({
          tom: 'perigo',
          titulo:
            e instanceof Error ? e.message : 'Erro ao atualizar Senha Gov',
        });
      }
    } finally {
      definirSalvandoSenha(false);
    }
  }

  const lidarVoltar = aoVoltar ?? (() => irPara('/clientes'));

  if (carregando) {
    return <EstadoCarregando variante="ficha" />;
  }

  if ((erro || !cliente) && resumoFallback && abasExtras.length > 0) {
    const itensFallback: ItemAba[] = [
      { id: 'dados', rotulo: 'Dados pessoais', icone: 'user' },
      { id: 'servicos', rotulo: 'Serviços', icone: 'briefcase', contador: 0 },
      { id: 'acervo', rotulo: 'Acervo', icone: 'folder' },
      { id: 'historico', rotulo: 'Histórico', icone: 'clock', contador: 0 },
      ...abasExtras.map(({ id, rotulo, icone, contador }) => ({
        id,
        rotulo,
        icone,
        contador,
      })),
    ];
    const abaExtra = abasExtras.find((a) => a.id === abaAtiva);
    const subtitulo = [
      resumoFallback.cpf,
      resumoFallback.regiaoNome,
      resumoFallback.localidadeNome,
    ]
      .filter(Boolean)
      .join(' · ');

    return (
      <ModeloFicha
        titulo={resumoFallback.nome}
        subtitulo={subtitulo || undefined}
        trilha={
          typeof trilha === 'function' ? trilha(resumoFallback.nome) : trilha
        }
        aoVoltar={lidarVoltar}
        rotuloVoltar={rotuloVoltar}
        abas={{
          ativa: abaAtiva,
          aoSelecionar: definirAbaAtiva,
          itens: itensFallback,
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

  const nivelGov = cliente.senhaGov?.nivel ?? 'nao_identificado';
  const situacaoGov = cliente.senhaGov?.situacao ?? 'aguardando';
  const estNivelGov = ESTILO_NIVEL_GOV[nivelGov];
  const estSitGov = ESTILO_SITUACAO_GOV[situacaoGov];
  const servicos = cliente.servicos ?? [];

  const textoIndicacao = cliente.indicadoPorNome
    ? `Indicado por ${cliente.indicadoPorNome}${cliente.indicadoEm ? ` em ${formatarDataIsoBr(cliente.indicadoEm)}` : ''}`
    : undefined;

  const itensAbas: ItemAba[] = [
    { id: 'dados', rotulo: 'Dados pessoais', icone: 'user' },
    {
      id: 'servicos',
      rotulo: 'Serviços',
      icone: 'briefcase',
      contador: servicos.length,
    },
    { id: 'acervo', rotulo: 'Acervo', icone: 'folder' },
    {
      id: 'historico',
      rotulo: 'Histórico',
      icone: 'clock',
      contador: historico.length,
    },
    ...abasExtras.map(({ id, rotulo, icone, contador }) => ({
      id,
      rotulo,
      icone,
      contador,
    })),
  ];

  const abaExtraAtiva = abasExtras.find((a) => a.id === abaAtiva);

  return (
    <ModeloFicha
      titulo={cliente.nome}
      subtitulo={`${cliente.cpf} · ${nomeRegiao}${cliente.localidadeNome ? ` · ${cliente.localidadeNome}` : ''}`}
      trilha={typeof trilha === 'function' ? trilha(cliente.nome) : trilha}
      metadados={textoIndicacao ? [textoIndicacao] : undefined}
      aoVoltar={lidarVoltar}
      rotuloVoltar={rotuloVoltar}
      selos={
        <div className="flex flex-wrap items-center gap-1.5">
          <Selo tom={cliente.situacao === 'ativo' ? 'sucesso' : 'neutro'}>
            {cliente.situacao === 'ativo' ? 'Ativo' : 'Inativo'}
          </Selo>
          <Selo tom={estNivelGov.tom}>gov.br {estNivelGov.rotulo}</Selo>
          <Selo tom={estSitGov.tom}>{estSitGov.rotulo}</Selo>
          {(cliente.saldoRemanescente ?? 0) > 0 && (
            <Selo tom="alerta" icone="wallet">
              Saldo {formatarMoedaSimples(cliente.saldoRemanescente)}
            </Selo>
          )}
          {cliente.pendencias
            .filter((p) => p !== 'saldo_devedor')
            .map((p) => {
              const cfg = ESTILO_PENDENCIA[p];
              return (
                <Selo key={p} tom={cfg.tom} icone={cfg.icone}>
                  {cfg.rotulo}
                </Selo>
              );
            })}
        </div>
      }
      acoes={
        podeEditar ? (
          <Botao
            variante="primaria"
            tamanho="sm"
            icone="edit"
            onClick={() => irPara(`/clientes/${cliente.id}/editar`)}
          >
            Editar
          </Botao>
        ) : undefined
      }
      abas={{
        ativa: abaAtiva,
        aoSelecionar: definirAbaAtiva,
        itens: itensAbas,
      }}
    >
      {abaAtiva === 'dados' && (
        <DadosPessoaisFichaCliente
          cliente={cliente}
          nomeRegiao={nomeRegiao}
          rotuloUnidade={config.escritorio.rotulos.unidade ?? 'Região'}
          permissaoVerEquipe={permissaoVerEquipe}
          podeEditar={podeEditar}
          podeVerSenha={podeVerSenha}
          senhaVisivel={senhaVisivel}
          revelandoSenha={revelandoSenha}
          aoCopiar={(texto, msg) => void copiarTexto(texto, msg)}
          aoAbrirIndicador={(id) => irPara(`/rh/equipe/${id}`)}
          aoAbrirModalSenha={abrirModalAlterarSenha}
          aoAlternarSenha={() => void alternarSenhaGov()}
        />
      )}

      {abaAtiva === 'servicos' && permissaoAbrirServico && (
        <div className="flex justify-end">
          <Botao
            tamanho="sm"
            icone="plus"
            onClick={() => definirModalServicoAberto(true)}
          >
            Novo serviço
          </Botao>
        </div>
      )}

      {abaAtiva === 'servicos' && (
        <ListaServicos
          servicos={servicos}
          rotulosSituacao={ROTULOS_SITUACAO}
          aoVerArquivos={(sub) => {
            definirSubpastaAcervo(sub);
            definirAbaAtiva('acervo');
          }}
        />
      )}

      {abaAtiva === 'acervo' && (
        <Acervo
          origem={{ tipo: 'cliente', id: cliente.id }}
          subpasta={subpastaAcervo}
          aoLimparSubpasta={() => definirSubpastaAcervo(null)}
        />
      )}

      {abaAtiva === 'historico' &&
        (historico.length === 0 ? (
          <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
        ) : (
          <Cartao>
            <CorpoCartao>
              <LinhaDoTempo
                eventos={historico.map((ev) => ({
                  id: ev.id,
                  titulo: ev.titulo,
                  descricao: ev.detalhe,
                  autor: ev.autor,
                  data: formatarDataHoraBr(ev.data),
                  icone: ev.icone,
                  tom: ev.tom,
                }))}
              />
            </CorpoCartao>
          </Cartao>
        ))}

      {abaExtraAtiva?.conteudo}

      {permissaoAbrirServico && (
        <ModalNovoServico
          aberto={modalServicoAberto}
          clienteId={cliente.id}
          aoFechar={() => definirModalServicoAberto(false)}
          aoEnviar={() => {
            definirModalServicoAberto(false);
            notificar({ tom: 'sucesso', titulo: 'Enviado para validação' });
          }}
        />
      )}

      <Modal
        aberto={modalSenhaAberto}
        aoFechar={() => definirModalSenhaAberto(false)}
        titulo="Alterar Senha Gov"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalSenhaAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvandoSenha}
              onClick={() => void salvarAlteracaoSenha()}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <Campo
            rotulo="Nova senha"
            tipo="senha"
            valor={novaSenha}
            aoMudar={(v) => {
              definirNovaSenha(v);
              definirErrosModalSenha((a) => {
                const p = { ...a };
                delete p.senha;
                return p;
              });
            }}
            placeholder="Deixe em branco para manter a atual"
            erro={errosModalSenha.senha}
          />

          <Selecao
            rotulo="Nível"
            valor={novoNivel}
            aoMudar={(v) => definirNovoNivel(v as NivelGov)}
            erro={errosModalSenha.nivel}
            opcoes={OPCOES_NIVEL_GOV.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />

          <Selecao
            rotulo="Situação"
            valor={novaSituacao}
            aoMudar={(v) => definirNovaSituacao(v as SituacaoGov)}
            erro={errosModalSenha.situacao}
            opcoes={OPCOES_SITUACAO_GOV.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />
        </div>
      </Modal>
    </ModeloFicha>
  );
}
