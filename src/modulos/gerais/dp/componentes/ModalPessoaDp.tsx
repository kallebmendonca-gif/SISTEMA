import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  Caixa,
  Campo,
  formatarDataBr,
  formatarMoedaBrl,
  Modal,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { diasEntre, SITUACAO_FERIAS, TIPO_OCORRENCIA } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { ConfiguracaoDp, OcorrenciaDp, PayloadOcorrencia, PessoaDp } from '../tipos';

type Modo = 'ver' | 'beneficios' | 'registrar' | { excluir: OcorrenciaDp };
const VAZIO: PayloadOcorrencia = { tipo: 'ferias', motivo: '', inicio: '', fim: '', observacao: '' };

/** a pessoa no DP: benefícios, períodos de férias, férias e afastamentos */
export function ModalPessoaDp({
  pessoa: p,
  configuracao: cfg,
  podeEditar,
  aoFechar,
  aoMudar,
}: {
  pessoa: PessoaDp | null;
  configuracao: ConfiguracaoDp;
  podeEditar: boolean;
  aoFechar: () => void;
  aoMudar: (p: PessoaDp) => void;
}) {
  const { notificar } = useAviso();
  const { irPara } = useNavegacao();
  const [modo, definirModo] = useState<Modo>('ver');
  const [beneficios, definirBeneficios] = useState<string[]>([]);
  const [r, definirR] = useState<PayloadOcorrencia>(VAZIO);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    definirModo('ver');
    definirErros({});
  }, [p?.id]);

  async function executar(fn: () => Promise<PessoaDp>, aviso: string) {
    definirSalvando(true);
    definirErros({});
    try {
      aoMudar(await fn());
      notificar({ tom: 'sucesso', titulo: aviso });
      definirModo('ver');
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const mudar = (k: keyof PayloadOcorrencia, v: string) => {
    definirR((x) => ({ ...x, [k]: v }));
    definirErros((e) => ({ ...e, [k]: '' }));
  };
  // o benefício desativado só aparece para quem já recebe
  const opcoesBeneficios = cfg.beneficios.filter((b) => b.id && (b.ativo || p?.beneficios.includes(b.id)));
  const rotuloBeneficio = (id: string) => cfg.beneficios.find((b) => b.id === id)?.rotulo ?? id;
  const descontoBeneficio = (id: string) => {
    const b = cfg.beneficios.find((x) => x.id === id);
    if (!b) return '';
    return b.descontoTipo === 'percentual' ? `${String(b.desconto).replace('.', ',')}% do salário` : formatarMoedaBrl(b.desconto);
  };

  const titulo =
    modo === 'beneficios' ? 'Benefícios' : modo === 'registrar' ? 'Registrar férias ou afastamento' : typeof modo === 'object' ? 'Excluir' : (p?.nome ?? '');

  const rodape = !p ? undefined : modo === 'ver' ? (
    podeEditar && !p.desligamento ? (
      <>
        {cfg.beneficios.length > 0 && (
          <Botao
            variante="secundaria"
            onClick={() => {
              definirBeneficios(p.beneficios);
              definirModo('beneficios');
            }}
          >
            Benefícios
          </Botao>
        )}
        <Botao
          icone="calendar"
          onClick={() => {
            definirR(VAZIO);
            definirErros({});
            definirModo('registrar');
          }}
        >
          Registrar
        </Botao>
      </>
    ) : undefined
  ) : (
    <>
      <Botao variante="secundaria" disabled={salvando} onClick={() => definirModo('ver')}>
        Cancelar
      </Botao>
      {modo === 'beneficios' ? (
        <Botao carregando={salvando} onClick={() => void executar(() => servicoDpApi.salvarBeneficios(p.id, beneficios), 'Benefícios salvos')}>
          Salvar
        </Botao>
      ) : modo === 'registrar' ? (
        <Botao carregando={salvando} onClick={() => void executar(() => servicoDpApi.registrarOcorrencia(p.id, r), 'Registrado')}>
          Registrar
        </Botao>
      ) : (
        <Botao
          variante="perigo"
          carregando={salvando}
          onClick={() => void executar(() => servicoDpApi.excluirOcorrencia(modo.excluir.id), 'Excluído')}
        >
          Excluir
        </Botao>
      )}
    </>
  );

  return (
    <Modal aberto={Boolean(p)} aoFechar={aoFechar} titulo={titulo} descricao={modo === 'ver' ? (p?.cargo ?? undefined) : p?.nome} tamanho="lg" rodape={rodape}>
      {p &&
        (modo === 'beneficios' ? (
          <div className="space-y-3">
            {opcoesBeneficios.map((b) => (
              <Caixa
                key={b.id}
                rotulo={b.rotulo}
                descricao={descontoBeneficio(b.id!)}
                marcado={beneficios.includes(b.id!)}
                desabilitado={salvando}
                aoMudar={(v) => definirBeneficios((l) => (v ? [...l, b.id!] : l.filter((x) => x !== b.id)))}
              />
            ))}
          </div>
        ) : modo === 'registrar' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Selecao
                rotulo="Tipo"
                valor={r.tipo}
                aoMudar={(v) => mudar('tipo', v)}
                opcoes={[
                  { valor: 'ferias', rotulo: 'Férias' },
                  { valor: 'afastamento', rotulo: 'Afastamento' },
                ]}
                erro={erros.tipo}
              />
              {r.tipo === 'afastamento' ? (
                <Campo rotulo="Motivo" obrigatorio maxCaracteres={120} valor={r.motivo} aoMudar={(v) => mudar('motivo', v)} erro={erros.motivo} />
              ) : (
                <div />
              )}
              <Campo rotulo="Início" tipo="data" obrigatorio valor={r.inicio} aoMudar={(v) => mudar('inicio', v)} erro={erros.inicio} />
              <Campo rotulo="Fim" tipo="data" obrigatorio valor={r.fim} aoMudar={(v) => mudar('fim', v)} erro={erros.fim} />
            </div>
            <AreaTexto
              rotulo="Observação"
              caixa="livre"
              linhas={2}
              maxCaracteres={1000}
              valor={r.observacao}
              aoMudar={(v) => mudar('observacao', v)}
              erro={erros.observacao}
            />
          </div>
        ) : typeof modo === 'object' ? (
          <p className="text-sm">
            {TIPO_OCORRENCIA[modo.excluir.tipo]} · {formatarDataBr(modo.excluir.inicio)} a {formatarDataBr(modo.excluir.fim)}
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p>
                <span className="text-texto-suave">Admissão: </span>
                <span className="tabular-nums">{formatarDataBr(p.admissao)}</span>
                {p.desligamento && (
                  <>
                    <span className="text-texto-suave"> · Desligamento: </span>
                    <span className="tabular-nums">{formatarDataBr(p.desligamento)}</span>
                  </>
                )}
              </p>
              <Botao variante="fantasma" tamanho="sm" icone="external-link" onClick={() => irPara(`/rh/equipe/${p.id}`)}>
                Ficha no RH
              </Botao>
            </div>

            {cfg.beneficios.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Benefícios</p>
                {p.beneficios.length ? (
                  <ul className="space-y-1 text-sm">
                    {p.beneficios.map((id) => (
                      <li key={id} className="flex justify-between gap-3">
                        <span>{rotuloBeneficio(id)}</span>
                        <span className="text-texto-suave">{descontoBeneficio(id)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-texto-suave">Nenhum</p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Períodos de férias</p>
              <ul className="space-y-1.5">
                {p.periodos.map((x) => (
                  <li key={x.inicio} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm">
                    <span className="tabular-nums">
                      {formatarDataBr(x.inicio)} a {formatarDataBr(x.fim)}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs tabular-nums text-texto-suave">
                        {x.gozados}/30 dias · limite {formatarDataBr(x.limite)}
                      </span>
                      <Selo tom={SITUACAO_FERIAS[x.situacao].tom} semIcone>
                        {SITUACAO_FERIAS[x.situacao].rotulo}
                      </Selo>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Férias e afastamentos</p>
              {p.ocorrencias.length ? (
                <ul className="space-y-1.5">
                  {p.ocorrencias.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm">
                      <div>
                        <p className="font-medium">
                          {TIPO_OCORRENCIA[o.tipo]}
                          {o.motivo && <span className="font-normal text-texto-suave"> · {o.motivo}</span>}
                        </p>
                        <p className="text-xs tabular-nums text-texto-suave">
                          {formatarDataBr(o.inicio)} a {formatarDataBr(o.fim)} · {diasEntre(o.inicio, o.fim)} dias
                        </p>
                        {o.observacao && <p className="mt-1 whitespace-pre-line text-xs">{o.observacao}</p>}
                      </div>
                      {podeEditar && (
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          apenasIcone
                          aria-label={`Excluir ${TIPO_OCORRENCIA[o.tipo]} de ${formatarDataBr(o.inicio)}`}
                          onClick={() => definirModo({ excluir: o })}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-texto-suave">Nenhum registro</p>
              )}
            </div>
          </div>
        ))}
    </Modal>
  );
}
