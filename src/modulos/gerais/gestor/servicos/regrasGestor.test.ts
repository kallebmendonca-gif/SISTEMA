import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  escopoCobre,
  usuarioPodeConcederPermissao,
} from '../../../../nucleo/acessos/avaliarPermissao';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import type { ConfigEscritorio, EscopoPermissao, UsuarioAtual } from '../../../../nucleo/tipos';
import {
  alternarSecao,
  compactarPermissoesPerfil,
  escopoPadraoPermitidoParaUsuario,
  escoposPermitidosParaUsuario,
  expandirPermissoesPerfil,
  formatarDetalhesAuditoria,
  formatarRotuloEntidadeAuditoria,
  montarCatalogoPermissoes,
  montarMapaRotulosPermissoes,
  OPCOES_ENTIDADE_AUDITORIA,
  secaoLigada,
} from './regrasGestor';

const USUARIO_PARCIAL: UsuarioAtual = {
  pessoaId: 'usr-1',
  escritorioId: 'gkm',
  nome: 'Coordenador',
  emailLogin: 'coord@gkm.adv.br',
  unidades: ['reg-1'],
  permissoes: [
    { chave: 'clientes:cliente:ver', escopo: 'minhas-unidades' },
    { chave: 'rh:*:*', escopo: 'todas' },
  ],
};

describe('hierarquia de escopos e concessão de permissões', () => {
  it('verifica cobertura entre escopos (todas >= minhas-unidades >= proprios)', () => {
    assert.equal(escopoCobre('todas', 'todas'), true);
    assert.equal(escopoCobre('todas', 'minhas-unidades'), true);
    assert.equal(escopoCobre('todas', 'proprios'), true);
    assert.equal(escopoCobre('minhas-unidades', 'todas'), false);
    assert.equal(escopoCobre('minhas-unidades', 'minhas-unidades'), true);
    assert.equal(escopoCobre('minhas-unidades', 'proprios'), true);
    assert.equal(escopoCobre('proprios', 'minhas-unidades'), false);
    assert.equal(escopoCobre('proprios', 'proprios'), true);
  });

  it('só permite conceder permissão quando usuário tem escopo igual ou maior', () => {
    assert.equal(
      usuarioPodeConcederPermissao(
        USUARIO_PARCIAL,
        'clientes:cliente:ver',
        'proprios',
      ),
      true,
    );
    assert.equal(
      usuarioPodeConcederPermissao(
        USUARIO_PARCIAL,
        'clientes:cliente:ver',
        'minhas-unidades',
      ),
      true,
    );
    assert.equal(
      usuarioPodeConcederPermissao(
        USUARIO_PARCIAL,
        'clientes:cliente:ver',
        'todas',
      ),
      false,
    );
    assert.equal(
      usuarioPodeConcederPermissao(USUARIO_PARCIAL, 'rh:folha:editar', 'todas'),
      true,
    );
    assert.equal(
      usuarioPodeConcederPermissao(
        USUARIO_PARCIAL,
        'gestor:acessos:editar',
        'proprios',
      ),
      false,
    );
    assert.equal(
      escopoPadraoPermitidoParaUsuario(USUARIO_PARCIAL, 'clientes:cliente:ver'),
      'minhas-unidades',
    );
    assert.deepEqual(
      escoposPermitidosParaUsuario(USUARIO_PARCIAL, 'gestor:acessos:editar'),
      [],
    );
    assert.deepEqual(
      escoposPermitidosParaUsuario(USUARIO_PARCIAL, 'clientes:cliente:ver'),
      ['proprios', 'minhas-unidades'],
    );
  });
});

