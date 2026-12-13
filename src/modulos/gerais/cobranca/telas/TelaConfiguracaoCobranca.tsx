import { useEffect, useState } from 'react';
import {
  Botao,
  BotaoEditarPagina,
  CabecalhoPagina,
  Campo,
  CampoLeitura,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  ListaCamposLeitura,
  RodapeEdicaoPagina,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  servicoCobrancaApi,
  type RegraCobrancaEditavel,
} from '../servicos/servicoCobrancaApi';

const REGRA_VAZIA: RegraCobrancaEditavel = {
  prazoHoras: '',
  multa: '',
  jurosMes: '',
};

export interface PropriedadesVisaoConfiguracaoCobranca {
  regraInicial: RegraCobrancaEditavel;
  podeEditar: boolean;
  aoVoltar: () => void;
  aoSalvar: (regra: RegraCobrancaEditavel) => Promise<RegraCobrancaEditavel>;
}

export function VisaoConfiguracaoCobranca({
  regraInicial,
  podeEditar,
  aoVoltar,
  aoSalvar,
}: PropriedadesVisaoConfiguracaoCobranca) {
  const edicao = useModoEdicao(regraInicial);
  const decimal = (v: string) =>
    v.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '');

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => aoSalvar(rascunho));
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Cobrança · Configuração"
        trilha={['Início', 'Cobrança', 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={aoVoltar}>
              Voltar
            </Botao>
            <BotaoEditarPagina
              podeEditar={podeEditar}
              editando={edicao.editando}
              outroEmEdicao={edicao.outroEmEdicao}
              aoEditar={edicao.editar}
            />
          </div>
        }
      />

      <Cartao
        className={
          edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined
        }
      >
        <CorpoCartao>
          {edicao.editando ? (
            <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
              <Campo
                rotulo="Prazo após o recebimento (horas)"
                caixa="livre"
                inputMode="numeric"
                maxCaracteres={3}
                disabled={edicao.salvando}
                valor={edicao.rascunho.prazoHoras}
                aoMudar={(v) => {
                  edicao.atualizarCampo('prazoHoras', v.replace(/\D/g, ''));
                  edicao.limparErro('prazo_horas');
                }}
                erro={edicao.erros.prazo_horas}
              />
              <Campo
                rotulo="Multa (%)"
                caixa="livre"
                inputMode="decimal"
                maxCaracteres={6}
                disabled={edicao.salvando}
                valor={edicao.rascunho.multa}
                aoMudar={(v) => {
                  edicao.atualizarCampo('multa', decimal(v));
                  edicao.limparErro('multa');
                }}
                erro={edicao.erros.multa}
              />
              <Campo
                rotulo="Juros ao mês (%)"
                caixa="livre"
                inputMode="decimal"
                maxCaracteres={6}
                disabled={edicao.salvando}
                valor={edicao.rascunho.jurosMes}
                aoMudar={(v) => {
                  edicao.atualizarCampo('jurosMes', decimal(v));
                  edicao.limparErro('juros_mes');
                }}
                erro={edicao.erros.juros_mes}
              />
            </div>
          ) : (
            <ListaCamposLeitura colunas={3} className="max-w-2xl">
              <CampoLeitura
                rotulo="Prazo após o recebimento (horas)"
                valor={regraInicial.prazoHoras}
                tabular
              />
              <CampoLeitura
                rotulo="Multa (%)"
                valor={regraInicial.multa}
                tabular
              />
              <CampoLeitura
                rotulo="Juros ao mês (%)"
                valor={regraInicial.jurosMes}
                tabular
              />
            </ListaCamposLeitura>
          )}
        </CorpoCartao>
      </Cartao>

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}

/** Prazo, multa e juros das parcelas em atraso (do gestor). */
export default function TelaConfiguracaoCobranca() {
  const { voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('cobranca:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<RegraCobrancaEditavel | null>(
    null,
  );
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoCobrancaApi.obterRegra();
      definirOriginal(r);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!original) return <EstadoCarregando />;

  return (
    <VisaoConfiguracaoCobranca
      regraInicial={original ?? REGRA_VAZIA}
      podeEditar={podeEditar}
      aoVoltar={voltar}
      aoSalvar={async (regra) => {
        await servicoCobrancaApi.salvarRegra(regra);
        await recarregarSessao();
        const recarregada = await servicoCobrancaApi.obterRegra();
        definirOriginal(recarregada);
        notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
        return recarregada;
      }}
    />
  );
}
