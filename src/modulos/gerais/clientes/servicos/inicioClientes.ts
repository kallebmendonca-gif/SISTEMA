import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { servicoClientes } from './provedorClientes';

export async function buscarInicioClientes(config: ConfigEscritorio): Promise<ResumoInicio> {
  const [app, express] = await Promise.all([
    servicoClientes.listarCadastrosApp(config.escritorio.id, { situacao: 'em_analise' }),
    servicoClientes.listarExpressRespostas(config.escritorio.id, { situacao: 'reservado' }),
  ]);
  return {
    casos: [],
    filas: [
      { rotulo: 'Cadastros a validar', total: app.length, regioes: app.map((c) => c.regiaoId), caminho: '/clientes?aba=validacao' },
      { rotulo: 'Respostas do Express', total: express.length, regioes: express.map((r) => r.regiaoId ?? null), caminho: '/clientes?aba=validacao' },
    ],
  };
}
