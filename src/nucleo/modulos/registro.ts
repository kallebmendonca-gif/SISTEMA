import { manifestoAplicativo } from '../../modulos/gerais/aplicativo/manifesto';
import { manifestoAtendimento } from '../../modulos/gerais/atendimento/manifesto';
import { manifestoClientes } from '../../modulos/gerais/clientes/manifesto';
import { manifestoCloser } from '../../modulos/gerais/closer/manifesto';
import { manifestoCrm } from '../../modulos/gerais/crm/manifesto';
import { manifestoDp } from '../../modulos/gerais/dp/manifesto';
import { manifestoControladoria } from '../../modulos/gerais/controladoria/manifesto';
import { manifestoCobranca } from '../../modulos/gerais/cobranca/manifesto';
import { manifestoComissoes } from '../../modulos/gerais/comissoes/manifesto';
import { manifestoGed } from '../../modulos/gerais/ged/manifesto';
import { manifestoGestor } from '../../modulos/gerais/gestor/manifesto';
import { manifestoEquipe } from '../../modulos/gerais/equipe/manifesto';
import { manifestoFinanceiro } from '../../modulos/gerais/financeiro/manifesto';
import { manifestoJudicial } from '../../modulos/gerais/judicial/manifesto';
import { manifestoRecursos } from '../../modulos/gerais/recursos/manifesto';
import { manifestoRegras } from '../../modulos/gerais/regras/manifesto';
import { manifestoRh } from '../../modulos/gerais/rh/manifesto';
import { manifestoDefeso } from '../../modulos/verticais/defeso/manifesto';
import { manifestoPrevidenciario } from '../../modulos/verticais/previdenciario/manifesto';
import type { ManifestoModulo } from '../tipos';

// Unico arquivo do sistema que lista todos os modulos disponiveis.
// Menu, rotas, dados do Inicio e catalogo de permissoes sao gerados a partir daqui.
// A ordem e a do menu, dentro de cada grupo.
export const MANIFESTOS_MODULOS: ManifestoModulo[] = [
  manifestoClientes,
  // Casos
  manifestoDefeso,
  manifestoPrevidenciario,
  manifestoJudicial,
  manifestoRecursos,
  // Conferencia
  manifestoGed,
  manifestoControladoria,
  // Relacionamento
  manifestoAtendimento,
  manifestoCrm,
  manifestoCloser,
  manifestoEquipe,
  // Financeiro
  manifestoFinanceiro,
  manifestoCobranca,
  manifestoComissoes,
  // Escritorio
  manifestoRh,
  manifestoDp,
  manifestoRegras,
  manifestoAplicativo,
  manifestoGestor,
];
