import { useEffect, useRef, useState } from 'react';
import { Botao, BotaoLink, Campo, formatarDataBr, formatarMoedaBrl, Modal, Selecao, Bloco } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { ROTULO_TIPO_BOLETO, servicoCobrancaApi, type BoletoDeFora, type FichaCobranca, type TipoBoleto } from '../servicos/servicoCobrancaApi';

export interface TituloAGerar {
  tituloId: string;
  clienteNome: string;
  descricao: string;
  valor: number;
  /** o vencimento sugerido (nulo: quem gera escolhe) */
  vencimento: string | null;
}

/** Os boletos que vão sair, cada um com o seu vencimento já preenchido e editável. */
export function ModalGerarBoletos({
  titulos,
  tipoPadrao,
  aoFechar,
  aoGerar,
  aoLigar,
}: {
  titulos: TituloAGerar[];
  tipoPadrao: TipoBoleto;
  aoFechar: () => void;
  /** quantos saíram, a última ficha devolvida e quantos ficaram com erro (esses continuam no diálogo) */
  aoGerar: (quantos: number, ficha: FichaCobranca | null, faltam: number) => void;
  /** um boleto que já existia no provedor ficou com o título */
  aoLigar: (ficha: FichaCobranca, faltam: number) => void;
}) {
  const [fila, definirFila] = useState(titulos);
  const [datas, definirDatas] = useState<Record<string, string>>(() =>
    Object.fromEntries(titulos.map((t) => [t.tituloId, t.vencimento ?? ''])),
  );
  const [tipo, definirTipo] = useState<TipoBoleto>(tipoPadrao);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [feitos, definirFeitos] = useState<number | null>(null);
  // os boletos abertos no provedor que não saíram daqui: a pessoa usa um deles ou diz que é outra cobrança
  const [deFora, definirDeFora] = useState<Record<string, BoletoDeFora[]>>({});
  const [outras, definirOutras] = useState<Record<string, string[]>>({});
  const [ligando, definirLigando] = useState<string | null>(null);
  const gerando = feitos !== null;
  const emEspera = fila.some((t) => (deFora[t.tituloId] ?? []).length > 0);
  const ativo = useRef(true);
  useEffect(() => {
    ativo.current = true;
    return () => {
      ativo.current = false;
    };
  }, []);

  async function gerar() {
    const semData = Object.fromEntries(
      fila.filter((t) => !datas[t.tituloId]).map((t) => [t.tituloId, 'Informe o vencimento.']),
    );
    definirErros(semData);
    if (Object.keys(semData).length) return;
    const falhas: Record<string, string> = {};
    let ficha: FichaCobranca | null = null;
    let saiu = 0;
    // um por vez: cada boleto é uma cobrança de verdade, e o que falhar fica na lista
    for (const [i, t] of fila.entries()) {
      if (!ativo.current) return;
      definirFeitos(i);
      try {
        ficha = await servicoCobrancaApi.gerarBoleto(t.tituloId, { vencimento: datas[t.tituloId], tipo, outrasCobrancas: outras[t.tituloId] });
        saiu++;
      } catch (e) {
        const achados = e instanceof ErroApi && e.codigo === 'boleto_de_fora' ? (e.dados?.erro as { boletos?: BoletoDeFora[] })?.boletos : null;
        if (achados) definirDeFora((x) => ({ ...x, [t.tituloId]: achados.filter((b) => !outras[t.tituloId]?.includes(b.id)) }));
        falhas[t.tituloId] =
          (e instanceof ErroApi && e.campos?.vencimento) || (e instanceof Error ? e.message : 'Erro ao gerar');
      }
    }
    if (!ativo.current) return;
    definirFila((x) => x.filter((t) => falhas[t.tituloId]));
    definirErros(falhas);
    definirFeitos(null);
    aoGerar(saiu, ficha, Object.keys(falhas).length);
  }

  async function usar(t: TituloAGerar, boleto: BoletoDeFora) {
    definirLigando(boleto.id);
    try {
      const ficha = await servicoCobrancaApi.vincularBoleto(t.tituloId, boleto.id);
      if (!ativo.current) return;
      // o boleto usado sai também das outras parcelas do cliente
      const restam = Object.fromEntries(Object.entries(deFora).map(([k, l]) => [k, l.filter((b) => b.id !== boleto.id)]));
      definirDeFora(restam);
      definirErros((x) => Object.fromEntries(Object.entries(x).filter(([k]) => restam[k]?.length !== 0)));
      definirFila((x) => x.filter((y) => y.tituloId !== t.tituloId));
      aoLigar(ficha, fila.length - 1);
    } catch (e) {
      if (ativo.current) definirErros((x) => ({ ...x, [t.tituloId]: e instanceof Error ? e.message : 'Erro ao usar o boleto' }));
    } finally {
      if (ativo.current) definirLigando(null);
    }
  }

  function eOutra(t: TituloAGerar, boleto: BoletoDeFora) {
    definirOutras((x) => ({ ...x, [t.tituloId]: [...(x[t.tituloId] ?? []), boleto.id] }));
    const restam = (deFora[t.tituloId] ?? []).filter((b) => b.id !== boleto.id);
    definirDeFora((x) => ({ ...x, [t.tituloId]: restam }));
    if (!restam.length) definirErros(({ [t.tituloId]: _, ...x }) => x);
  }

  const total = fila.reduce((s, t) => s + t.valor, 0);
  return (
    <Modal
      aberto
      aoFechar={() => {
        if (!gerando) aoFechar();
      }}
      titulo={fila.length === 1 ? 'Gerar boleto' : 'Gerar boletos'}
      tamanho="lg"
      rodape={
        <>
          <span className="mr-auto text-sm">
            <span className="text-texto-suave">Total </span>
            <span className="font-semibold tabular-nums text-texto">{formatarMoedaBrl(total)}</span>
          </span>
          <Botao icone="check" carregando={gerando} disabled={emEspera || ligando !== null} onClick={() => void gerar()}>
            {feitos !== null
              ? `${feitos + 1} de ${fila.length}`
              : fila.length === 1
                ? 'Gerar boleto'
                : `Gerar ${fila.length} boletos`}
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Selecao
            rotulo="Forma"
            valor={tipo}
            aoMudar={(v) => definirTipo(v as TipoBoleto)}
            disabled={gerando}
            opcoes={Object.entries(ROTULO_TIPO_BOLETO).map(([valor, rotulo]) => ({ valor, rotulo }))}
          />
          {fila.length > 1 && (
            <Campo
              rotulo="Vencimento de todos"
              tipo="data"
              valor={fila.every((t) => datas[t.tituloId] === datas[fila[0].tituloId]) ? datas[fila[0].tituloId] : ''}
              disabled={gerando}
              aoMudar={(v) => v && definirDatas(Object.fromEntries(fila.map((t) => [t.tituloId, v])))}
            />
          )}
        </div>
        <Bloco como="ul" disposicao="lista">
          {fila.map((t) => (
            <li
              key={t.tituloId}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:grid-cols-[1fr_7rem_11rem]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-texto">{t.clienteNome}</p>
                <p className="truncate text-xs text-texto-suave">{t.descricao}</p>
              </div>
              <span className="text-right text-sm font-semibold tabular-nums text-texto">{formatarMoedaBrl(t.valor)}</span>
              <div className="col-span-2 sm:col-span-1">
                <Campo
                  aria-label={`Vencimento: ${t.clienteNome}, ${t.descricao}`}
                  tipo="data"
                  valor={datas[t.tituloId] ?? ''}
                  disabled={gerando}
                  aoMudar={(v) => definirDatas((x) => ({ ...x, [t.tituloId]: v }))}
                  erro={erros[t.tituloId]}
                />
              </div>
              {(deFora[t.tituloId] ?? []).map((b) => (
                <Bloco key={b.id} disposicao="linha" className="col-span-full flex-wrap">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium tabular-nums text-texto">
                      {formatarMoedaBrl(b.valor)}
                      {b.vencimento ? ` · vence ${formatarDataBr(b.vencimento)}` : ''}
                    </p>
                    {b.descricao && <p className="text-xs text-texto-suave">{b.descricao}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {b.link && (
                      <BotaoLink href={b.link} variante="secundaria" tamanho="sm" externo icone="external-link">
                        Abrir
                      </BotaoLink>
                    )}
                    <Botao variante="secundaria" tamanho="sm" disabled={ligando !== null} onClick={() => eOutra(t, b)}>
                      É outra cobrança
                    </Botao>
                    <Botao tamanho="sm" carregando={ligando === b.id} disabled={ligando !== null} onClick={() => void usar(t, b)}>
                      Usar este
                    </Botao>
                  </div>
                </Bloco>
              ))}
            </li>
          ))}
        </Bloco>
      </div>
    </Modal>
  );
}
