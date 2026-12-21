import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PessoaEquipe } from '../../../../nucleo/tipos';
import {
  calcularAlteracoesPessoa,
  formatarDataHoraCompletaBr,
  formatarEventoHistoricoEquipe,
  montarTextoAcesso,
  montarUrlWhatsAppAcesso,
} from './regrasEquipe';

const PESSOA_BASE: PessoaEquipe = {
  id: 'pes-1',
  escritorioId: 'gkm',
  nome: 'JOÃO DA SILVA',
  cpf: '529.982.247-25',
  telefone: '(91) 98765-4321',
  email: 'joao@gkm.adv.br',
  ativo: true,
  acesso: true,
  temConta: true,
  regioes: [],
  situacaoAcesso: 'ativo',
  vinculos: {},
  cadastro: {},
  dependentes: [],
};

describe('montarUrlWhatsAppAcesso', () => {
  it('monta link wa.me/55<telefone> com site, e-mail, senha e validade, uma por linha', () => {
    const url = montarUrlWhatsAppAcesso({
      site: 'https://km-bi.vercel.app',
      telefone: '(91) 98765-4321',
      cpf: '52998224725',
      email: 'joao@gkm.adv.br',
      senhaProvisoria: 'Gkm@9876',
      validaAte: '2026-06-15T14:30:00',
    });

    assert.ok(url);
    assert.ok(url.startsWith('https://wa.me/5591987654321?text='));
    assert.equal(
      decodeURIComponent(url.split('?text=')[1]),
      `Site: https://km-bi.vercel.app\nE-mail: joao@gkm.adv.br\nSenha provisória: Gkm@9876\nValidade: ${formatarDataHoraCompletaBr('2026-06-15T14:30:00')}`,
    );
  });

  it('sem e-mail, o login é o CPF', () => {
    assert.equal(
      montarTextoAcesso({ site: 'https://km-bi.vercel.app', cpf: '52998224725', email: '', senhaProvisoria: 'Temp1234', validaAte: '2026-06-15T09:05:00' })
        .split('\n')[1],
      'CPF: 529.982.247-25',
    );
  });

  it('retorna null quando não houver telefone válido', () => {
    assert.equal(
      montarUrlWhatsAppAcesso({
        site: 'https://km-bi.vercel.app',
        telefone: '',
        cpf: '52998224725',
        senhaProvisoria: 'Temp1234',
        validaAte: '2026-06-15T09:05:00',
      }),
      null,
    );
  });
});

describe('calcularAlteracoesPessoa', () => {
  it('envia apenas campos alterados com telefone só com dígitos e nunca inclui CPF', () => {
    const diff = calcularAlteracoesPessoa(
      {
        nome: 'JOÃO DA SILVA',
        telefone: '(91) 99999-1111',
        email: '',
      },
      PESSOA_BASE,
    );

    assert.deepEqual(diff, {
      telefone: '91999991111',
      email: null,
    });
    assert.equal('cpf' in diff, false);
    assert.equal('nome' in diff, false);
  });

  it('retorna objeto vazio quando nada mudou', () => {
    const diff = calcularAlteracoesPessoa(
      {
        nome: 'JOÃO DA SILVA',
        telefone: '91987654321',
        email: 'joao@gkm.adv.br',
      },
      PESSOA_BASE,
    );
    assert.deepEqual(diff, {});
  });
});

describe('formatarEventoHistoricoEquipe', () => {
  it('mapeia todas as 8 ações conhecidas para os rótulos em português', () => {
    const esperado: Record<string, string> = {
      criar: 'Cadastrado',
      editar: 'Dados alterados',
      editar_acesso: 'Regiões alteradas',
      dar_acesso: 'Acesso criado',
      gerar_senha_provisoria: 'Nova senha provisória',
      trocar_senha: 'Senha criada pela pessoa',
      desativar_acesso: 'Acesso desativado',
      reativar_acesso: 'Acesso reativado',
    };

    for (const [acao, titulo] of Object.entries(esperado)) {
      const ev = formatarEventoHistoricoEquipe({
        id: `ev-${acao}`,
        acao,
        em: '2026-06-15T10:20:00',
        autor: 'Kalleb',
      });
      assert.equal(ev.titulo, titulo);
      assert.equal(ev.autor, 'Kalleb');
    }
  });

  it('mostra alterações de → para em editar e editar_acesso e nunca expõe senhas', () => {
    const evEditar = formatarEventoHistoricoEquipe({
      id: 'ev-1',
      acao: 'editar',
      em: '2026-06-15T10:20:00',
      autor: 'Ana',
      dados: {
        telefone: { de: '91987654321', para: '91999990000' },
        senha_provisoria: { de: 'Segredo1', para: 'Segredo2' },
        senha: { de: 'abc', para: 'xyz' },
      },
    });

    assert.equal(
      evEditar.descricao,
      'Telefone: (91) 98765-4321 → (91) 99999-0000',
    );
    assert.equal(evEditar.descricao?.includes('Segredo'), false);

    const evAcesso = formatarEventoHistoricoEquipe({
      id: 'ev-2',
      acao: 'editar_acesso',
      em: '2026-06-15T11:00:00',
      autor: 'Ana',
      dados: {
        regioes: { de: ['Belém'], para: ['Belém', 'Marajó'] },
      },
    });

    assert.equal(
      evAcesso.descricao,
      'Regiões: Belém → Belém, Marajó',
    );

    const evSenha = formatarEventoHistoricoEquipe({
      id: 'ev-3',
      acao: 'gerar_senha_provisoria',
      em: '2026-06-15T11:05:00',
      autor: 'Ana',
      dados: { senha_provisoria: 'NAO_EXIBIR_123' },
    });
    assert.equal(evSenha.descricao, undefined);
  });

  it('mapeia ações de folha e cargo e formata campos sensíveis como alterado sem valor', () => {
    const mapaNovasAcoes: Record<string, string> = {
      incluir_folha: 'Incluído na folha',
      editar_folha: 'Folha corrigida',
      promocao: 'Promoção',
      editar_cargo: 'Cargo alterado',
    };

    for (const [acao, titulo] of Object.entries(mapaNovasAcoes)) {
      const ev = formatarEventoHistoricoEquipe({
        id: `ev-${acao}`,
        acao,
        em: '2026-06-20T09:00:00',
        autor: 'Kalleb',
      });
      assert.equal(ev.titulo, titulo);
    }

    const evSensivel = formatarEventoHistoricoEquipe({
      id: 'ev-sensivel',
      acao: 'editar',
      em: '2026-06-20T09:30:00',
      autor: 'Kalleb',
      dados: {
        rg: 'alterado',
        nascimento: 'alterado',
        endereco: 'alterado',
        chave_pix: 'alterado',
        observacoes: 'alterado',
      },
    });

    assert.equal(
      evSensivel.descricao,
      [
        'RG alterado',
        'Data de nascimento alterado',
        'Endereço alterado',
        'Chave Pix alterado',
        'Observações alterado',
      ].join('\n'),
    );
  });
});

