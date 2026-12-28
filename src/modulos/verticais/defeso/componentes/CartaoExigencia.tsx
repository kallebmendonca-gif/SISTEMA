import { useMemo, type ReactNode } from 'react';
import { AreaTexto, Campo, CartaoEditavel, useAviso, useModoEdicao } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { EtapaRequerimento } from '../tipos';

interface Props {
  servicoId: string;
  /** a etapa como está salva: só a exigência e a data mudam aqui */
  etapa: EtapaRequerimento;
  hoje: string;
  podeEditar: boolean;
  aoSalvar: () => Promise<void>;
  /** a data da notificação, embaixo da exigência */
  children?: ReactNode;
}

/** A exigência da notificação e a data dela; o prazo é calculado pela data. */
export function CartaoExigencia({ servicoId, etapa, hoje, podeEditar, aoSalvar, children }: Props) {
  const { notificar } = useAviso();
  const salvo = useMemo(
    () => ({ exigencia: etapa.exigencia, notificadoEm: etapa.notificadoEm }),
    [etapa.exigencia, etapa.notificadoEm],
  );
  const edicao = useModoEdicao(salvo);
  const { rascunho } = edicao;

  async function salvar() {
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      await servicoDefesoApi.salvarEtapa(servicoId, { ...etapa, ...rascunho });
      edicao.concluir(rascunho);
      notificar({ tom: 'sucesso', titulo: 'Exigência salva' });
      await aoSalvar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) edicao.definirErros(e.campos);
      edicao.definirErroGeral(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      edicao.definirSalvando(false);
    }
  }

  return (
    <CartaoEditavel
      titulo="O que aconteceu"
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        <div className="space-y-3">
          <p className="text-lg leading-snug whitespace-pre-line text-texto">{etapa.exigencia || 'Não informada'}</p>
          {children}
        </div>
      }
      edicao={
        <div className="space-y-4">
          <AreaTexto
            rotulo="Exigência"
            obrigatorio
            caixa="livre"
            linhas={3}
            maxCaracteres={500}
            disabled={edicao.salvando}
            valor={rascunho.exigencia}
            aoMudar={(exigencia) => {
              edicao.atualizar((r) => ({ ...r, exigencia }));
              edicao.limparErro('exigencia');
            }}
            erro={edicao.erros.exigencia}
          />
          <Campo
            rotulo="Data da notificação"
            obrigatorio
            tipo="data"
            max={hoje}
            disabled={edicao.salvando}
            valor={rascunho.notificadoEm}
            aoMudar={(notificadoEm) => {
              edicao.atualizar((r) => ({ ...r, notificadoEm }));
              edicao.limparErro('notificado_em');
            }}
            erro={edicao.erros.notificado_em}
          />
        </div>
      }
    />
  );
}
