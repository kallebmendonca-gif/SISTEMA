/* Comissões no demo: a configuração (regras, faixas da meta, datas e cancelamento), em memória. */
import { CARGOS, CONFIG_ESCRITORIO } from '../base';
import { falhar, rota } from '../servidor';

type Regra = { cargo_id: string; produto: string | null; gatilho: string; tipo: string; valor: number; ativo: boolean };
type Meta = { cargo_id: string; base: string; meta: number | null; faixas: Array<{ percentual: number; valor: number }>; so_com_faixa: boolean };

const FAIXAS = [70, 80, 90, 100].map((p) => ({ percentual: p, valor: p / 10 }));
let regras: Regra[] = [
  { cargo_id: 'cargo-closer', produto: null, gatilho: 'assinatura', tipo: 'valor', valor: 10, ativo: true },
  { cargo_id: 'cargo-closer', produto: null, gatilho: 'pasta_fechada', tipo: 'valor', valor: 10, ativo: true },
];
let metas: Meta[] = [{ cargo_id: 'cargo-closer', base: 'produtos_proprios', meta: null, faixas: FAIXAS, so_com_faixa: false }];
let config = { dia_fechamento: 0, dia_pagamento: 10, cancelamento_desconta: true, cancelamento_meta: true };

const produtos = () => ((CONFIG_ESCRITORIO.closer as { produtos?: Array<{ id: string; nome: string; valor: number; ativo: boolean }> }).produtos ?? []);
const cargos = () => CARGOS.filter((c) => !('sistema' in c && c.sistema)).map((c) => ({ id: c.id, nome: c.nome, ativo: c.ativo }));
const atual = () => ({ regras, metas, config });

export const rotasComissoes = [
  rota('GET', '/comissoes/configuracao', () => ({
    ...atual(),
    cargos: cargos(),
    produtos: produtos().map((p) => ({ id: p.id, nome: p.nome, valor: p.valor, ativo: p.ativo })),
  })),
  rota('PUT', '/comissoes/configuracao', ({ corpo }) => {
    const ids = new Set(cargos().map((c) => c.id));
    const prods = new Set(produtos().map((p) => p.id));
    const erros: Record<string, string> = {};
    const novas: Regra[] = (Array.isArray(corpo?.regras) ? corpo.regras : []).map((r: any, n: number) => {
      const tipo = r?.tipo === 'percentual' ? 'percentual' : 'valor';
      const valor = Math.round(Number(r?.valor) * 100) / 100;
      if (!ids.has(r?.cargo_id)) erros[`regras.${n}.cargo_id`] = 'Escolha o cargo.';
      if (r?.produto && !prods.has(r.produto)) erros[`regras.${n}.produto`] = 'Escolha o produto.';
      if (!['assinatura', 'pasta_fechada', 'validacao'].includes(r?.gatilho)) erros[`regras.${n}.gatilho`] = 'Escolha o momento.';
      if (!(valor > 0 && valor <= (tipo === 'percentual' ? 100 : 1_000_000))) erros[`regras.${n}.valor`] = 'Informe o valor.';
      return { cargo_id: r?.cargo_id, produto: r?.produto || null, gatilho: r?.gatilho, tipo, valor, ativo: r?.ativo !== false };
    });
    const vistas = new Set<string>();
    novas.forEach((r, n) => {
      const k = `${r.cargo_id}|${r.produto ?? ''}|${r.gatilho}`;
      if (vistas.has(k)) erros[`regras.${n}.gatilho`] = 'Regra repetida.';
      vistas.add(k);
    });
    const cargosMeta = new Set<string>();
    const novasMetas: Meta[] = (Array.isArray(corpo?.metas) ? corpo.metas : []).map((m: any, n: number) => {
      if (!ids.has(m?.cargo_id)) erros[`metas.${n}.cargo_id`] = 'Escolha o cargo.';
      else if (cargosMeta.has(m.cargo_id)) erros[`metas.${n}.cargo_id`] = 'Cargo repetido.';
      cargosMeta.add(m?.cargo_id);
      const meta = m?.base === 'produtos_proprios' ? null : Number(m?.meta);
      if (meta !== null && !(Number.isInteger(meta) && meta >= 1)) erros[`metas.${n}.meta`] = 'De 1 a 100.000.';
      return { cargo_id: m?.cargo_id, base: m?.base, meta, faixas: m?.faixas ?? [], so_com_faixa: m?.so_com_faixa === true };
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    regras = novas;
    metas = novasMetas;
    config = { ...config, ...(corpo?.config ?? {}) };
    return atual();
  }),
];
