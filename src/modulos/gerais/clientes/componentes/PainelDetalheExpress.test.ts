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
          resposta,
          carregando: false,
          erro: null,
          rotuloRegiao: 'Região',
          unidades: [{ id: 'reg-1', nome: 'PARÁ' }],
          podeEditarRegiao: true,
          aoFechar: () => {},
          aoRecarregar: () => {},
          aoAtualizarRegiao: async () => {},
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
  it('com cadastro devolvido mostra cartão Análise, devolutiva, Validar travado e sem Concluir cadastro', () => {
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

    // devolvido volta para a edição no APP: na fila, é "Em edição"
    assert.equal(html.match(/>Em edição</g)?.length, 1);
    assert.equal(html.match(/529\.982\.247-25/g)?.length, 1);
    // devolvido volta para a edição no APP: o histórico mostra (como linha, não como selo)
    assert.match(html, />Em edição no APP</);
    assert.match(html, />Respondido</);
    assert.equal(/>Reservado</.test(html), false);
    assert.match(html, />Análise</);
    assert.match(html, />Versão 2</);
    assert.match(html, /ANA VALIDADORA/);
    assert.match(html, /Faltou assinatura no contrato/);
    // devolvido e em edição no APP: Validar aparece travado até o reenvio
    assert.match(html, /<button[^>]* disabled=""[^>]*>Validar<\/button>/);
    assert.match(html, /Aguarde o reenvio completo/);
    // com cadastro, o gov.br é do cadastro (Formulário): o bloco sai
    assert.equal(/>Gov\.br</.test(html), false);
    assert.equal(/>Ouro</.test(html), false);
    assert.equal(/>A conferir</.test(html), false);
    // só o Editar da região: o gov.br não se edita depois do cadastro
    assert.equal(html.match(/>Editar</g)?.length, 1);
    assert.equal(/>Concluir cadastro</.test(html), false);
  });

  it('com cadastro v1 não exibe selo de versão no cartão Análise', () => {
    const html = renderizarExpress({
      ...RESPOSTA_BASE,
      emCadastroNoApp: false,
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

    // o cadastro chegou: disponível para validar
    assert.match(html, />Disponível</);
    assert.equal(/>Versão 1</.test(html), false);
    assert.equal(html.match(/>Editar</g)?.length, 1);
    assert.equal(/>Concluir cadastro</.test(html), false);
  });

  it('só reservado: Concluir cadastro e selo Reservado; o gov.br é conferido no cadastro', () => {
    const html = renderizarExpress({
      ...RESPOSTA_BASE,
      emCadastroNoApp: false,
      cadastro: null,
    });

    assert.match(html, />Reservado</);
    // só o Editar da região: nada de campo aberto nem de gov.br no Express
    assert.equal(html.match(/>Editar</g)?.length, 1);
    assert.equal(/<select/.test(html), false);
    assert.equal(/Gov\.br|Senha/.test(html), false);
    assert.match(html, />Concluir cadastro</);
    assert.equal(/>Análise</.test(html), false);
    assert.equal(/>Validar</.test(html), false);
  });

  it('em edição no APP (sem cadastro ainda): Validar travado, sem Concluir cadastro', () => {
    const html = renderizarExpress({ ...RESPOSTA_BASE, emCadastroNoApp: true, cadastro: null });
    assert.match(html, />Em edição no APP</);
    assert.match(html, /<button[^>]* disabled=""[^>]*>Validar<\/button>/);
    assert.equal(/>Concluir cadastro</.test(html), false);
  });

  it('cadastro enviado (em análise): Validar liberado', () => {
    const html = renderizarExpress({
      ...RESPOSTA_BASE,
      emCadastroNoApp: false,
      cadastro: { id: 'cad-12', situacao: 'em_analise', versao: 1, devolutiva: null, recebidoEm: '2026-06-02T10:00:00Z', analisadoEm: null, analisadoPor: null, govSituacao: null, govNivel: null },
    });
    assert.match(html, />Validar</);
    assert.equal(/<button[^>]* disabled=""[^>]*>Validar/.test(html), false);
    assert.equal(/Aguarde o reenvio/.test(html), false);
  });
});
