import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { ProvedorAviso, ProvedorModoEdicao } from '../../../../design-system';
import { ProvedorAcessos } from '../../../../nucleo/acessos';
import { ProvedorConfiguracao } from '../../../../nucleo/configuracao';
import { ProvedorModulos } from '../../../../nucleo/modulos/pontos-extensao';
import type { CadastroApp, ItemChecklistApp } from '../tipos';
import {
  PainelAnaliseCadastroApp,
  decidirAcaoValidacaoApp,
} from './PainelAnaliseCadastroApp';

function criarItem(
  id: string,
  situacao: ItemChecklistApp['situacao'],
  motivo: string | null = null,
): ItemChecklistApp {
  return {
    id,
    rotulo: `Item ${id}`,
    documentos: [],
    situacao,
    motivo,
  };
}

function criarCadastro(parcial: Partial<CadastroApp> = {}): CadastroApp {
  return {
    id: 'cad-1',
    escritorioId: 'esc-1',
    origem: 'app',
    versao: 1,
    recebidoEm: '2026-06-01T10:00:00Z',
    enviadoPorId: 'usr-1',
    enviadoPorNome: 'CARLOS',
    regiaoId: 'reg-1',
    regiaoNome: 'PARÁ',
    situacao: 'em_analise',
    cpf: '529.982.247-25',
    nome: 'MARIA PESCADORA',
    telefone: '(91) 98888-7777',
    govNivel: 'ouro',
    govSituacao: 'aprovado',
    checklist: [criarItem('doc', 'aprovado'), criarItem('video', 'aprovado')],
    ...parcial,
  };
}

function renderizarPainel(cadastro: CadastroApp): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(
        ProvedorAviso,
        null,
        createElement(
          ProvedorModoEdicao,
          null,
          createElement(
            ProvedorAcessos,
            null,
            createElement(
              ProvedorConfiguracao,
              null,
              createElement(
                ProvedorModulos,
                null,
                createElement(PainelAnaliseCadastroApp, {
                  cadastro,
                  carregando: false,
                  erro: null,
                  aoTentarNovamente: () => {},
                  processando: false,
                  aoVoltar: () => {},
                  aoAprovar: async () => ({ clienteId: 'cli-1' }),
                  aoDevolver: async () => ({ situacao: 'devolvido' }),
                  aoEncerrar: async () => ({ situacao: 'encerrado' }),
                }),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

function extrairAcoesCabecalho(html: string): string {
  const inicio = html.indexOf('data-acoes-validacao="true"');
  assert.notEqual(inicio, -1, 'Container de ações do cabeçalho não encontrado');
  // as ações do cadastro inteiro ficam num bloco só, sem div dentro
  return html.slice(inicio, html.indexOf('</div>', inicio));
}

describe('PainelAnaliseCadastroApp — ações exclusivas', () => {
  it('item reprovado → mostra só Devolver, e Encerrar como botão', () => {
    const cadastro = criarCadastro({
      checklist: [
        criarItem('doc', 'aprovado'),
        criarItem('video', 'reprovado', 'Sem áudio'),
      ],
    });

    assert.equal(decidirAcaoValidacaoApp(cadastro, cadastro.checklist), 'devolver');

    const acoes = extrairAcoesCabecalho(renderizarPainel(cadastro));
    assert.match(acoes, />Devolver</);
    assert.equal(/>Aprovar</.test(acoes), false);
    assert.match(acoes, />Encerrar</);
    assert.equal(/aria-haspopup="menu"/.test(acoes), false);
  });

  it('tudo aprovado e gov.br ok → mostra só Aprovar', () => {
    const cadastro = criarCadastro({
      govNivel: 'prata',
      govSituacao: 'aprovado',
      checklist: [criarItem('doc', 'aprovado'), criarItem('video', 'aprovado')],
    });

    assert.equal(decidirAcaoValidacaoApp(cadastro, cadastro.checklist), 'aprovar');

    const acoes = extrairAcoesCabecalho(renderizarPainel(cadastro));
    assert.match(acoes, />Aprovar</);
    assert.equal(/>Devolver</.test(acoes), false);
    assert.match(acoes, />Encerrar</);
    assert.equal(/aria-haspopup="menu"/.test(acoes), false);
  });

  it('item pendente com gov.br ok → não mostra nem Aprovar nem Devolver', () => {
    const cadastro = criarCadastro({
      govNivel: 'ouro',
      govSituacao: 'aprovado',
      checklist: [criarItem('doc', 'aprovado'), criarItem('video', 'pendente')],
    });

    assert.equal(decidirAcaoValidacaoApp(cadastro, cadastro.checklist), null);

    const acoes = extrairAcoesCabecalho(renderizarPainel(cadastro));
    assert.equal(/>Aprovar</.test(acoes), false);
    assert.equal(/>Devolver</.test(acoes), false);
    assert.match(acoes, />Encerrar</);
    assert.equal(/aria-haspopup="menu"/.test(acoes), false);
  });

  it('conta Bronze mesmo com todos os itens aprovados → mostra só Devolver', () => {
    const cadastro = criarCadastro({
      govNivel: 'bronze',
      govSituacao: 'aprovado',
      checklist: [criarItem('doc', 'aprovado'), criarItem('video', 'aprovado')],
    });

    assert.equal(decidirAcaoValidacaoApp(cadastro, cadastro.checklist), 'devolver');

    const acoes = extrairAcoesCabecalho(renderizarPainel(cadastro));
    assert.match(acoes, />Devolver</);
    assert.equal(/>Aprovar</.test(acoes), false);
  });

  it('serviço pedido na ficha ignora gov.br e permite Aprovar quando tudo aprovado', () => {
    const cadastro = criarCadastro({
      origem: 'ficha',
      govNivel: 'bronze',
      govSituacao: 'aguardando',
      checklist: [criarItem('doc', 'aprovado')],
    });

    assert.equal(decidirAcaoValidacaoApp(cadastro, cadastro.checklist), 'aprovar');

    const acoes = extrairAcoesCabecalho(renderizarPainel(cadastro));
    assert.match(acoes, />Aprovar</);
    assert.equal(/>Devolver</.test(acoes), false);
  });

  it('após devolução mantém painel em leitura com devolutiva, autor e sem ações', () => {
    const cadastro = criarCadastro({
      situacao: 'devolvido',
      devolutiva: 'Reenviar vídeo com áudio legível',
      analisadoPorNome: 'ANA VALIDADORA',
      analisadoEm: '2026-06-02T14:30:00Z',
    });

    const html = renderizarPainel(cadastro);
    const acoes = extrairAcoesCabecalho(html);
    assert.match(html, />Devolvido</);
    assert.match(html, /Reenviar vídeo com áudio legível/);
    assert.match(html, /ANA VALIDADORA/);
    // sair é pelo botão Fila do alto (fora do cartão): nada de voltar duplicado
    assert.equal(/Voltar à fila/.test(html), false);
    assert.equal(/>Aprovar</.test(acoes), false);
    assert.equal(/>Devolver</.test(acoes), false);
    assert.equal(/aria-haspopup="menu"/.test(acoes), false);
  });
});
