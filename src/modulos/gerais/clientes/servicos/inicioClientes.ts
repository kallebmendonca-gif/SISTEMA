import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { servicoClientes } from './provedorClientes';

export async function buscarInicioClientes(config: ConfigEscritorio): Promise<ResumoInicio> {
  const [app, express] = await Promise.all([
    servicoClientes.contarCadastrosApp(config.escritorio.id),
    servicoClientes.contarExpressRespostas(config.escritorio.id),
  ]);
  return {
    casos: [],
    filas: [
      { rotulo: 'Cadastros a validar', total: app.emAnalise, caminho: '/clientes?aba=validacao' },
      { rotulo: 'Respostas do Express', total: express.reservado, caminho: '/clientes?aba=validacao' },
    ],
  };
}