describe('catálogo, expansão e compressão de permissões de perfil', () => {
  const catalogo = montarCatalogoPermissoes(MANIFESTOS_MODULOS);

  it('constrói grupos por módulo a partir dos manifestos registrados', () => {
    const ids = catalogo.map((g) => g.moduloId);
    assert.ok(ids.includes('clientes'));
    assert.ok(ids.includes('rh'));
    assert.ok(ids.includes('gestor'));
  });

  it('expande curingas modulo:*:* mantendo o maior escopo', () => {
    const expandidas = expandirPermissoesPerfil(
      [
        { chave: 'rh:*:*', escopo: 'minhas-unidades' },
        { chave: 'rh:folha:ver', escopo: 'todas' },
      ],
      catalogo,
    );

    const grupoRh = catalogo.find((g) => g.moduloId === 'rh');
    assert.ok(grupoRh);
    for (const item of grupoRh.permissoes) {
      assert.ok(item.chave in expandidas, `faltou expandir ${item.chave}`);
    }
    assert.equal(expandidas['rh:folha:ver'], 'todas');
    assert.equal(expandidas['rh:equipe:ver'], 'minhas-unidades');
  });

  it('comprime módulo completo com mesmo escopo para modulo:*:* e preserva misto', () => {
    const grupoGestor = catalogo.find((g) => g.moduloId === 'gestor');
    assert.ok(grupoGestor);

    const selecao: Record<string, EscopoPermissao> = {};
    for (const item of grupoGestor.permissoes) {
      selecao[item.chave] = 'todas';
    }
    selecao['rh:equipe:ver'] = 'minhas-unidades';

    const comprimidas = compactarPermissoesPerfil(selecao, catalogo);
    assert.ok(
      comprimidas.some(
        (p) => p.chave === 'gestor:*:*' && p.escopo === 'todas',
      ),
    );
    assert.ok(
      comprimidas.some(
        (p) => p.chave === 'rh:equipe:ver' && p.escopo === 'minhas-unidades',
      ),
    );
  });

  it('inclui app:cadastro:enviar no grupo Defeso e nunca a engole ao compactar defeso:*:*', () => {
    const grupoDefeso = catalogo.find((g) => g.moduloId === 'defeso');
    assert.ok(grupoDefeso);
    const permApp = grupoDefeso.permissoes.find(
      (p) => p.chave === 'app:cadastro:enviar',
    );
    assert.deepEqual(permApp, {
      chave: 'app:cadastro:enviar',
      rotulo: 'Usar o aplicativo de cadastro',
    });

    const selecao: Record<string, EscopoPermissao> = {};
    for (const item of grupoDefeso.permissoes) {
      selecao[item.chave] = 'minhas-unidades';
    }

    const comprimidas = compactarPermissoesPerfil(selecao, catalogo);
    assert.ok(
      comprimidas.some(
        (p) => p.chave === 'defeso:*:*' && p.escopo === 'minhas-unidades',
      ),
    );
    assert.ok(
      comprimidas.some(
        (p) =>
          p.chave === 'app:cadastro:enviar' && p.escopo === 'minhas-unidades',
      ),
    );
  });

  it('inclui cargo no filtro de entidade da auditoria', () => {
    assert.ok(
      OPCOES_ENTIDADE_AUDITORIA.some(
        (o) => o.valor === 'cargo' && o.rotulo === 'Cargo',
      ),
    );
    assert.equal(formatarRotuloEntidadeAuditoria('cargo'), 'Cargo');
    assert.equal(formatarRotuloEntidadeAuditoria('fin_lancamento'), 'Lançamento financeiro');
    assert.equal(formatarRotuloEntidadeAuditoria('sem_nome'), 'Sem nome');
  });
});

describe('formatarDetalhesAuditoria', () => {
  const mapaRotulos = montarMapaRotulosPermissoes(
    montarCatalogoPermissoes(MANIFESTOS_MODULOS),
  );

  it('traduz pos/tirou com rótulos do catálogo, aplica de → para e oculta valores sensíveis e senhas', () => {
    const linhas = formatarDetalhesAuditoria(
      {
        tirou: ['rh:folha:editar@todas'],
        pos: ['rh:folha:ver@minhas-unidades'],
        nome: { de: 'ATENDIMENTO', para: 'ATENDIMENTO PLENO' },
        rg: 'alterado',
        chave_pix: 'NAO_DEVE_APARECER',
        senha: { de: '1234', para: '5678' },
        senha_provisoria: 'SEGREDO',
      },
      mapaRotulos,
    );

    assert.ok(
      linhas.some((l) => l.startsWith('+ ') && l.includes('(Das suas regiões)')),
    );
    assert.ok(
      linhas.some((l) => l.startsWith('− ') && l.includes('(Todas)')),
    );
    assert.ok(linhas.includes('Nome: ATENDIMENTO → ATENDIMENTO PLENO'));
    assert.ok(linhas.includes('RG alterado'));
    assert.ok(linhas.includes('Chave Pix alterado'));
    assert.equal(
      linhas.some(
        (l) =>
          l.includes('NAO_DEVE_APARECER') ||
          l.includes('SEGREDO') ||
          l.includes('5678'),
      ),
      false,
    );
  });
});

describe('toggle de seção no cargo', () => {
  // só o menu do Defeso lê a configuração (rótulo e ciclos)
  const config = {
    escritorio: { rotulos: {} },
    defeso: { ciclos: [] },
  } as unknown as ConfigEscritorio;
  const catalogo = montarCatalogoPermissoes(MANIFESTOS_MODULOS, config);
  const grupo = (id: string) => catalogo.find((g) => g.moduloId === id)!;

  it('a permissão de entrada é a do item da sidebar', () => {
    assert.equal(grupo('rh').chaveEntrada, 'rh:equipe:ver');
    assert.equal(grupo('previdenciario').chaveEntrada, 'previdenciario:beneficio:ver');
  });

  it('ligar marca a entrada; desligar tira todas as da seção e mais nada', () => {
    const rh = grupo('rh');
    const ligado = alternarSecao({ 'clientes:cliente:ver': 'todas' }, rh, true, 'minhas-unidades');
    assert.equal(ligado['rh:equipe:ver'], 'minhas-unidades');
    assert.equal(secaoLigada(ligado, rh), true);
    const comMais = { ...ligado, 'rh:folha:ver': 'todas' as EscopoPermissao };
    const desligado = alternarSecao(comMais, rh, false, 'todas');
    assert.deepEqual(desligado, { 'clientes:cliente:ver': 'todas' });
    assert.equal(secaoLigada(desligado, rh), false);
    // ligar de novo não troca o alcance que já estava
    assert.equal(alternarSecao(ligado, rh, true, 'proprios')['rh:equipe:ver'], 'minhas-unidades');
  });
});
