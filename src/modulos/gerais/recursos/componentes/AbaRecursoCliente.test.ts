import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { ProvedorAviso, ProvedorModoEdicao } from '../../../../design-system';
import { ProvedorAcessos } from '../../../../nucleo/acessos';
import { ProvedorConfiguracao } from '../../../../nucleo/configuracao';
import { ProvedorModulos } from '../../../../nucleo/modulos/pontos-extensao';
import type { ConfiguracaoRecursoModulo, RecursoDetalhe } from '../tipos';
import { AbaRecursoCliente } from './AbaRecursoCliente';

const CONFIG_BASE: ConfiguracaoRecursoModulo = {
  notificacoes: [
    { id: 'n1', grupo: 'cliente', rotulo: 'Divergência de nome', ativo: true },
  ],
  criterios: [
    { id: 'c1', rotulo: 'Documentação inconsistente', ativo: true },
  ],
};

function criarRecurso(parcial: Partial<RecursoDetalhe> = {}): RecursoDetalhe {
  return {
    id: 'rec-1',
    modulo: 'defeso',
    clienteId: 'cli-1',
    situacao: 'andamento',
    abertoEm: '2026-06-01T10:00:00Z',
    concluidoEm: null,
    dias: 4,
    notificacoes: [
      {
        id: 'rn-1',
        notificacao: 'n1',
        rotulo: 'Divergência de nome',
        grupo: 'cliente',
        forma: 'acerto',
        situacao: 'liberada',
        observacao: null,
        atualizadoEm: '2026-06-02T10:00:00Z',
      },
    ],
    quebra: null,
    encerramento: null,
    encaminhamento: null,
    origem: {
      tipo: 'requerimento',
      servicoId: 'req-1',
      titulo: 'Defeso 2026',
      situacao: 'notificado',
    },
    podeDeferir: true,
    sugerirQuebra: false,
    podeEditar: true,
    ...parcial,
  };
}

function renderizarAba(recurso: RecursoDetalhe): string {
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
                createElement(AbaRecursoCliente, {
                  recurso,
                  config: CONFIG_BASE,
                  historico: [],
                  podeEditar: true,
                  aoAtualizar: async () => {},
                }),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

describe('AbaRecursoCliente — ações exclusivas', () => {
  it('quando podeDeferir é verdadeiro mostra apenas Confirmar deferimento', () => {
    const html = renderizarAba(criarRecurso({ podeDeferir: true }));

    assert.match(html, />Confirmar deferimento</);
    assert.equal(/>Encerrar</.test(html), false);
    assert.equal(/>Registrar quebra de contrato</.test(html), false);
  });

  it('quando podeDeferir é falso mostra Encerrar e Registrar quebra de contrato sem Confirmar deferimento', () => {
    const html = renderizarAba(
      criarRecurso({ podeDeferir: false, sugerirQuebra: true }),
    );

    assert.equal(/>Confirmar deferimento</.test(html), false);
    assert.match(html, />Encerrar</);
    assert.match(html, />Registrar quebra de contrato</);
  });
});
