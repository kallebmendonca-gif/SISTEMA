import { mascararCpf } from '../../../../../design-system/utilitarios/mascaras';
import { aguardarSimulacao } from '../../../../../nucleo/servicos/mock/atraso';
import type { ClienteResumo } from '../../../../../nucleo/tipos';
import type {
  CadastroApp,
  Cliente,
  DadosFormularioCliente,
  EventoHistoricoCliente,
  FiltrosCadastroApp,
  FiltrosClientes,
} from '../../tipos';
import {
  checklistCompleto,
  consultarCepMock,
  formatarPastaCliente,
  limparCpf,
  obterPendenciasCliente,
  validarDadosCliente,
} from '../regrasClientes';
import type { ServicoClientesModulo } from '../ServicoClientes';
import {
  criarRepositorioInicialClientes,
  type EstadoInicialClientesRepositorio,
} from './dadosClientesMock';

const repositorios: Record<string, EstadoInicialClientesRepositorio> = {
  gkm: criarRepositorioInicialClientes('gkm'),
  demo: criarRepositorioInicialClientes('demo'),
};

function obterRepo(escritorioId: string): EstadoInicialClientesRepositorio {
  if (!repositorios[escritorioId]) {
    repositorios[escritorioId] = criarRepositorioInicialClientes(escritorioId);
  }
  return repositorios[escritorioId];
}

function clonar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

function dataHojeIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function dataHoraAgoraBr(): string {
  const agora = new Date();
  const dd = String(agora.getDate()).padStart(2, '0');
  const mm = String(agora.getMonth() + 1).padStart(2, '0');
  const yyyy = agora.getFullYear();
  const hh = String(agora.getHours()).padStart(2, '0');
  const min = String(agora.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function listarClientesResumoNoRepositorio(
  escritorioId: string,
  unidadesNomes: Record<string, string>,
): ClienteResumo[] {
  const repo = obterRepo(escritorioId);
  return repo.clientes.map((c) => ({
    id: c.id,
    escritorioId: c.escritorioId,
    nome: c.nome,
    cpf: c.cpf,
    telefone: c.telefone,
    unidadeId: c.regiaoId,
    unidadeNome: unidadesNomes[c.regiaoId] ?? c.regiaoId,
    senhaGovNivel:
      c.senhaGov?.nivel === 'ouro'
        ? 'Ouro'
        : c.senhaGov?.nivel === 'prata'
          ? 'Prata'
          : c.senhaGov?.nivel === 'bronze'
            ? 'Bronze'
            : 'Pendente',
    pastaServidor: c.pasta,
    situacaoDocumentos: 'recebido',
  }));
}

export const servicoClientesModuloMock: ServicoClientesModulo = {
  async listar(escritorioId, filtros?: FiltrosClientes) {
    await aguardarSimulacao(220, 380);
    const repo = obterRepo(escritorioId);
    let lista = [...repo.clientes];

    if (filtros?.unidadesPermitidas) {
      const permitidas = new Set(filtros.unidadesPermitidas);
      lista = lista.filter((c) => permitidas.has(c.regiaoId));
    }

    if (filtros?.busca && filtros.busca.trim()) {
      const termo = filtros.busca.trim().toLowerCase();
      const digitos = limparCpf(termo);
      lista = lista.filter((c) => {
        const cpfLimpo = limparCpf(c.cpf);
        return (
          c.nome.toLowerCase().includes(termo) ||
          (digitos.length > 0 && cpfLimpo.includes(digitos))
        );
      });
    }

    if (filtros?.regiaoId) {
      lista = lista.filter((c) => c.regiaoId === filtros.regiaoId);
    }

    if (filtros?.situacao) {
      lista = lista.filter((c) => c.situacao === filtros.situacao);
    }

    if (filtros?.nivelGov) {
      if (filtros.nivelGov === 'sem_senha') {
        lista = lista.filter((c) => !c.senhaGov?.definida);
      } else {
        lista = lista.filter(
          (c) => c.senhaGov?.definida && c.senhaGov.nivel === filtros.nivelGov,
        );
      }
    }

    if (filtros?.comPendencia) {
      lista = lista.filter((c) => {
        const saldo = repo.resumosFinanceiros[c.id]?.saldoRemanescente ?? 0;
        return obterPendenciasCliente(c, saldo).length > 0;
      });
    }

    return clonar(lista);
  },

  async obter(escritorioId, clienteId) {
    await aguardarSimulacao(180, 320);
    const repo = obterRepo(escritorioId);
    const encontrado = repo.clientes.find((c) => c.id === clienteId) ?? null;
    return encontrado ? clonar(encontrado) : null;
  },

  async buscarPorCpf(escritorioId, cpf) {
    await aguardarSimulacao(140, 240);
    const digitos = limparCpf(cpf);
    if (digitos.length !== 11) return null;
    const repo = obterRepo(escritorioId);
    const encontrado =
      repo.clientes.find((c) => limparCpf(c.cpf) === digitos) ?? null;
    return encontrado ? clonar(encontrado) : null;
  },

  async criar(escritorioId, dados: DadosFormularioCliente, autorNome: string) {
    await aguardarSimulacao(260, 420);
    const repo = obterRepo(escritorioId);
    const cpfDigitos = limparCpf(dados.cpf);
    const duplicado = repo.clientes.some(
      (c) => limparCpf(c.cpf) === cpfDigitos,
    );

    const erros = validarDadosCliente(dados, { cpfDuplicado: duplicado });
    const primeiroErro = Object.values(erros)[0];
    if (primeiroErro) {
      throw new Error(primeiroErro);
    }

    const id = `cli-${Date.now()}`;
    const cpfFormatado = mascararCpf(cpfDigitos);
    const pasta = formatarPastaCliente(dados.nome, cpfFormatado);
    const hoje = dataHojeIso();

    const senhaInformada = dados.senhaGovTexto?.trim();
    const senhaGov =
      senhaInformada || dados.senhaGovNivel
        ? {
            definida: Boolean(senhaInformada),
            nivel: dados.senhaGovNivel ?? 'nao_identificado',
            situacao:
              dados.senhaGovSituacao ??
              (dados.senhaGovNivel === 'ouro' || dados.senhaGovNivel === 'prata'
                ? 'aprovado'
                : 'aguardando'),
          }
        : undefined;

    const novoCliente: Cliente = {
      id,
      escritorioId,
      cpf: cpfFormatado,
      nome: dados.nome.trim(),
      rg: dados.rg?.trim() || undefined,
      sexo: dados.sexo,
      nascimento: dados.nascimento || undefined,
      estadoCivil: dados.estadoCivil || undefined,
      naturalidade: dados.naturalidade?.trim() || undefined,
      nomeMae: dados.nomeMae?.trim() || undefined,
      nomePai: dados.nomePai?.trim() || undefined,
      alfabetizado: dados.alfabetizado,
      escolaridade: dados.escolaridade || undefined,
      telefone: dados.telefone.trim(),
      telefone2: dados.telefone2?.trim() || undefined,
      email: dados.email?.trim() || undefined,
      endereco: { ...dados.endereco },
      regiaoId: dados.regiaoId,
      localidade: dados.localidade?.trim() || undefined,
      origem: dados.origem?.trim() || undefined,
      senhaGov,
      pasta,
      situacao: dados.situacao ?? 'ativo',
      criadoEm: hoje,
      criadoPor: autorNome,
    };

    repo.clientes.unshift(novoCliente);
    if (senhaInformada) {
      repo.senhasGov[id] = senhaInformada;
    }
    repo.resumosFinanceiros[id] = {
      saldoRemanescente: 0,
      servicosAtivos: [],
    };
    repo.acervo[id] = [];
    repo.historico[id] = [
      {
        id: `ev-${Date.now()}`,
        titulo: 'Cadastro criado',
        descricao: novoCliente.origem ? `Origem: ${novoCliente.origem}` : undefined,
        data: dataHoraAgoraBr(),
        autor: autorNome,
        tom: 'sucesso',
        icone: 'user-check',
      },
    ];

    return clonar(novoCliente);
  },

  async atualizar(
    escritorioId,
    clienteId,
    dados: DadosFormularioCliente,
    autorNome: string,
  ) {
    await aguardarSimulacao(260, 420);
    const repo = obterRepo(escritorioId);
    const existente = repo.clientes.find((c) => c.id === clienteId);
    if (!existente) {
      throw new Error('Cliente não encontrado');
    }

    const cpfDigitos = limparCpf(dados.cpf);
    const duplicado = repo.clientes.some(
      (c) => c.id !== clienteId && limparCpf(c.cpf) === cpfDigitos,
    );

    const erros = validarDadosCliente(dados, { cpfDuplicado: duplicado });
    const primeiroErro = Object.values(erros)[0];
    if (primeiroErro) {
      throw new Error(primeiroErro);
    }

    const cpfFormatado = mascararCpf(cpfDigitos);
    const senhaInformada = dados.senhaGovTexto?.trim();
    if (senhaInformada) {
      repo.senhasGov[clienteId] = senhaInformada;
    }

    const temSenha = Boolean(senhaInformada || repo.senhasGov[clienteId]);
    const senhaGov =
      temSenha || dados.senhaGovNivel
        ? {
            definida: temSenha,
            nivel:
              dados.senhaGovNivel ??
              existente.senhaGov?.nivel ??
              'nao_identificado',
            situacao:
              dados.senhaGovSituacao ??
              existente.senhaGov?.situacao ??
              'aguardando',
          }
        : undefined;

    existente.cpf = cpfFormatado;
    existente.nome = dados.nome.trim();
    existente.rg = dados.rg?.trim() || undefined;
    existente.sexo = dados.sexo;
    existente.nascimento = dados.nascimento || undefined;
    existente.estadoCivil = dados.estadoCivil || undefined;
    existente.naturalidade = dados.naturalidade?.trim() || undefined;
    existente.nomeMae = dados.nomeMae?.trim() || undefined;
    existente.nomePai = dados.nomePai?.trim() || undefined;
    existente.alfabetizado = dados.alfabetizado;
    existente.escolaridade = dados.escolaridade || undefined;
    existente.telefone = dados.telefone.trim();
    existente.telefone2 = dados.telefone2?.trim() || undefined;
    existente.email = dados.email?.trim() || undefined;
    existente.endereco = { ...dados.endereco };
    existente.regiaoId = dados.regiaoId;
    existente.localidade = dados.localidade?.trim() || undefined;
    existente.origem = dados.origem?.trim() || undefined;
    existente.situacao = dados.situacao ?? existente.situacao;
    existente.senhaGov = senhaGov;
    existente.pasta = formatarPastaCliente(existente.nome, existente.cpf);

    repo.historico[clienteId] = [
      {
        id: `ev-${Date.now()}`,
        titulo: 'Cadastro atualizado',
        data: dataHoraAgoraBr(),
        autor: autorNome,
        tom: 'info',
        icone: 'edit',
      },
      ...(repo.historico[clienteId] ?? []),
    ];

    return clonar(existente);
  },

  async obterResumosFinanceiros(escritorioId) {
    await aguardarSimulacao(120, 220);
    return clonar(obterRepo(escritorioId).resumosFinanceiros);
  },

  async listarAcervo(escritorioId, clienteId) {
    await aguardarSimulacao(160, 260);
    return clonar(obterRepo(escritorioId).acervo[clienteId] ?? []);
  },

  async listarHistorico(escritorioId, clienteId) {
    await aguardarSimulacao(160, 260);
    return clonar(obterRepo(escritorioId).historico[clienteId] ?? []);
  },

  async revelarSenhaGov(escritorioId, clienteId, autorNome) {
    await aguardarSimulacao(220, 340);
    const repo = obterRepo(escritorioId);
    const senha = repo.senhasGov[clienteId];
    if (!senha) {
      throw new Error('Senha Gov não cadastrada');
    }
    const evento: EventoHistoricoCliente = {
      id: `ev-gov-${Date.now()}`,
      titulo: 'Senha Gov visualizada',
      data: dataHoraAgoraBr(),
      autor: autorNome,
      tom: 'alerta',
      icone: 'eye',
    };
    repo.historico[clienteId] = [evento, ...(repo.historico[clienteId] ?? [])];
    return { senha, evento: clonar(evento) };
  },

  async listarCadastrosApp(escritorioId, filtros?: FiltrosCadastroApp) {
    await aguardarSimulacao(200, 340);
    const repo = obterRepo(escritorioId);
    let lista = [...repo.cadastrosApp];

    if (filtros?.situacao) {
      lista = lista.filter((c) => c.situacao === filtros.situacao);
    }
    if (filtros?.regiaoId) {
      lista = lista.filter((c) => c.regiaoId === filtros.regiaoId);
    }
    if (filtros?.funcionarioId) {
      lista = lista.filter((c) => c.funcionarioId === filtros.funcionarioId);
    }

    // Mais antigos primeiro
    lista.sort((a, b) => a.recebidoEm.localeCompare(b.recebidoEm));
    return clonar(lista);
  },

  async contarPendentesApp(escritorioId) {
    await aguardarSimulacao(80, 140);
    const repo = obterRepo(escritorioId);
    return repo.cadastrosApp.filter((c) => c.situacao === 'em_analise').length;
  },

  async atualizarChecklistApp(escritorioId, cadastroId, checklist) {
    await aguardarSimulacao(120, 200);
    const repo = obterRepo(escritorioId);
    const item = repo.cadastrosApp.find((c) => c.id === cadastroId);
    if (!item) throw new Error('Cadastro do APP não encontrado');
    item.checklist = clonar(checklist);
    return clonar(item);
  },

  async aprovar(escritorioId, cadastroId, autorNome) {
    await aguardarSimulacao(260, 420);
    const repo = obterRepo(escritorioId);
    const item = repo.cadastrosApp.find((c) => c.id === cadastroId);
    if (!item) throw new Error('Cadastro do APP não encontrado');
    if (item.situacao !== 'em_analise') {
      throw new Error('Somente cadastros em análise podem ser aprovados');
    }
    if (!checklistCompleto(item.checklist)) {
      throw new Error('Conclua todos os itens do checklist antes de aprovar');
    }

    const cpfDigitos = limparCpf(item.dados.cpf ?? '');
    if (!cpfDigitos) {
      throw new Error('CPF ausente no cadastro do APP');
    }

    const existente =
      (item.clienteExistenteId
        ? repo.clientes.find((c) => c.id === item.clienteExistenteId)
        : undefined) ??
      repo.clientes.find((c) => limparCpf(c.cpf) === cpfDigitos);

    let clienteResultado: Cliente;
    let atualizado = false;

    if (existente) {
      atualizado = true;
      existente.nome = item.dados.nome ?? existente.nome;
      existente.telefone = item.dados.telefone ?? existente.telefone;
      existente.regiaoId = item.dados.regiaoId ?? existente.regiaoId;
      existente.localidade = item.dados.localidade ?? existente.localidade;
      existente.endereco = {
        ...existente.endereco,
        ...(item.dados.endereco ?? {}),
      };
      if (item.dados.senhaGov) {
        existente.senhaGov = { ...item.dados.senhaGov };
        if (!repo.senhasGov[existente.id]) {
          repo.senhasGov[existente.id] = `AppGov#${existente.id.slice(-2)}26!`;
        }
      }
      existente.pasta = formatarPastaCliente(existente.nome, existente.cpf);

      repo.historico[existente.id] = [
        {
          id: `ev-app-upd-${Date.now()}`,
          titulo: `Cadastro atualizado via validação do APP (${item.versao}º envio)`,
          data: dataHoraAgoraBr(),
          autor: autorNome,
          tom: 'sucesso',
          icone: 'check-circle',
        },
        ...(repo.historico[existente.id] ?? []),
      ];
      clienteResultado = existente;
    } else {
      const novoId = `cli-app-${Date.now()}`;
      const cpfFormatado = mascararCpf(cpfDigitos);
      const nome = item.dados.nome ?? 'Cliente APP';
      const pasta = formatarPastaCliente(nome, cpfFormatado);
      const hoje = dataHojeIso();

      const novoCliente: Cliente = {
        id: novoId,
        escritorioId,
        cpf: cpfFormatado,
        nome,
        telefone: item.dados.telefone ?? '',
        endereco: { ...(item.dados.endereco ?? {}) },
        regiaoId: item.dados.regiaoId ?? item.regiaoId,
        localidade: item.dados.localidade,
        origem: 'APP de Campo',
        senhaGov: item.dados.senhaGov ? { ...item.dados.senhaGov } : undefined,
        pasta,
        situacao: 'ativo',
        criadoEm: hoje,
        criadoPor: item.funcionarioNome,
      };

      repo.clientes.unshift(novoCliente);
      if (novoCliente.senhaGov?.definida) {
        repo.senhasGov[novoId] = `AppGov#${String(Date.now()).slice(-4)}!`;
      }
      repo.resumosFinanceiros[novoId] = {
        saldoRemanescente: 0,
        servicosAtivos: ['defeso'],
      };
      repo.acervo[novoId] = item.arquivos
        .filter((a) => a.situacao === 'recebido' && a.nomeArquivo)
        .map((a, idx) => ({
          id: `arq-${novoId}-${idx}`,
          servico: 'Cadastro Geral (APP)',
          nomeArquivo: a.nomeArquivo as string,
          tipo: a.tipo,
          atualizadoEm: hoje,
        }));
      repo.historico[novoId] = [
        {
          id: `ev-app-new-${Date.now()}`,
          titulo: `Cadastro aprovado na validação do APP (${item.versao}º envio)`,
          descricao: `Enviado por ${item.funcionarioNome}`,
          data: dataHoraAgoraBr(),
          autor: autorNome,
          tom: 'sucesso',
          icone: 'check-circle',
        },
      ];
      clienteResultado = novoCliente;
    }

    item.situacao = 'aprovado';
    item.clienteExistenteId = clienteResultado.id;

    return {
      cadastro: clonar(item),
      cliente: clonar(clienteResultado),
      atualizado,
    };
  },

  async aprovarEmLote(escritorioId, cadastroIds, autorNome) {
    const repo = obterRepo(escritorioId);
    const alvos = cadastroIds
      .map((id) => repo.cadastrosApp.find((c) => c.id === id))
      .filter((c): c is CadastroApp => Boolean(c));

    if (alvos.length === 0) {
      throw new Error('Selecione ao menos um cadastro');
    }

    for (const item of alvos) {
      if (item.situacao !== 'em_analise') {
        throw new Error(`${item.dados.nome ?? item.id}: não está em análise`);
      }
      if (!checklistCompleto(item.checklist)) {
        throw new Error(
          `${item.dados.nome ?? item.id}: checklist incompleto`,
        );
      }
    }

    const clientes: Cliente[] = [];
    for (const item of alvos) {
      const res = await this.aprovar(escritorioId, item.id, autorNome);
      clientes.push(res.cliente);
    }
    return { aprovados: clientes.length, clientes };
  },

  async devolver(escritorioId, cadastroId, observacao, _autorNome) {
    await aguardarSimulacao(220, 360);
    const texto = observacao.trim();
    if (!texto) {
      throw new Error('Informe o que deve ser corrigido');
    }
    const repo = obterRepo(escritorioId);
    const item = repo.cadastrosApp.find((c) => c.id === cadastroId);
    if (!item) throw new Error('Cadastro do APP não encontrado');
    item.situacao = 'devolvido';
    item.observacaoDevolucao = texto;
    return clonar(item);
  },

  async encerrar(escritorioId, cadastroId, motivo, _autorNome) {
    await aguardarSimulacao(220, 360);
    const texto = motivo.trim();
    if (!texto) {
      throw new Error('Informe o motivo do encerramento');
    }
    const repo = obterRepo(escritorioId);
    const item = repo.cadastrosApp.find((c) => c.id === cadastroId);
    if (!item) throw new Error('Cadastro do APP não encontrado');
    item.situacao = 'encerrado';
    item.motivoEncerramento = texto;
    return clonar(item);
  },

  async reenviarApp(escritorioId, cadastroId) {
    await aguardarSimulacao(200, 320);
    const repo = obterRepo(escritorioId);
    const item = repo.cadastrosApp.find((c) => c.id === cadastroId);
    if (!item) throw new Error('Cadastro do APP não encontrado');
    item.versao += 1;
    item.situacao = 'em_analise';
    item.recebidoEm = new Date().toISOString();
    item.checklist = item.checklist.map((c) => ({ ...c, marcado: false }));
    return clonar(item);
  },

  async obterConfiguracao(escritorioId) {
    await aguardarSimulacao(160, 260);
    return clonar(obterRepo(escritorioId).configuracao);
  },

  async atualizarConfiguracao(escritorioId, configuracao) {
    await aguardarSimulacao(200, 320);
    const repo = obterRepo(escritorioId);
    repo.configuracao = clonar(configuracao);
    return clonar(repo.configuracao);
  },

  async consultarCep(cep) {
    await aguardarSimulacao(180, 300);
    return consultarCepMock(cep);
  },
};
