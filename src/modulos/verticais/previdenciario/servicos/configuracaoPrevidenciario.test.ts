import test from 'node:test';
import assert from 'node:assert/strict';
import {
  configuracaoPrevAlterada,
  mapearConfiguracaoPrev,
  montarPayloadConfiguracaoPrev,
  validarConfiguracaoPrev,
  type ConfiguracaoPrevEditavel,
} from './configuracaoPrevidenciario';
import {
  contarAtivos,
  formatarContagemAtivos,
  ordenarInativosNoFim,
} from '../../../../design-system/utilitarios/listaEditavel';

test('ordenarInativosNoFim move inativos para o fim preservando ordem relativa', () => {
  const lista = [
    { id: '1', ativo: false },
    { id: '2', ativo: true },
    { id: '3', ativo: false },
    { id: '4', ativo: true },
  ];
  assert.deepEqual(
    ordenarInativosNoFim(lista).map((x) => x.id),
    ['2', '4', '1', '3'],
  );
});

test('mapearConfiguracaoPrev mapeia em_uso para emUso e ordena inativos no fim', () => {
  const res = mapearConfiguracaoPrev({
    beneficios: [
      { id: 'b1', rotulo: 'Auxílio Inativo', ativo: false, em_uso: true },
      { id: 'b2', rotulo: 'Aposentadoria Rural', ativo: true, em_uso: false },
    ],
    categorias: [{ id: 'c1', rotulo: 'Segurado Especial', ativo: true, em_uso: true }],
    provas: [{ id: 'p1', rotulo: 'Carteira de Pescador', ativo: true, em_uso: true }],
  });

  assert.equal(res.beneficios[0].id, 'b2');
  assert.equal(res.beneficios[0].emUso, false);
  assert.equal(res.beneficios[1].id, 'b1');
  assert.equal(res.beneficios[1].emUso, true);
  assert.equal(contarAtivos(res.beneficios), 1);
  assert.equal(formatarContagemAtivos(1, 'm'), '1 ativo');
  assert.equal(formatarContagemAtivos(3, 'f'), '3 ativas');
});

test('montarPayloadConfiguracaoPrev omite em_uso e omite id em itens novos', () => {
  const cfg: ConfiguracaoPrevEditavel = {
    prazoRequerimentoHoras: '24', prazoExigenciaDias: '30',
    beneficios: [
      { chave: 'b1', id: 'aposentadoria', rotulo: ' Aposentadoria ', ativo: true, emUso: true },
      { chave: 'n1', rotulo: ' Novo Benefício ', ativo: true, emUso: false },
    ],
    categorias: [],
    provas: [
      { chave: 'p1', id: 'rgp', rotulo: 'RGP', ativo: false, emUso: true },
      { chave: 'p2', rotulo: 'Declaração', ativo: true, emUso: false },
    ],
  };

  const payload = montarPayloadConfiguracaoPrev(cfg);
  assert.deepEqual(payload.beneficios, [
    { id: 'aposentadoria', rotulo: 'Aposentadoria', ativo: true },
    { rotulo: 'Novo Benefício', ativo: true },
  ]);
  assert.equal('id' in payload.beneficios[1], false);
  assert.equal('em_uso' in payload.beneficios[0], false);
  assert.deepEqual(payload.provas, [
    { rotulo: 'Declaração', ativo: true },
    { id: 'rgp', rotulo: 'RGP', ativo: false },
  ]);
});

test('validarConfiguracaoPrev detecta vazio, limite de 80 caracteres e duplicados', () => {
  const cfg: ConfiguracaoPrevEditavel = {
    prazoRequerimentoHoras: '24', prazoExigenciaDias: '30',
    beneficios: [
      { chave: '1', rotulo: '', ativo: true, emUso: false },
      { chave: '2', rotulo: 'A'.repeat(81), ativo: true, emUso: false },
    ],
    categorias: [
      { chave: '3', rotulo: 'Rural', ativo: true, emUso: false },
      { chave: '4', rotulo: 'rural', ativo: true, emUso: false },
    ],
    provas: [{ chave: '5', rotulo: 'RGP', ativo: true, emUso: false }],
  };

  const erros = validarConfiguracaoPrev(cfg);
  assert.ok(erros['beneficios.0.rotulo']);
  assert.ok(erros['beneficios.1.rotulo']);
  assert.ok(erros['categorias.1.rotulo']);
  assert.equal(erros['provas.0.rotulo'], undefined);
});

test('configuracaoPrevAlterada compara payloads reais ignorando chaves locais', () => {
  const base: ConfiguracaoPrevEditavel = {
    prazoRequerimentoHoras: '24', prazoExigenciaDias: '30',
    beneficios: [{ chave: 'a', id: 'b1', rotulo: 'B1', ativo: true, emUso: false }],
    categorias: [],
    provas: [],
  };
  const igual: ConfiguracaoPrevEditavel = {
    prazoRequerimentoHoras: '24', prazoExigenciaDias: '30',
    beneficios: [{ chave: 'outra', id: 'b1', rotulo: 'B1', ativo: true, emUso: false }],
    categorias: [],
    provas: [],
  };
  const alterado: ConfiguracaoPrevEditavel = {
    prazoRequerimentoHoras: '24', prazoExigenciaDias: '30',
    beneficios: [{ chave: 'a', id: 'b1', rotulo: 'B1 editado', ativo: true, emUso: false }],
    categorias: [],
    provas: [],
  };

  assert.equal(configuracaoPrevAlterada(base, igual), false);
  assert.equal(configuracaoPrevAlterada(base, alterado), true);
});
