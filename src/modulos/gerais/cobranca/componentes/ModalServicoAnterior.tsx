import { useMemo, useState } from 'react';
import { Botao, Campo, converterMoedaBrl, formatarMoedaBrl, Modal, Selecao, TabelaLivre, useAviso } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { ROTULO_FORMA, servicoCobrancaApi, type FichaCobranca, type ServicoCobranca } from '../servicos/servicoCobrancaApi';
import {
  mascararBienio,
  mudarPagas,
  mudarPrimeiroVencimento,
  mudarQuantidade,
  mudarVencimento,
  PARCELA_VAZIA,
  type ParcelaEditavel,
} from '../servicos/parcelasServico';

const FORMAS = Object.entries(ROTULO_FORMA).map(([valor, rotulo]) => ({ valor, rotulo }));
const CLASSIFICACOES = [
  { valor: 'metade', rotulo: 'Metade' },
  { valor: 'manutencao', rotulo: 'Aditivo/Manutenção' },
];

/** Um serviço de antes do sistema, ou mais parcelas de um que já existe, com o que foi pago e o que está em aberto. */
export function ModalServicoAnterior({
  ficha,
  servico,
  aoFechar,
  aoSalvar,
}: {
  ficha: FichaCobranca;
  /** nulo: serviço novo */
  servico: ServicoCobranca | null;
  aoFechar: () => void;
  aoSalvar: (ficha: FichaCobranca) => void;
}) {
  const { notificar } = useAviso();
  const [modulo, definirModulo] = useState(ficha.opcoesServico.length === 1 ? ficha.opcoesServico[0].modulo : '');
  const [bienio, definirBienio] = useState('');
  const [classificacao, definirClassificacao] = useState('');
  const [opcao, definirOpcao] = useState('');
  const [quantidade, definirQuantidade] = useState('1');
  const [pagas, definirPagas] = useState('0');
  const [parcelas, definirParcelas] = useState<ParcelaEditavel[]>([PARCELA_VAZIA]);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  const escolhido = ficha.opcoesServico.find((m) => m.modulo === modulo);
  const limpar = (...chaves: string[]) =>
    definirErros((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !chaves.some((c) => k === c || k.startsWith(`${c}.`)))));
  const mudar = (n: number, m: Partial<ParcelaEditavel>) => {
    definirParcelas((l) => l.map((p, i) => (i === n ? { ...p, ...m } : p)));
    Object.keys(m).forEach((k) => limpar(`parcelas.${n}.${k === 'pagoEm' ? 'pago_em' : k}`));
  };
  const totais = useMemo(() => {
    const soma = (l: ParcelaEditavel[]) => l.reduce((a, p) => a + (converterMoedaBrl(p.valor) ?? 0), 0);
    return { total: soma(parcelas), pago: soma(parcelas.filter((p) => p.pagoEm)) };
  }, [parcelas]);

  async function salvar() {
    definirSalvando(true);
    definirErros({});
    const lista = parcelas.map((p) => ({
      valor: converterMoedaBrl(p.valor),
      vencimento: p.vencimento,
      ...(p.pagoEm ? { pago_em: p.pagoEm, forma: p.forma } : {}),
    }));
    try {
      const nova = servico
        ? await servicoCobrancaApi.incluirParcelas(ficha.cliente.id, servico.id, lista)
        : await servicoCobrancaApi.registrarServico(ficha.cliente.id, {
            modulo,
            ...(modulo === 'defeso' ? { bienio, classificacao } : { servico: opcao }),
            parcelas: lista,
          });
      notificar({ tom: 'sucesso', titulo: servico ? 'Parcelas incluídas' : 'Serviço cadastrado' });
      aoSalvar(nova);
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={() => !salvando && aoFechar()}
      titulo={servico ? `Parcelas · ${servico.titulo}` : 'Novo serviço'}
      tamanho="lg"
      rodape={
        <>
          <Botao variante="secundaria" disabled={salvando} onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao icone="check" carregando={salvando} onClick={() => void salvar()}>
            {servico ? 'Incluir parcelas' : 'Cadastrar serviço'}
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        {!servico && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Selecao
              rotulo="Módulo"
              obrigatorio
              placeholder="Selecione"
              valor={modulo}
              aoMudar={(v) => {
                definirModulo(v);
                definirOpcao('');
                limpar('modulo', 'servico', 'bienio', 'classificacao');
              }}
              opcoes={ficha.opcoesServico.map((m) => ({ valor: m.modulo, rotulo: m.nome }))}
              erro={erros.modulo}
            />
            {modulo === 'defeso' && (
              <>
                <Campo
                  rotulo="Biênio"
                  obrigatorio
                  inputMode="numeric"
                  placeholder="0000-0000"
                  valor={bienio}
                  aoMudar={(v) => {
                    definirBienio(mascararBienio(v));
                    limpar('bienio');
                  }}
                  erro={erros.bienio}
                />
                <Selecao
                  rotulo="Classificação"
                  obrigatorio
                  placeholder="Selecione"
                  valor={classificacao}
                  aoMudar={(v) => {
                    definirClassificacao(v);
                    limpar('classificacao');
                  }}
                  opcoes={CLASSIFICACOES}
                  erro={erros.classificacao}
                />
              </>
            )}
            {escolhido && modulo !== 'defeso' && (
              <div className="sm:col-span-2">
                <Selecao
                  rotulo="Serviço"
                  obrigatorio
                  placeholder="Selecione"
                  valor={opcao}
                  aoMudar={(v) => {
                    definirOpcao(v);
                    limpar('servico');
                  }}
                  opcoes={escolhido.opcoes.map((o) => ({ valor: o.id, rotulo: o.rotulo }))}
                  erro={erros.servico}
                />
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo
            rotulo="Parcelas"
            tipo="numero"
            min={1}
            max={60}
            valor={quantidade}
            aoMudar={(v) => {
              definirQuantidade(v);
              const n = Number(v);
              if (Number.isInteger(n) && n >= 1 && n <= 60) {
                definirParcelas((l) => mudarQuantidade(l, n));
                definirErros({});
              }
            }}
            erro={erros.parcelas}
          />
          <Campo
            rotulo="Valor de cada"
            tipo="moeda"
            valor={parcelas.every((p) => p.valor === parcelas[0].valor) ? parcelas[0].valor : ''}
            aoMudar={(v) => {
              definirParcelas((l) => l.map((p) => ({ ...p, valor: v })));
              definirErros((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.endsWith('.valor'))));
            }}
          />
          <Campo
            rotulo="Primeiro vencimento"
            tipo="data"
            valor={parcelas[0].vencimento}
            aoMudar={(v) => {
              definirParcelas((l) => mudarPrimeiroVencimento(l, v));
              definirErros((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.endsWith('.vencimento'))));
            }}
          />
          <Campo
            rotulo="Já pagas"
            tipo="numero"
            min={0}
            max={parcelas.length}
            valor={pagas}
            aoMudar={(v) => {
              definirPagas(v);
              const n = Number(v);
              if (v !== '' && Number.isInteger(n) && n >= 0) definirParcelas((l) => mudarPagas(l, n));
            }}
          />
        </div>

        <TabelaLivre className="min-w-[36rem] [&_td]:px-1.5! [&_th]:px-1.5!">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Valor</th>
              <th>Vencimento</th>
              <th>Pago em</th>
              <th>Forma</th>
            </tr>
          </thead>
          <tbody>
            {parcelas.map((p, n) => {
              const erro = (campo: string) => erros[`parcelas.${n}.${campo}`];
              return (
                <tr key={n} className="align-top">
                  <td className="pt-4 tabular-nums text-texto-suave">{n + 1}</td>
                  <td>
                    <Campo className="min-w-28" aria-label={`Valor da parcela ${n + 1}`} tipo="moeda" valor={p.valor} aoMudar={(v) => mudar(n, { valor: v })} erro={erro('valor')} />
                  </td>
                  <td>
                    <Campo
                      aria-label={`Vencimento da parcela ${n + 1}`}
                      tipo="data"
                      valor={p.vencimento}
                      aoMudar={(v) => mudar(n, mudarVencimento(p, v))}
                      erro={erro('vencimento')}
                    />
                  </td>
                  <td>
                    <Campo
                      aria-label={`Pagamento da parcela ${n + 1}`}
                      tipo="data"
                      valor={p.pagoEm}
                      aoMudar={(v) => mudar(n, { pagoEm: v })}
                      erro={erro('pago_em')}
                    />
                  </td>
                  <td className="min-w-28">
                    {p.pagoEm && (
                      <Selecao
                        aria-label={`Forma da parcela ${n + 1}`}
                        valor={p.forma}
                        aoMudar={(v) => mudar(n, { forma: v })}
                        opcoes={FORMAS}
                        erro={erro('forma')}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TabelaLivre>

        <dl className="grid grid-cols-3 gap-3 text-sm">
          {[
            ['Total', totais.total],
            ['Pago', totais.pago],
            ['Em aberto', totais.total - totais.pago],
          ].map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt className="text-xs text-texto-suave">{rotulo}</dt>
              <dd className="font-semibold tabular-nums text-texto">{formatarMoedaBrl(Number(valor))}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
