import type { EstadoVinculo, PessoaEquipe, TipoVinculoChave } from '../../tipos';

export interface ServicoEquipe {
  listarPessoas(escritorioId: string): Promise<PessoaEquipe[]>;
  obterPessoa(escritorioId: string, pessoaId: string): Promise<PessoaEquipe | null>;
  alterarEstadoVinculo(
    escritorioId: string,
    pessoaId: string,
    tipoVinculo: TipoVinculoChave,
    novoEstado: EstadoVinculo,
  ): Promise<PessoaEquipe>;
}
