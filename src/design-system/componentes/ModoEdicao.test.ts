import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProvedorAviso } from './Aviso';
import { ProvedorModoEdicao } from './ModoEdicao';
import {
  atualizarRascunhoEstado,
  cancelarEdicaoEstado,
  concluirEdicaoEstado,
  criarEstadoModoEdicao,
  falharEdicaoEstado,
  iniciarEdicaoEstado,
  iniciarSalvamentoEstado,
  rascunhoMudou,
  sincronizarSalvoEstado,
} from '../utilitarios/estadoModoEdicao';
import { CartaoNotificacoesJudicial } from '../../modulos/gerais/judicial/componentes/CartaoNotificacoesJudicial';
import { VisaoConfiguracaoPrevidenciario } from '../../modulos/verticais/previdenciario/telas/TelaConfiguracaoPrevidenciario';
import { VisaoConfiguracaoCobranca } from '../../modulos/gerais/cobranca/telas/TelaConfiguracaoCobranca';

function renderizarComProvedores(elemento: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(
      ProvedorAviso,
      null,
      createElement(ProvedorModoEdicao, null, elemento),
    ),
  );
}

describe('estadoModoEdicao (máquina de estados)', () => {
  it('editar → alterar → cancelar volta exatamente ao valor salvo', () => {
    const salvo = { nome: 'JOÃO', tags: ['a', 'b'] };
    let estado = criarEstadoModoEdicao(salvo);

    assert.equal(estado.editando, false);
    assert.equal(rascunhoMudou(estado), false);

    estado = iniciarEdicaoEstado(estado);
    assert.equal(estado.editando, true);
    assert.equal(rascunhoMudou(estado), false);

    estado = atualizarRascunhoEstado(estado, {
      nome: 'MARIA',
      tags: ['a', 'c'],
    });
    assert.equal(rascunhoMudou(estado), true);
    assert.equal(estado.rascunho.nome, 'MARIA');

    estado = cancelarEdicaoEstado(estado);
    assert.equal(estado.editando, false);
    assert.deepEqual(estado.rascunho, salvo);
    assert.equal(rascunhoMudou(estado), false);
    assert.deepEqual(estado.erros, {});
    assert.equal(estado.erroGeral, null);
  });

  it('salvar com erro mantém em edição, preserva rascunho e exibe erros por campo', () => {
    const salvo = { prazo: '48', multa: '2,0' };
    let estado = iniciarEdicaoEstado(criarEstadoModoEdicao(salvo));
    estado = atualizarRascunhoEstado(estado, { prazo: '0', multa: '2,0' });
    estado = iniciarSalvamentoEstado(estado);
    assert.equal(estado.salvando, true);

    estado = falharEdicaoEstado(estado, {
      erros: { prazo_horas: 'Deve ser maior que zero.' },
      erroGeral: 'Erro ao validar',
    });

    assert.equal(estado.editando, true);
    assert.equal(estado.salvando, false);
    assert.equal(estado.rascunho.prazo, '0');
    assert.equal(estado.erros.prazo_horas, 'Deve ser maior que zero.');
    assert.equal(estado.erroGeral, 'Erro ao validar');
  });

  it('mudou só é verdadeiro quando há diferença real em relação ao salvo', () => {
    const salvo = { ativo: true, itens: [{ id: '1', rotulo: 'A' }] };
    let estado = iniciarEdicaoEstado(criarEstadoModoEdicao(salvo));

    assert.equal(rascunhoMudou(estado), false);

    // Nova referência com conteúdo igual → mudou continua false
    estado = atualizarRascunhoEstado(estado, {
      ativo: true,
      itens: [{ id: '1', rotulo: 'A' }],
    });
    assert.equal(rascunhoMudou(estado), false);

    // Diferença real → mudou vira true
    estado = atualizarRascunhoEstado(estado, {
      ativo: false,
      itens: [{ id: '1', rotulo: 'A' }],
    });
    assert.equal(rascunhoMudou(estado), true);

    // Voltou ao valor original → mudou volta a false
    estado = atualizarRascunhoEstado(estado, {
      ativo: true,
      itens: [{ id: '1', rotulo: 'A' }],
    });
    assert.equal(rascunhoMudou(estado), false);
  });

  it('concluir edição sai do modo de edição e atualiza o salvo', () => {
    let estado = iniciarEdicaoEstado(criarEstadoModoEdicao({ valor: 10 }));
    estado = atualizarRascunhoEstado(estado, { valor: 25 });
    estado = concluirEdicaoEstado(estado, { valor: 25 });

    assert.equal(estado.editando, false);
    assert.equal(estado.salvando, false);
    assert.deepEqual(estado.salvo, { valor: 25 });
    assert.deepEqual(estado.rascunho, { valor: 25 });
    assert.equal(rascunhoMudou(estado), false);
  });

  it('sincronizar salvo fora da edição atualiza rascunho, mas preserva durante edição', () => {
    let estado = criarEstadoModoEdicao({ valor: 'A' });
    estado = sincronizarSalvoEstado(estado, { valor: 'B' });
    assert.equal(estado.rascunho.valor, 'B');

    estado = iniciarEdicaoEstado(estado);
    estado = atualizarRascunhoEstado(estado, { valor: 'C' });
    estado = sincronizarSalvoEstado(estado, { valor: 'D' });
    assert.equal(estado.salvo.valor, 'D');
    assert.equal(estado.rascunho.valor, 'C');
  });
});

