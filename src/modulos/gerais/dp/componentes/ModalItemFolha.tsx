import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  converterMoedaBrl,
  formatarMoedaBrl,
  Modal,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { CamposItemFolha } from '../servicos/servicoDpApi';
import type { Folha, ItemFolha, LinhaConta } from '../tipos';

type Rascunho = Record<string, string>;
const MOEDAS = ['salario', 'bonificacao', 'gratificacao', 'outrosProventos', 'outrosDescontos', 'adiantamento', 'inss', 'irrf', 'fgts'] as const;
const numero = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));

function rascunhoDe(i: ItemFolha, f: Folha): Rascunho {
  const r: Rascunho = { faltasDias: String(i.faltasDias), atrasosHoras: String(i.atrasosHoras), avos: String(i.avos ?? 0), observacao: i.observacao };
  for (const k of MOEDAS) r[k] = formatarMoedaBrl(i[k]);
  for (const p of f.ponto.percentuais) r[`he${p}`] = String(i.horasExtras[String(p)] ?? 0);
  return r;
}

/** a conta de uma pessoa na folha; com a folha aberta, Editar muda o que entra */
export function ModalItemFolha({
  folha,
  item,
  podeEditar,
  aoFechar,
  aoMudar,
}: {
  folha: Folha;
  item: ItemFolha | null;
  podeEditar: boolean;
  aoFechar: () => void;
  aoMudar: (f: Folha) => void;
}) {
  const { notificar } = useAviso();
  const [editando, definirEditando] = useState(false);
  const [r, definirR] = useState<Rascunho>({});
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    definirEditando(false);
    definirErros({});
  }, [item?.pessoaId]);

  const mensal = folha.tipo === 'mensal';
  const informados = folha.calculo === 'contabilidade';

  function editar() {
    if (!item) return;
    definirR(rascunhoDe(item, folha));
    definirErros({});
    definirEditando(true);
  }
  const mudar = (k: string, v: string) => {
    definirR((x) => ({ ...x, [k]: v }));
    definirErros((e) => ({ ...e, [k]: '' }));
  };

  async function salvar() {
    if (!item) return;
    const c: CamposItemFolha & Record<string, unknown> = { observacao: r.observacao };
    const moedas: string[] = ['salario', 'outrosProventos', 'outrosDescontos'];
    if (mensal) moedas.push('bonificacao', 'gratificacao');
    if (mensal && folha.adiantamento) moedas.push('adiantamento');
    if (informados) moedas.push('inss', 'irrf', 'fgts');
    for (const k of moedas) c[k] = converterMoedaBrl(r[k]) ?? (r[k].trim() === '' ? 0 : NaN);
    if (mensal) {
      c.faltasDias = numero(r.faltasDias);
      if (folha.ponto.ativo) {
        c.atrasosHoras = numero(r.atrasosHoras);
        c.horasExtras = Object.fromEntries(folha.ponto.percentuais.map((p) => [String(p), numero(r[`he${p}`] || '0')]));
      }
    } else c.avos = numero(r.avos);
    definirSalvando(true);
    definirErros({});
    try {
      aoMudar(await servicoDpApi.salvarItem(folha.id, item.pessoaId, c));
      notificar({ tom: 'sucesso', titulo: 'Folha atualizada' });
      definirEditando(false);
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const moeda = (k: string, rotulo: string) => (
    <Campo key={k} rotulo={rotulo} tipo="moeda" valor={r[k] ?? ''} aoMudar={(v) => mudar(k, v)} erro={erros[k]} disabled={salvando} />
  );
  const num = (k: string, rotulo: string) => (
    <Campo key={k} rotulo={rotulo} tipo="numero" valor={r[k] ?? ''} aoMudar={(v) => mudar(k, v)} erro={erros[k]} disabled={salvando} />
  );

  return (
    <Modal
      aberto={Boolean(item)}
      aoFechar={aoFechar}
      titulo={item?.nome ?? ''}
      descricao={item?.cargo ?? undefined}
      tamanho="lg"
      rodape={
        editando ? (
          <>
            <Botao variante="secundaria" disabled={salvando} onClick={() => definirEditando(false)}>
              Cancelar
            </Botao>
            <Botao carregando={salvando} onClick={() => void salvar()}>
              Salvar
            </Botao>
          </>
        ) : podeEditar ? (
          <Botao variante="secundaria" icone="pencil" onClick={editar}>
            Editar
          </Botao>
        ) : undefined
      }
    >
      {item &&
        (editando ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {moeda('salario', 'Salário')}
              {mensal && moeda('bonificacao', 'Bonificação')}
              {mensal && moeda('gratificacao', 'Gratificação')}
              {moeda('outrosProventos', 'Outros proventos')}
              {!mensal && num('avos', 'Avos')}
              {mensal && num('faltasDias', 'Faltas (dias)')}
              {mensal && folha.ponto.ativo && num('atrasosHoras', 'Atrasos (horas)')}
              {mensal && folha.ponto.ativo && folha.ponto.percentuais.map((p) => num(`he${p}`, `Horas extras ${p}%`))}
              {mensal && folha.adiantamento && moeda('adiantamento', 'Adiantamento')}
              {moeda('outrosDescontos', 'Outros descontos')}
              {informados && moeda('inss', 'INSS')}
              {informados && moeda('irrf', 'IRRF')}
              {informados && moeda('fgts', 'FGTS')}
            </div>
            <AreaTexto
              rotulo="Observação"
              caixa="livre"
              linhas={2}
              maxCaracteres={1000}
              valor={r.observacao ?? ''}
              aoMudar={(v) => mudar('observacao', v)}
              erro={erros.observacao}
            />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <ListaConta titulo="Proventos" linhas={item.proventos} total={item.totalProventos} />
              <ListaConta titulo="Descontos" linhas={item.descontos} total={item.totalDescontos} />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-3 rounded-lg border border-borda px-4 py-3">
              <span className="text-sm font-semibold">Líquido</span>
              <span className="text-lg font-semibold tabular-nums">{formatarMoedaBrl(item.liquido)}</span>
            </div>
            <p className="text-sm">
              <span className="text-texto-suave">FGTS: </span>
              <span className="tabular-nums">{formatarMoedaBrl(item.fgts)}</span>
            </p>
            {item.observacao && <p className="whitespace-pre-line text-sm">{item.observacao}</p>}
          </div>
        ))}
    </Modal>
  );
}

function ListaConta({ titulo, linhas, total }: { titulo: string; linhas: LinhaConta[]; total: number }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">{titulo}</p>
      <ul className="space-y-1 text-sm">
        {linhas.length === 0 ? (
          <li className="text-texto-suave">—</li>
        ) : (
          linhas.map((l) => (
            <li key={l.rotulo} className="flex justify-between gap-3">
              <span>{l.rotulo}</span>
              <span className="tabular-nums">{formatarMoedaBrl(l.valor)}</span>
            </li>
          ))
        )}
        <li className="flex justify-between gap-3 border-t border-borda pt-1 font-medium">
          <span>Total</span>
          <span className="tabular-nums">{formatarMoedaBrl(total)}</span>
        </li>
      </ul>
    </div>
  );
}
