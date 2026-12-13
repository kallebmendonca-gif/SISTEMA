import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProvedorAviso, ProvedorModoEdicao } from '../../../../design-system';
import type { RespostaExpress } from '../tipos';
import { VisaoDetalheExpress } from './PainelDetalheExpress';

function renderizarExpress(resposta: RespostaExpress): string {
  return renderToStaticMarkup(
    createElement(
      ProvedorAviso,
      null,
      createElement(
        ProvedorModoEdicao,
        null,
        createElement(VisaoDetalheExpress, {
          aberto: true,
          resposta,
          carregando: false,
          erro: null,
          rotuloRegiao: 'Região',
          unidades: [{ id: 'reg-1', nome: 'PARÁ' }],
          podeEditarRegiao: true,
          aoFechar: () => {},
          aoRecarregar: () => {},
          aoAtualizarRegiao: async () => {},
          aoRevelarSenha: async () => '',
          aoSalvarConferenciaGov: async () => {},
          aoConcluirCadastro: () => {},
          aoAbrirFicha: () => {},
          aoAbrirCadastro: () => {},
        }),
      ),
    ),
  );
}

const RESPOSTA_BASE: RespostaExpress = {
  id: 'exp-1',
  nome: 'ANTONIO RIBEIRO',
  cpf: '529.982.247-25',
  telefone: '(91) 98111-2222',
  indicadoPorNome: 'CARLOS PROSPECTADOR',
  regiaoId: 'reg-1',
  regiaoNome: 'PARÁ',
  respondidoEm: '2026-06-01T14:30:00Z',
  reservaAte: '2026-07-01T14:30:00Z',
  situacao: 'reservado',
  emCadastroNoApp: true,
  temSenha: true,
  govNivel: null,
  govSituacao: null,
  govConferido: false,
  clienteId: null,
  cadastro: null,
};

describe('PainelDetalheExpress — análise do cadastro do APP', () => {
  it('com cadastro devolvido mostra cartão Análise, devolutiva, Abrir cadastro e oculta Conferir gov.br e Concluir cadastro', () => {
    const html = renderizarExpress({
      ...RESPOSTA_BASE,
      govNivel: 'ouro',
      govSituacao: 'aprovado',
      govConferido: true,
      cadastro: {
        id: 'cad-10',
        situacao: 'devolvido',
        versao: 2,
        devolutiva: 'Faltou assinatura no contrato',
        recebidoEm: '2026-06-02T10:00:00Z',
        analisadoEm: '2026-06-03T16:45:00Z',
        analisadoPor: 'ANA VALIDADORA',
        govSituacao: 'aprovado',
        govNivel: 'ouro',
      },
    });

    assert.equal(html.match(/>Devolvido</g)?.length, 1);
    assert.equal(html.match(/529\.982\.247-25/g)?.length, 1);
    assert.match(html, />Em cadastro no APP</);
    assert.equal(/>Reservado</.test(html), false);
    assert.match(html, />Análise</);
    assert.match(html, />v2</);
    assert.match(html, /ANA VALIDADORA/);
    assert.match(html, /Faltou assinatura no contrato/);
    assert.match(html, />Abrir cadastro</);
    assert.match(html, />Ouro</);
    assert.match(html, />Aprovada</);
    assert.equal(/>A conferir</.test(html), false);
    assert.equal(/Conferir gov\.br/.test(html), false);
    assert.equal(/>Concluir cadastro</.test(html), false);
  });

  it('com cadastro v1 não exibe selo de versão no cartão Análise', () => {
    const html = renderizarExpress({
      ...RESPOSTA_BASE,
      cadastro: {
        id: 'cad-11',
        situacao: 'em_analise',
        versao: 1,
        devolutiva: null,
        recebidoEm: '2026-06-02T10:00:00Z',
        analisadoEm: null,
        analisadoPor: null,
        govSituacao: 'aguardando',
        govNivel: 'nao_identificado',
      },
    });

    assert.match(html, />Em análise</);
    assert.equal(/>v1</.test(html), false);
    assert.equal(/Conferir gov\.br/.test(html), false);
    assert.equal(/>Concluir cadastro</.test(html), false);
  });

  it('sem cadastro mantém Conferir gov.br, Concluir cadastro e selo Reservado', () => {
    const html = renderizarExpress({
      ...RESPOSTA_BASE,
      emCadastroNoApp: false,
      cadastro: null,
    });

    assert.match(html, />Reservado</);
    assert.match(html, /Conferir gov\.br/);
    assert.match(html, />Concluir cadastro</);
    assert.match(html, />A conferir</);
    assert.equal(/>Análise</.test(html), false);
    assert.equal(/>Abrir cadastro</.test(html), false);
  });
});
