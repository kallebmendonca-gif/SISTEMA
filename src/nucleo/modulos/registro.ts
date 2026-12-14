import { manifestoClientes } from '../../modulos/gerais/clientes/manifesto';
import { manifestoCloser } from '../../modulos/gerais/closer/manifesto';
import { manifestoControladoria } from '../../modulos/gerais/controladoria/manifesto';
import { manifestoCobranca } from '../../modulos/gerais/cobranca/manifesto';
import { manifestoFinanceiro } from '../../modulos/gerais/financeiro/manifesto';
import { manifestoGestor } from '../../modulos/gerais/gestor/manifesto';
import { manifestoIndicadores } from '../../modulos/gerais/indicadores/manifesto';
import { manifestoJudicial } from '../../modulos/gerais/judicial/manifesto';
import { manifestoRecursos } from '../../modulos/gerais/recursos/manifesto';
import { manifestoRegras } from '../../modulos/gerais/regras/manifesto';
import { manifestoRh } from '../../modulos/gerais/rh/manifesto';
import { manifestoDefeso } from '../../modulos/verticais/defeso/manifesto';
import { manifestoPrevidenciario } from '../../modulos/verticais/previdenciario/manifesto';
import type { ManifestoModulo } from '../tipos';

// Unico arquivo do sistema que lista todos os modulos disponiveis.
// Menu, rotas, cartoes do Inicio e catalogo de permissoes sao gerados a partir daqui.
export const MANIFESTOS_MODULOS: ManifestoModulo[] = [
  // Verticais
  manifestoDefeso,
  manifestoPrevidenciario,
  // Operacao (Gerais)
  manifestoClientes,
  manifestoControladoria,
  manifestoRecursos,
  manifestoJudicial,
  manifestoCloser,
  manifestoIndicadores,
  manifestoCobranca,
  // Gestao (Gerais)
  manifestoFinanceiro,
  manifestoRh,
  manifestoRegras,
  manifestoGestor,
];
