import type {
  CicloDefesoConfig,
  ConfigEscritorio,
  EventoAuditoria,
  Perfil,
  PessoaEquipe,
  TipoVinculoChave,
  EstadoVinculo,
  UsuarioAtual,
} from '../../tipos';
import type {
  ServicoAcessos,
  ServicoClientes,
  ServicoConfiguracao,
  ServicoEquipe,
} from '../interfaces';
import { aguardarSimulacao } from './atraso';
import {
  criarAuditoriaInicial,
  criarConfiguracoesIniciais,
  criarPerfisIniciais,
  criarPessoasIniciais,
} from './dadosIniciais';
import { listarClientesResumoNoRepositorio } from '../../../modulos/gerais/clientes/servicos/mock/servicoClientesMock';

const estadoConfigs: Record<string, ConfigEscritorio> =
  criarConfiguracoesIniciais();

const estadoPerfis: Record<string, Perfil[]> = {
  gkm: criarPerfisIniciais('gkm'),
  demo: criarPerfisIniciais('demo'),
};

const estadoPessoas: Record<string, PessoaEquipe[]> = {
  gkm: criarPessoasIniciais('gkm'),
  demo: criarPessoasIniciais('demo'),
};

const estadoAuditoria: Record<string, EventoAuditoria[]> = {
  gkm: criarAuditoriaInicial('gkm'),
  demo: criarAuditoriaInicial('demo'),
};

function clonar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

export const servicoConfiguracaoMock: ServicoConfiguracao = {
  async obterConfiguracao(temaId) {
    await aguardarSimulacao(280, 420);
    const config = estadoConfigs[temaId] ?? estadoConfigs.gkm;
    return clonar(config);
  },

  async alternarModulo(temaId, moduloId, ativo) {
    await aguardarSimulacao(250, 400);
    const config = estadoConfigs[temaId] ?? estadoConfigs.gkm;
    const conjunto = new Set(config.escritorio.modulosAtivos);
    if (ativo) conjunto.add(moduloId);
    else conjunto.delete(moduloId);
    config.escritorio.modulosAtivos = Array.from(conjunto);
    return clonar(config);
  },

  async atualizarCicloDefeso(temaId, cicloId, parcial) {
    await aguardarSimulacao(250, 400);
    const config = estadoConfigs[temaId] ?? estadoConfigs.gkm;
    config.defeso.ciclos = config.defeso.ciclos.map((ciclo) =>
      ciclo.id === cicloId ? { ...ciclo, ...parcial } : ciclo,
    );
    return clonar(config);
  },

  async criarCicloDefeso(temaId, ciclo: CicloDefesoConfig) {
    await aguardarSimulacao(250, 400);
    const config = estadoConfigs[temaId] ?? estadoConfigs.gkm;
    const jaExiste = config.defeso.ciclos.some((c) => c.id === ciclo.id);
    if (!jaExiste) {
      config.defeso.ciclos = [...config.defeso.ciclos, ciclo];
    }
    return clonar(config);
  },

  async alternarMenuUnificadoDefeso(temaId, unificado) {
    await aguardarSimulacao(250, 380);
    const config = estadoConfigs[temaId] ?? estadoConfigs.gkm;
    config.defeso.menuUnificado = unificado;
    config.defeso.ciclos = config.defeso.ciclos.map((ciclo) => ({
      ...ciclo,
      itemDeMenuProprio: !unificado,
    }));
    return clonar(config);
  },
};

export const servicoAcessosMock: ServicoAcessos = {
  async listarPerfis(escritorioId) {
    await aguardarSimulacao(280, 450);
    return clonar(estadoPerfis[escritorioId] ?? estadoPerfis.gkm);
  },

  async listarUsuariosDisponiveis(escritorioId) {
    await aguardarSimulacao(280, 450);
    const pessoas = estadoPessoas[escritorioId] ?? estadoPessoas.gkm;
    const usuarios: UsuarioAtual[] = [];
    for (const pessoa of pessoas) {
      if (pessoa.vinculos.sistema && pessoa.vinculos.sistema.estado === 'ativo') {
        usuarios.push({
          pessoaId: pessoa.id,
          escritorioId: pessoa.escritorioId,
          nome: pessoa.nome,
          emailLogin: pessoa.vinculos.sistema.emailLogin,
          perfis: [...pessoa.vinculos.sistema.perfis],
          unidades: [...pessoa.vinculos.sistema.unidades],
        });
      }
    }
    return usuarios;
  },

  async atualizarPermissoesPerfil(perfilId, permissoes) {
    await aguardarSimulacao(300, 480);
    for (const chave of Object.keys(estadoPerfis)) {
      const encontrado = estadoPerfis[chave].find((p) => p.id === perfilId);
      if (encontrado) {
        encontrado.permissoes = clonar(permissoes);
        return clonar(encontrado);
      }
    }
    throw new Error('Perfil não encontrado para atualização.');
  },

  async listarAuditoria(escritorioId) {
    await aguardarSimulacao(280, 450);
    return clonar(estadoAuditoria[escritorioId] ?? estadoAuditoria.gkm);
  },
};

