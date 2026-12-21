import { useEffect, useMemo, useState } from 'react';
import { AreaTexto, Botao, Caixa, Campo, Modal } from '../../../../design-system';
import { converterMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { formatarNumeroParaCampoMoeda } from '../../rh/servicos/regrasEquipe';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  LIMITE_OBSERVACAO_RECURSO,
  filtrarCriteriosExibicao,
  validarQuebraRecurso,
} from '../servicos/codigosRecursos';
import type { CriterioQuebraConfig, QuebraRecurso } from '../tipos';

export interface PropriedadesModalQuebraContrato {
  aberto: boolean;
  aoFechar: () => void;
  criteriosConfig: CriterioQuebraConfig[];
  quebraAtual: QuebraRecurso | null;
  aoSalvar: (dados: { criterios: string[]; observacao: string; valor: number | null }) => Promise<void>;
}

export function ModalQuebraContrato({
  aberto,
  aoFechar,
  criteriosConfig,
  quebraAtual,
  aoSalvar,
}: PropriedadesModalQuebraContrato) {
  const [criterios, definirCriterios] = useState<string[]>([]);
  const [observacao, definirObservacao] = useState('');
  const [valor, definirValor] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirCriterios(quebraAtual ? [...quebraAtual.criterios] : []);
    definirObservacao(quebraAtual?.observacao ?? '');
    definirValor(quebraAtual?.valor ? formatarNumeroParaCampoMoeda(quebraAtual.valor) : '');
    definirErros({});
    definirErroGeral(null);
  }, [aberto, quebraAtual]);

  const criteriosVisiveis = useMemo(
    () => filtrarCriteriosExibicao(criteriosConfig, criterios),
    [criteriosConfig, criterios],
  );

  function alternarCriterio(id: string, marcado: boolean) {
    definirCriterios((atual) =>
      marcado ? [...atual, id] : atual.filter((item) => item !== id),
    );
    definirErroGeral(null);
    definirErros((a) => {
      const { criterios: _ignorado, ...resto } = a;
      return resto;
    });
  }

  async function confirmar() {
    const errosLocais = validarQuebraRecurso({ criterios, observacao });
    if (Object.keys(errosLocais).length > 0) {
      definirErros(errosLocais);
      return;
    }

    definirSalvando(true);
    definirErroGeral(null);
    try {
      await aoSalvar({ criterios, observacao: observacao.trim(), valor: valor.trim() ? converterMoedaBrl(valor) : null });
      aoFechar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) {
        definirErros(e.campos);
      } else {
        definirErroGeral(
          e instanceof Error ? e.message : 'Erro ao registrar quebra de contrato',
        );
      }
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={salvando ? () => {} : aoFechar}
      titulo={
        quebraAtual
          ? 'Editar quebra de contrato'
          : 'Registrar quebra de contrato'
      }
      tamanho="md"
      rodape={
        <>
          <Botao variante="secundaria" disabled={salvando} onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            carregando={salvando}
            disabled={salvando}
            onClick={() => void confirmar()}
          >
            Salvar
          </Botao>
        </>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium text-texto">
            Critérios <span className="text-perigo">*</span>
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {criteriosVisiveis.map((c) => (
              <Caixa
                key={c.id}
                rotulo={c.rotulo}
                marcado={criterios.includes(c.id)}
                desabilitado={salvando}
                aoMudar={(marcado) => alternarCriterio(c.id, marcado)}
              />
            ))}
          </div>
          {erros.criterios && (
            <p className="text-xs font-medium text-perigo">{erros.criterios}</p>
          )}
        </div>

        <AreaTexto
          rotulo="Observação"
          obrigatorio
          caixa="livre"
          linhas={4}
          maxCaracteres={LIMITE_OBSERVACAO_RECURSO}
          disabled={salvando}
          valor={observacao}
          aoMudar={(v) => {
            definirObservacao(v);
            definirErroGeral(null);
            definirErros((a) => {
              const { 'quebra.observacao': _q, observacao: _o, ...resto } = a;
              return resto;
            });
          }}
          erro={erros.observacao ?? erros['quebra.observacao']}
        />

        <Campo
          rotulo="Valor da quebra"
          tipo="moeda"
          className="sm:w-48"
          disabled={salvando}
          valor={valor}
          aoMudar={(v) => {
            definirValor(v);
            definirErros(({ valor: _v, ...resto }) => resto);
          }}
          erro={erros.valor}
        />

        {erroGeral && (
          <p
            role="alert"
            className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
          >
            {erroGeral}
          </p>
        )}
      </div>
    </Modal>
  );
}
