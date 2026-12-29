import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  atrasado,
  csvRelatorio,
  faixasEmTexto,
  formatarCronometro,
  formatarMinutos,
  intervaloDoPeriodo,
  lerFaixas,
} from './codigosAtendimento';

describe('atendimento', () => {
  it('lê e escreve as faixas de horário', () => {
    const faixas = [
      { de: '07:30', ate: '12:00' },
      { de: '14:00', ate: '17:30' },
    ];
    assert.deepEqual(lerFaixas('07:30-12:00, 14:00-17:30'), faixas);
    assert.deepEqual(lerFaixas('7:30 às 12; 14 - 17:30'), faixas);
    assert.deepEqual(lerFaixas(faixasEmTexto(faixas)), faixas);
    assert.deepEqual(lerFaixas(''), []);
  });

  it('formata tempos', () => {
    assert.deepEqual([null, 4.6, 60, 75].map(formatarMinutos), ['—', '5 min', '1 h', '1 h 15 min']);
    assert.deepEqual([65, 3661].map(formatarCronometro), ['01:05', '1:01:01']);
  });

  it('atrasado é só o marcado cuja hora passou', () => {
    const a = { dia: '2026-12-21', hora: '09:00', situacao: 'marcado' as const };
    assert.equal(atrasado(a, '2026-12-21', '09:30'), true);
    assert.equal(atrasado(a, '2026-12-21', '08:30'), false);
    assert.equal(atrasado({ ...a, situacao: 'chegou' }, '2026-12-21', '09:30'), false);
  });

  it('períodos incluem hoje', () => {
    assert.deepEqual(intervaloDoPeriodo('7', '2026-12-21'), { de: '2026-12-15', ate: '2026-12-21' });
    assert.deepEqual(intervaloDoPeriodo('mes', '2026-12-21'), { de: '2026-12-01', ate: '2026-12-21' });
  });

  it('a planilha usa vírgula decimal e o horário de Brasília', () => {
    const csv = csvRelatorio([
      {
        codigo: 'N001', dia: '2026-12-21', base: 'VIGIA', setor: 'GERAL', prioridade: 'NORMAL', atendente: 'ANA', guiche: 'GUICHÊ 1',
        entrouEm: '2026-12-21T11:05:00Z', espera: 4.5, duracao: null, resultado: 'ausente',
      },
    ]);
    assert.ok(csv.endsWith('N001;21/12/2026;08:05;VIGIA;GERAL;NORMAL;ANA;GUICHÊ 1;4,5;;Ausente'));
  });
});
