import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { passosDaTrilha, reprovacoesAnteriores, vaiParaCadastro } from './ConferenciaGuiada';

describe('ConferenciaGuiada — passos da trilha', () => {
  // a lista do Defeso como está configurada
  const itens = [
    { id: 'nivel_conta', rotulo: 'Nível da conta', documentos: [] },
    { id: 'documento', rotulo: 'Documento de identificação', documentos: ['RG'] },
    { id: 'video', rotulo: 'Vídeo', documentos: ['VIDEO ACEITE'] },
    { id: 'dados', rotulo: 'Dados pessoais e endereço', documentos: [] },
    { id: 'sigess', rotulo: 'SIGESS', documentos: [] },
    { id: 'sem_vinculo', rotulo: 'Sem vínculo (CNIS, MTE e REDSIM)', documentos: [] },
    { id: 'cadunico', rotulo: 'CadÚnico', documentos: [] },
  ];
  it('conta gov.br e consultas num passo, os documentos noutro; dados vão para o cadastro', () => {
    const passos = passosDaTrilha(itens);
    assert.deepEqual(passos.map((p) => p.rotulo), ['Consultas', 'Documentos']);
    assert.deepEqual(passos[0].itens.map((i) => i.id), ['nivel_conta', 'sigess', 'sem_vinculo', 'cadunico']);
    assert.equal(passos[1].itens.length, 2);
    assert.equal(vaiParaCadastro(itens[3]), true);
    assert.equal(vaiParaCadastro(itens[0]), false);
  });
});

describe('ConferenciaGuiada — versões anteriores na etapa que originou', () => {
  it('só as reprovações deste item, com a versão', () => {
    const anteriores = [
      { versao: 1, situacao: 'devolvido', reprovados: [{ id: 'sigess', motivo: 'Não cadastrado.' }] },
      { versao: 2, situacao: 'devolvido', reprovados: [{ id: 'video', motivo: 'Sem áudio.' }, { id: 'sigess', motivo: 'Ainda pendente.' }] },
    ];
    assert.deepEqual(reprovacoesAnteriores(anteriores, 'sigess'), [
      { versao: 1, motivo: 'Não cadastrado.' },
      { versao: 2, motivo: 'Ainda pendente.' },
    ]);
    assert.deepEqual(reprovacoesAnteriores(anteriores, 'foto'), []);
  });
});
