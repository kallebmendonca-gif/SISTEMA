import { useCallback, useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  aplicativoApi,
  type AvisoAplicativo,
  type PayloadAviso,
  type VersaoAplicativo,
} from '../servicos/api/aplicativoApi';

const VERSAO_VAZIA: VersaoAplicativo = {
  versaoMinima: 0,
  versaoAtual: 0,
  versaoNome: '',
  apkUrl: '',
  apkUrl32: '',
  novidades: '',
};

function mensagemDe(e: unknown, padrao: string) {
  return e instanceof Error ? e.message : padrao;
}

function dataCurta(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

/** ISO → AAAA-MM-DD no horário de Brasília (para o campo de data). */
function paraCampoData(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

function vencido(a: AvisoAplicativo) {
  return a.ate !== null && Date.parse(a.ate) < Date.now();
}

/**
 * Aplicativo de campo: versão (quem estiver abaixo da mínima fica travado até atualizar) e avisos que
 * aparecem na tela inicial do aplicativo.
 */
export function CartaoAplicativoCampo() {
  const podeEditar = usePermissao('clientes:configuracao:editar');
  const { notificar } = useAviso();
  const { config } = useConfiguracao();

  const [versao, definirVersao] = useState<VersaoAplicativo>(VERSAO_VAZIA);
  const [carregandoVersao, definirCarregandoVersao] = useState(true);
  const [erroVersao, definirErroVersao] = useState<string | null>(null);
  const edicao = useModoEdicao(versao);

  const [avisos, definirAvisos] = useState<AvisoAplicativo[]>([]);
  const [carregandoAvisos, definirCarregandoAvisos] = useState(true);
  const [erroAvisos, definirErroAvisos] = useState<string | null>(null);
  const [alterandoId, definirAlterandoId] = useState<string | null>(null);
  const [excluindo, definirExcluindo] = useState<AvisoAplicativo | null>(null);
  const [enviandoExclusao, definirEnviandoExclusao] = useState(false);

  // modal de aviso: null fechado; '' novo; id para editar
  const [avisoEmEdicao, definirAvisoEmEdicao] = useState<string | null>(null);
  const [rascunho, definirRascunho] = useState<Required<Omit<PayloadAviso, 'ativo'>>>({
    titulo: '',
    texto: '',
    tom: 'info',
    ate: '',
    regiaoId: '',
  });
  const [errosAviso, definirErrosAviso] = useState<Record<string, string>>({});
  const [salvandoAviso, definirSalvandoAviso] = useState(false);

  const carregarVersao = useCallback(async () => {
    definirCarregandoVersao(true);
    definirErroVersao(null);
    try {
      definirVersao(await aplicativoApi.obterVersao());
    } catch (e) {
      definirErroVersao(mensagemDe(e, 'Erro ao carregar a versão do aplicativo'));
    } finally {
      definirCarregandoVersao(false);
    }
  }, []);

  const carregarAvisos = useCallback(async () => {
    definirCarregandoAvisos(true);
    definirErroAvisos(null);
    try {
      definirAvisos(await aplicativoApi.listarAvisos());
    } catch (e) {
      definirErroAvisos(mensagemDe(e, 'Erro ao carregar os avisos'));
    } finally {
      definirCarregandoAvisos(false);
    }
  }, []);

  useEffect(() => {
    void carregarVersao();
    void carregarAvisos();
  }, [carregarVersao, carregarAvisos]);

  async function salvarVersao() {
    await edicao.executarSalvamento(async () => {
      const salva = await aplicativoApi.salvarVersao(edicao.rascunho);
      definirVersao(salva);
      notificar({ tom: 'sucesso', titulo: 'Versão do aplicativo salva' });
      return salva;
    });
  }

  function mudarVersao<K extends keyof VersaoAplicativo>(campo: K, valor: VersaoAplicativo[K], chaveErro: string) {
    edicao.atualizar({ ...edicao.rascunho, [campo]: valor });
    edicao.limparErro(chaveErro);
  }

  function abrirNovo() {
    definirRascunho({ titulo: '', texto: '', tom: 'info', ate: '', regiaoId: '' });
    definirErrosAviso({});
    definirAvisoEmEdicao('');
  }

  function abrirEdicao(a: AvisoAplicativo) {
    definirRascunho({
      titulo: a.titulo,
      texto: a.texto,
      tom: a.tom,
      ate: paraCampoData(a.ate),
      regiaoId: a.regiaoId ?? '',
    });
    definirErrosAviso({});
    definirAvisoEmEdicao(a.id);
  }

  async function salvarAviso() {
    if (avisoEmEdicao === null) return;
    definirSalvandoAviso(true);
    definirErrosAviso({});
    try {
      if (avisoEmEdicao) await aplicativoApi.atualizarAviso(avisoEmEdicao, rascunho);
      else await aplicativoApi.criarAviso(rascunho);
      notificar({ tom: 'sucesso', titulo: avisoEmEdicao ? 'Aviso atualizado' : 'Aviso publicado no aplicativo' });
      definirAvisoEmEdicao(null);
      void carregarAvisos();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErrosAviso(e.campos);
      notificar({ tom: 'perigo', titulo: mensagemDe(e, 'Erro ao salvar o aviso') });
    } finally {
      definirSalvandoAviso(false);
    }
  }

  async function alternarAtivo(a: AvisoAplicativo) {
    definirAlterandoId(a.id);
    try {
      await aplicativoApi.atualizarAviso(a.id, { ativo: !a.ativo });
      notificar({ tom: 'sucesso', titulo: a.ativo ? 'Aviso desativado' : 'Aviso reativado' });
      void carregarAvisos();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: mensagemDe(e, 'Erro ao alterar o aviso') });
    } finally {
      definirAlterandoId(null);
    }
  }

  async function excluir() {
    if (!excluindo) return;
    definirEnviandoExclusao(true);
    try {
      await aplicativoApi.excluirAviso(excluindo.id);
      notificar({ tom: 'sucesso', titulo: 'Aviso excluído' });
      definirExcluindo(null);
      void carregarAvisos();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: mensagemDe(e, 'Erro ao excluir o aviso') });
    } finally {
      definirEnviandoExclusao(false);
    }
  }

  const rotuloRegiao = config.escritorio.rotulos.unidade ?? 'Região';

  return (
    <>
      <CartaoEditavel
        titulo="Versão"
        podeEditar={podeEditar && !carregandoVersao && !erroVersao}
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvarVersao}
        leitura={
          carregandoVersao ? (
            <EstadoCarregando variante="linhas" quantidade={3} />
          ) : erroVersao ? (
            <EstadoErro mensagem={erroVersao} aoTentarNovamente={carregarVersao} />
          ) : (
            <div className="space-y-3">
              <ListaCamposLeitura colunas={2}>
                <CampoLeitura
                  rotulo="Versão mais recente"
                  valor={
                    versao.versaoAtual
                      ? `${versao.versaoNome || '—'} (nº ${versao.versaoAtual})`
                      : 'Nenhuma publicada'
                  }
                />
                <CampoLeitura
                  rotulo="Versão mínima"
                  valor={versao.versaoMinima ? `nº ${versao.versaoMinima}` : 'Sem bloqueio'}
                  tabular
                />
              </ListaCamposLeitura>
              {versao.novidades && (
                <p className="text-sm text-texto-suave whitespace-pre-line">{versao.novidades}</p>
              )}
              {versao.apkUrl && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <a className="text-primaria underline" href={versao.apkUrl} target="_blank" rel="noreferrer">
                    Baixar o APK (64 bits)
                  </a>
                  {versao.apkUrl32 && (
                    <a className="text-primaria underline" href={versao.apkUrl32} target="_blank" rel="noreferrer">
                      Baixar o APK (32 bits)
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        }
        edicao={
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Campo
                rotulo="Nome da versão"
                valor={edicao.rascunho.versaoNome}
                aoMudar={(v) => mudarVersao('versaoNome', v, 'versao_nome')}
                placeholder="1.0.1"
                disabled={edicao.salvando}
              />
              <Campo
                rotulo="Nº da versão mais recente"
                tipo="numero"
                min={0}
                max={999}
                valor={String(edicao.rascunho.versaoAtual)}
                aoMudar={(v) => mudarVersao('versaoAtual', Number(v) || 0, 'versao_atual')}
                erro={edicao.erros.versao_atual}
                disabled={edicao.salvando}
              />
              <Campo
                rotulo="Nº da versão mínima"
                tipo="numero"
                min={0}
                max={999}
                valor={String(edicao.rascunho.versaoMinima)}
                aoMudar={(v) => mudarVersao('versaoMinima', Number(v) || 0, 'versao_minima')}
                erro={edicao.erros.versao_minima}
                ajuda="0 = sem bloqueio"
                disabled={edicao.salvando}
              />
            </div>
            <Campo
              rotulo="Link do APK (64 bits)"
              valor={edicao.rascunho.apkUrl}
              aoMudar={(v) => mudarVersao('apkUrl', v.trim(), 'apk_url')}
              erro={edicao.erros.apk_url}
              placeholder="https://..."
              disabled={edicao.salvando}
            />
            <Campo
              rotulo="Link do APK (32 bits, celulares mais antigos)"
              valor={edicao.rascunho.apkUrl32}
              aoMudar={(v) => mudarVersao('apkUrl32', v.trim(), 'apk_url_32')}
              erro={edicao.erros.apk_url_32}
              placeholder="https://..."
              disabled={edicao.salvando}
            />
            <AreaTexto
              rotulo="Novidades (aparecem na tela de atualização)"
              linhas={3}
              maxCaracteres={2000}
              valor={edicao.rascunho.novidades}
              aoMudar={(v) => mudarVersao('novidades', v, 'novidades')}
            />
          </div>
        }
      />

      <Cartao>
        <CabecalhoCartao
          titulo="Avisos"
          acoes={
            podeEditar ? (
              <Botao variante="primaria" tamanho="sm" icone="plus" onClick={abrirNovo}>
                Novo aviso
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {carregandoAvisos ? (
            <EstadoCarregando variante="linhas" quantidade={3} />
          ) : erroAvisos ? (
            <EstadoErro mensagem={erroAvisos} aoTentarNovamente={carregarAvisos} />
          ) : avisos.length === 0 ? (
            <EstadoVazio icone="bell" titulo="Nenhum aviso" />
          ) : (
            <ul className="divide-y divide-borda rounded-padrao border border-borda">
              {avisos.map((a) => {
                const noAr = a.ativo && !vencido(a);
                return (
                  <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-texto">{a.titulo}</span>
                        <Selo tom={noAr ? 'sucesso' : 'neutro'}>
                          {!a.ativo ? 'Desativado' : vencido(a) ? 'Encerrado' : 'No ar'}
                        </Selo>
                        {a.tom === 'alerta' && <Selo tom="alerta">Importante</Selo>}
                      </div>
                      {a.texto && <p className="text-texto-suave whitespace-pre-line line-clamp-2">{a.texto}</p>}
                      <p className="text-xs text-texto-suave">
                        {a.regiaoNome ?? 'Todas as regiões'}
                        {a.ate ? ` · até ${dataCurta(a.ate)}` : ''}
                        {` · ${dataCurta(a.criadoEm)}`}
                        {a.criadoPorNome ? ` por ${a.criadoPorNome}` : ''}
                      </p>
                    </div>
                    {podeEditar && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Botao variante="secundaria" tamanho="sm" icone="edit" onClick={() => abrirEdicao(a)}>
                          Editar
                        </Botao>
                        <Botao
                          variante="secundaria"
                          tamanho="sm"
                          carregando={alterandoId === a.id}
                          onClick={() => void alternarAtivo(a)}
                        >
                          {a.ativo ? 'Desativar' : 'Reativar'}
                        </Botao>
                        <Botao variante="secundaria" tamanho="sm" icone="trash" onClick={() => definirExcluindo(a)}>
                          Excluir
                        </Botao>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

      <Modal
        aberto={excluindo !== null}
        aoFechar={() => !enviandoExclusao && definirExcluindo(null)}
        titulo="Excluir aviso"
        tamanho="sm"
        rodape={
          <Botao variante="perigo" carregando={enviandoExclusao} onClick={() => void excluir()}>
            Excluir
          </Botao>
        }
      >
        <p className="text-sm text-texto">{excluindo?.titulo}</p>
      </Modal>

      <Modal
        aberto={avisoEmEdicao !== null}
        aoFechar={() => definirAvisoEmEdicao(null)}
        titulo={avisoEmEdicao ? 'Editar aviso' : 'Novo aviso no aplicativo'}
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirAvisoEmEdicao(null)}>
              Cancelar
            </Botao>
            <Botao variante="primaria" carregando={salvandoAviso} onClick={() => void salvarAviso()}>
              {avisoEmEdicao ? 'Salvar' : 'Publicar'}
            </Botao>
          </>
        }
      >
        <div className="space-y-3">
          <Campo
            rotulo="Título"
            obrigatorio
            caixa="livre"
            maxCaracteres={120}
            valor={rascunho.titulo}
            aoMudar={(v) => definirRascunho({ ...rascunho, titulo: v })}
            erro={errosAviso.titulo}
          />
          <AreaTexto
            rotulo="Texto"
            caixa="livre"
            linhas={4}
            maxCaracteres={2000}
            valor={rascunho.texto}
            aoMudar={(v) => definirRascunho({ ...rascunho, texto: v })}
            erro={errosAviso.texto}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Selecao
              rotulo={rotuloRegiao}
              valor={rascunho.regiaoId}
              aoMudar={(v) => definirRascunho({ ...rascunho, regiaoId: v })}
              opcoes={[
                { valor: '', rotulo: 'Todas' },
                ...config.unidades.map((u) => ({ valor: u.id, rotulo: u.nome })),
              ]}
              erro={errosAviso.regiao_id}
            />
            <Selecao
              rotulo="Destaque"
              valor={rascunho.tom}
              aoMudar={(v) => definirRascunho({ ...rascunho, tom: v === 'alerta' ? 'alerta' : 'info' })}
              opcoes={[
                { valor: 'info', rotulo: 'Normal' },
                { valor: 'alerta', rotulo: 'Importante' },
              ]}
            />
            <Campo
              rotulo="Mostrar até"
              tipo="data"
              valor={rascunho.ate}
              aoMudar={(v) => definirRascunho({ ...rascunho, ate: v })}
              erro={errosAviso.ate}
              ajuda="Vazio: até desativar"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}