export const servicoEquipeMock: ServicoEquipe = {
  async listarPessoas(escritorioId) {
    await aguardarSimulacao(300, 520);
    return clonar(estadoPessoas[escritorioId] ?? estadoPessoas.gkm);
  },

  async obterPessoa(escritorioId, pessoaId) {
    await aguardarSimulacao(300, 480);
    const lista = estadoPessoas[escritorioId] ?? estadoPessoas.gkm;
    const encontrada = lista.find((p) => p.id === pessoaId) ?? null;
    return encontrada ? clonar(encontrada) : null;
  },

  async alterarEstadoVinculo(
    escritorioId: string,
    pessoaId: string,
    tipoVinculo: TipoVinculoChave,
    novoEstado: EstadoVinculo,
  ) {
    await aguardarSimulacao(300, 500);
    const lista = estadoPessoas[escritorioId] ?? estadoPessoas.gkm;
    const pessoa = lista.find((p) => p.id === pessoaId);
    if (!pessoa) {
      throw new Error('Pessoa da equipe não encontrada.');
    }

    const dominio = escritorioId === 'gkm' ? 'gkm.adv.br' : 'demo.adv.br';
    const slug = pessoa.nome
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '.');

    if (tipoVinculo === 'sistema') {
      pessoa.vinculos.sistema = pessoa.vinculos.sistema
        ? { ...pessoa.vinculos.sistema, estado: novoEstado }
        : {
            estado: novoEstado,
            emailLogin: pessoa.email ?? `${slug}@${dominio}`,
            perfis: ['base-regiao'],
            unidades: [escritorioId === 'gkm' ? 'sede' : 'matriz'],
          };
    } else if (tipoVinculo === 'servidor') {
      pessoa.vinculos.servidor = pessoa.vinculos.servidor
        ? { ...pessoa.vinculos.servidor, estado: novoEstado }
        : {
            estado: novoEstado,
            usuarioRede: slug.replace(/\./g, '').slice(0, 12),
            pastas: ['CLIENTES'],
          };
    } else if (tipoVinculo === 'folha') {
      pessoa.vinculos.folha = pessoa.vinculos.folha
        ? { ...pessoa.vinculos.folha, estado: novoEstado }
        : {
            estado: novoEstado,
            cargo: 'Colaborador(a)',
            admissao: '2026-12-01',
            salarioReferencia: 2800,
          };
    } else if (tipoVinculo === 'parceiro') {
      pessoa.vinculos.parceiro = pessoa.vinculos.parceiro
        ? { ...pessoa.vinculos.parceiro, estado: novoEstado }
        : {
            estado: novoEstado,
            tipo: 'prospectador',
            unidade: escritorioId === 'gkm' ? 'regiao-1' : 'filial-norte',
            comissaoPadrao: 'Padrão do ciclo',
          };
    }

    const listaAuditoria = estadoAuditoria[escritorioId] ?? estadoAuditoria.gkm;
    listaAuditoria.unshift({
      id: `aud-${Date.now()}`,
      escritorioId,
      titulo: `Vínculo "${tipoVinculo}" alterado para ${novoEstado}`,
      descricao: `Ficha de ${pessoa.nome} atualizada em RH → Equipe.`,
      autor: 'Alteração na sessão',
      data: 'Agora',
      tom: novoEstado === 'ativo' ? 'sucesso' : 'alerta',
      icone: 'user-cog',
    });

    return clonar(pessoa);
  },
};

export const servicoClientesMock: ServicoClientes = {
  async listarClientes(escritorioId) {
    await aguardarSimulacao(160, 280);
    const config = estadoConfigs[escritorioId] ?? estadoConfigs.gkm;
    const mapaUnidades = Object.fromEntries(
      config.unidades.map((u) => [u.id, u.nome]),
    );
    return listarClientesResumoNoRepositorio(escritorioId, mapaUnidades);
  },

  async buscarClientes(escritorioId, termo) {
    await aguardarSimulacao(140, 240);
    const limpo = termo.trim().toLowerCase();
    if (!limpo) return [];
    const config = estadoConfigs[escritorioId] ?? estadoConfigs.gkm;
    const mapaUnidades = Object.fromEntries(
      config.unidades.map((u) => [u.id, u.nome]),
    );
    const lista = listarClientesResumoNoRepositorio(escritorioId, mapaUnidades);
    const digitos = limpo.replace(/\D/g, '');
    return lista
      .filter((cli) => {
        const cpfLimpo = cli.cpf.replace(/\D/g, '');
        return (
          cli.nome.toLowerCase().includes(limpo) ||
          (digitos.length > 0 && cpfLimpo.includes(digitos))
        );
      })
      .slice(0, 12);
  },
};