describe('regras da ficha completa do RH (dados pessoais, hierarquia, folha e filtros)', () => {
  it('calcula diff dos campos editáveis de dados pessoais com endereço estruturado', async () => {
    const diff = calcularAlteracoesPessoa(
      {
        nome: 'JOÃO DA SILVA',
        telefone: '91987654321',
        email: 'joao@gkm.adv.br',
        rg: '1234567SSPPA',
        nascimento: '1990-05-12',
        estado_civil: 'casado',
        cep: '66010-000',
        logradouro: 'RUA DAS FLORES',
        numero: '100',
        complemento: 'APTO 2',
        bairro: 'CENTRO',
        cidade: 'BELÉM',
        uf: 'PA',
        chave_pix: 'joao@pix.com',
        observacoes: 'ATENDIMENTO EXTERNO',
      },
      PESSOA_BASE,
    );

    assert.deepEqual(diff, {
      rg: '1234567SSPPA',
      nascimento: '1990-05-12',
      estado_civil: 'casado',
      cep: '66010000',
      logradouro: 'RUA DAS FLORES',
      numero: '100',
      complemento: 'APTO 2',
      bairro: 'CENTRO',
      cidade: 'BELÉM',
      uf: 'PA',
      chave_pix: 'joao@pix.com',
      observacoes: 'ATENDIMENTO EXTERNO',
    });
    assert.equal('endereco' in diff, false);
  });

  it('valida vigência de promoção, moeda BRL, hierarquia e filtros de inativos', async () => {
    const mod = await import('./regrasEquipe');

    assert.equal(
      mod.validarVigenciaPromocao('2026-06-15', '2025-01-10', '2026-06-20'),
      null,
    );
    assert.ok(
      mod.validarVigenciaPromocao('2026-06-25', '2025-01-10', '2026-06-20'),
    );
    assert.ok(
      mod.validarVigenciaPromocao('2024-12-31', '2025-01-10', '2026-06-20'),
    );

    assert.equal(mod.parsearMoedaBrl('R$ 3.450,75'), 3450.75);
    assert.equal(mod.parsearMoedaBrl(''), 0);

    assert.equal(
      mod.pessoaTemCargoSuperior({ ...PESSOA_BASE, cargoId: 'c-gestor' }, [
        { id: 'c-gestor', nome: 'GESTOR', origem: null, ativo: true, folha: false, permissoes: [], pode_dar: false, pessoas: 1 },
      ]),
      true,
    );
    assert.equal(
      mod.pessoaTemCargoSuperior({ ...PESSOA_BASE, cargoId: 'c-atend' }, [
        { id: 'c-atend', nome: 'ATENDENTE', origem: null, ativo: true, folha: true, permissoes: [], pode_dar: true, pessoas: 1 },
      ]),
      false,
    );

    const regioes = mod.filtrarRegioesParaSelecao(
      [
        { id: 'r1', codigo: 'BEL', nome: 'Belém', ativa: true },
        { id: 'r2', codigo: 'MRJ', nome: 'Marajó', ativa: false },
        { id: 'r3', codigo: 'STM', nome: 'Santarém', ativa: false },
      ],
      ['r2'],
    );
    assert.deepEqual(
      regioes.map((r) => r.id),
      ['r1', 'r2'],
    );

    const regimes = mod.filtrarRegimesParaSelecao(
      [
        { id: 'rg1', nome: 'CLT', ativo: true },
        { id: 'rg2', nome: 'PJ', ativo: false },
        { id: 'rg3', nome: 'Estágio', ativo: false },
      ],
      'rg2',
    );
    assert.deepEqual(
      regimes.map((r) => r.id),
      ['rg1', 'rg2'],
    );

    const cargos = mod.filtrarCargosParaSelecao(
      [
        { id: 'c1', nome: 'ATENDENTE', origem: 'organico_base', ativo: true, folha: true, permissoes: [], pessoas: 3 },
        { id: 'c2', nome: 'AUXILIAR', origem: 'organico_base', ativo: false, folha: true, permissoes: [], pessoas: 1 },
        { id: 'c3', nome: 'ANTIGO', origem: 'organico_base', ativo: false, folha: true, permissoes: [], pessoas: 0 },
        { id: 'c4', nome: 'PARCEIRO', origem: 'organico_prospectador', ativo: true, folha: false, permissoes: [], pessoas: 2 },
      ],
      'c2',
    );
    assert.deepEqual(
      cargos.map((c) => c.id),
      ['c1', 'c2'],
    );

  });
});
