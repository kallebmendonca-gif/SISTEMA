import assert from 'node:assert/strict';
import test from 'node:test';
import type { ServicoCobranca, TituloCobranca } from '../servicos/servicoCobrancaApi';
import { agruparPorServico, descricaoNoServico } from './ServicosDaFicha';

test('títulos por serviço: com cobrança primeiro, acordos e avulsos depois, sem cobrança no fim', () => {
  const s = (id: string, titulo: string, moduloNome: string) => ({ id, titulo, moduloNome, numero: null }) as ServicoCobranca;
  const t = (id: string, servicoId: string | null, doAcordo = false) => ({ id, servicoId, doAcordo }) as TituloCobranca;
  const g = agruparPorServico({
    servicos: [s('a', 'Salário-Maternidade', 'Previdenciário'), s('b', 'Defeso 2024-2025', 'Defeso')],
    titulos: [t('1', 'b'), t('2', null), t('3', null, true)],
  });
  assert.deepEqual(g.map((x) => [x.titulo, x.detalhe, x.titulos.length]), [
    ['Defeso 2024-2025', '', 1],
    ['Acordos', '', 1],
    ['Títulos avulsos', '', 1],
    ['Salário-Maternidade', 'Previdenciário', 0],
  ]);
  assert.equal(descricaoNoServico('Defeso 2024-2025 · parcela 1', 'Defeso 2024-2025'), 'Parcela 1');
  assert.equal(descricaoNoServico('Honorários de êxito', 'Processo judicial'), 'Honorários de êxito');
});