describe('Cartão de registro em modo de leitura (CartaoNotificacoesJudicial)', () => {
  const propsBase = {
    processoId: 'proc-1',
    monitorarSync: true,
    syncId: 'SYNC-999',
    podeConsultarDataJud: false,
    notificacoes: [],
    aoAtualizar: () => {},
  };

  it('em leitura não renderiza inputs nem alternador e exibe Editar com permissão', () => {
    const html = renderizarComProvedores(
      createElement(CartaoNotificacoesJudicial, {
        ...propsBase,
        podeEditar: true,
      }),
    );

    assert.equal(/<input\b/i.test(html), false);
    assert.equal(/<select\b/i.test(html), false);
    assert.equal(/<textarea\b/i.test(html), false);
    assert.equal(/role="switch"/i.test(html), false);
    assert.match(html, /SYNC-999/);
    assert.match(html, />Editar</);
  });

  it('sem permissão não exibe botão Editar', () => {
    const html = renderizarComProvedores(
      createElement(CartaoNotificacoesJudicial, {
        ...propsBase,
        podeEditar: false,
      }),
    );

    assert.equal(/<input\b/i.test(html), false);
    assert.equal(/>Editar</.test(html), false);
  });
});

describe('Telas de configuração em modo de leitura', () => {
  const dadosPrev = {
    prazoRequerimentoHoras: '24',
    beneficios: [
      { chave: 'b1', rotulo: 'Aposentadoria Rural', ativo: true, emUso: true },
    ],
    categorias: [
      { chave: 'c1', rotulo: 'Segurado Especial', ativo: true, emUso: false },
    ],
    provas: [
      { chave: 'p1', rotulo: 'Bloco de Notas', ativo: false, emUso: false },
    ],
  };

  it('Previdenciário em leitura não renderiza inputs, alternadores nem botões de adição e exibe Editar com permissão', () => {
    const html = renderizarComProvedores(
      createElement(VisaoConfiguracaoPrevidenciario, {
        tituloModulo: 'Previdenciário',
        dadosIniciais: dadosPrev,
        podeEditar: true,
        aoVoltar: () => {},
        aoSalvar: async (c) => c,
      }),
    );

    assert.equal(/<input\b/i.test(html), false);
    assert.equal(/<select\b/i.test(html), false);
    assert.equal(/<textarea\b/i.test(html), false);
    assert.equal(/role="switch"/i.test(html), false);
    assert.equal(/aria-label="Remover/i.test(html), false);
    assert.match(html, /Aposentadoria Rural/);
    assert.match(html, />Editar</);
  });

  it('Previdenciário sem permissão não exibe botão Editar', () => {
    const html = renderizarComProvedores(
      createElement(VisaoConfiguracaoPrevidenciario, {
        tituloModulo: 'Previdenciário',
        dadosIniciais: dadosPrev,
        podeEditar: false,
        aoVoltar: () => {},
        aoSalvar: async (c) => c,
      }),
    );

    assert.equal(/<input\b/i.test(html), false);
    assert.equal(/>Editar</.test(html), false);
  });

  it('Cobrança em leitura não renderiza inputs e respeita permissão de Editar', () => {
    const htmlComPerm = renderizarComProvedores(
      createElement(VisaoConfiguracaoCobranca, {
        regraInicial: { prazoHoras: '48', multa: '2,0', jurosMes: '1,0', porModulo: {}, regua: [], modulos: [], ordemAbatimento: ['encargos', 'taxa', 'adicional', 'honorarios'], faixasAtraso: '30, 60, 90' },
        podeEditar: true,
        aoVoltar: () => {},
        aoSalvar: async (r) => r,
      }),
    );
    assert.equal(/<input\b/i.test(htmlComPerm), false);
    assert.match(htmlComPerm, /48/);
    assert.match(htmlComPerm, />Editar</);

    const htmlSemPerm = renderizarComProvedores(
      createElement(VisaoConfiguracaoCobranca, {
        regraInicial: { prazoHoras: '48', multa: '2,0', jurosMes: '1,0', porModulo: {}, regua: [], modulos: [], ordemAbatimento: ['encargos', 'taxa', 'adicional', 'honorarios'], faixasAtraso: '30, 60, 90' },
        podeEditar: false,
        aoVoltar: () => {},
        aoSalvar: async (r) => r,
      }),
    );
    assert.equal(/<input\b/i.test(htmlSemPerm), false);
    assert.equal(/>Editar</.test(htmlSemPerm), false);
  });
});
