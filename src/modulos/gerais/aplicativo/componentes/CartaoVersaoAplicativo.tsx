import { useCallback, useEffect, useState } from 'react';
import {
  AreaTexto,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  ListaCamposLeitura,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import {
  aplicativoApi,
  type VersaoAplicativo,
} from '../servicos/api/aplicativoApi';

const VERSAO_VAZIA: VersaoAplicativo = {
  versaoMinima: 0,
  versaoAtual: 0,
  versaoNome: '',
  apkUrl: '',
  apkUrl32: '',
  novidades: '',
  contratoPapel: false,
};

function mensagemDe(e: unknown, padrao: string) {
  return e instanceof Error ? e.message : padrao;
}

/** A versão do aplicativo de campo: quem estiver abaixo da mínima fica travado até atualizar. */
export function CartaoVersaoAplicativo() {
  const podeEditar = usePermissao('clientes:configuracao:editar');
  const { notificar } = useAviso();

  const [versao, definirVersao] = useState<VersaoAplicativo>(VERSAO_VAZIA);
  const [carregandoVersao, definirCarregandoVersao] = useState(true);
  const [erroVersao, definirErroVersao] = useState<string | null>(null);
  const edicao = useModoEdicao(versao);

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

  useEffect(() => {
    void carregarVersao();
  }, [carregarVersao]);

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

  return (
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
  );
}
