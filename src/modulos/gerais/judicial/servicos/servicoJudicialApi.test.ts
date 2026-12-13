import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularSituacaoPrazo,
  gerarCsvJudicial,
  gerarTextoPosicaoMensal,
  mascararCnj,
  ordenarListaJudicial,
  validarCnjOpcional,
} from './codigosJudicial';
import { criarServicoJudicialMock } from './servicoJudicialApi';

test('mascararCnj formata 20 dígitos no padrão CNJ e validarCnjOpcional valida', () => {
  assert.equal(mascararCnj('10045123420254013902'), '1004512-34.2025.4.01.3902');
  assert.equal(validarCnjOpcional(''), null);
  assert.equal(validarCnjOpcional('1004512-34.2025.4.01.3902'), null);
  assert.ok(validarCnjOpcional('12345'));
});

test('calcularSituacaoPrazo classifica atrasado, hoje, em 7 dias, agendado e cumprido', () => {
  const hoje = '2026-05-10';
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-09', cumprido: false }, hoje), 'atrasado');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-10', cumprido: false }, hoje), 'hoje');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-17', cumprido: false }, hoje), 'em_7_dias');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-18', cumprido: false }, hoje), 'agendado');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-01', cumprido: true }, hoje), 'cumprido');
});

test('gerarTextoPosicaoMensal inclui primeiro nome, número, fase, andamentos e próximo passo', () => {
  const texto = gerarTextoPosicaoMensal({
    processoId: 'p1',
    clienteId: 'c1',
    clienteNome: 'MARIA DA CONCEIÇÃO SILVA',
    clienteCpf: '12345678901',
    numero: '1004512-34.2025.4.01.3902',
    tipoAcaoRotulo: 'Aposentadoria por idade rural',
    faseRotulo: 'Audiência agendada',
    andamentosRecentes: [
      { data: '2026-05-01', texto: 'Rol protocolado.' },
    ],
    proximoPasso: 'Audiência em 15/05/2026',
    enviada: false,
    meio: null,
    enviadaEm: null,
  });

  assert.match(texto, /Olá, Maria!/);
  assert.match(texto, /1004512-34\.2025\.4\.01\.3902/);
  assert.match(texto, /Audiência agendada/);
  assert.match(texto, /Rol protocolado/);
  assert.match(texto, /Próximo passo: Audiência em 15\/05\/2026/);
});

test('mock Judicial cobre fluxo completo: lista, receber, prazos, tratar notificação, êxito e posição mensal', async () => {
  const svc = criarServicoJudicialMock('2026-05-10');

  // 1. Lista inicial tem todas as 4 abas populadas e ordena atrasados primeiro
  const andamento = await svc.listarProcessos({ aba: 'andamento' });
  assert.ok(andamento.contagem.a_receber >= 2);
  assert.ok(andamento.contagem.andamento >= 5);
  assert.ok(andamento.contagem.exito >= 2);
  assert.ok(andamento.contagem.encerrado >= 2);
  assert.ok(andamento.itens[0].atrasados > 0);

  // CSV gerado tem BOM e separador ;
  const csv = gerarCsvJudicial('andamento', andamento.itens, '2026-05-10');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(';'));

  // 2. Receber encaminhamento cria processo e reduz contagem de a_receber
  const aReceber = await svc.listarProcessos({ aba: 'a_receber' });
  const maisAntigo = aReceber.itens[0];
  const { processoId } = await svc.receberEncaminhamento(maisAntigo.encaminhamentoId!);
  const aposReceber = await svc.listarProcessos({ aba: 'a_receber' });
  assert.equal(aposReceber.contagem.a_receber, aReceber.contagem.a_receber - 1);

  // 3. Cliente com 2 processos traz irmaos
  const proc1 = await svc.obterProcesso('proc-01');
  assert.equal(proc1.outrosProcessosCliente.length, 2);

  // 4. Tratar notificação registra andamento e cria prazo
  const notifNova = proc1.notificacoes.find((n) => n.situacao === 'nova')!;
  const aposTratar = await svc.tratarNotificacao('proc-01', notifNova.id, {
    resumo: 'Link da audiência enviado à cliente.',
    registrarAndamento: true,
    criarPrazo: {
      tipo: 'compromisso',
      data: '2026-05-14',
      hora: '15:00',
      descricao: 'Reunião preparatória com testemunhas',
    },
  });
  assert.equal(
    aposTratar.notificacoes.find((n) => n.id === notifNova.id)?.situacao,
    'tratada',
  );
  assert.ok(
    aposTratar.andamentos.some((a) =>
      a.texto.includes('Link da audiência enviado à cliente.'),
    ),
  );
  assert.ok(
    aposTratar.prazos.some((pr) =>
      pr.descricao.includes('Reunião preparatória'),
    ),
  );

  // 5. Êxito: primeiro contato muda para contatado; informar recebido muda para recebido
  const aposContato = await svc.adicionarContatoExito('proc-07', {
    data: '2026-05-10',
    meio: 'whatsapp',
    resumo: 'Avisada sobre sentença procedente.',
  });
  assert.equal(aposContato.exito?.situacao, 'contatado');

  const aposRecebimento = await svc.atualizarExito('proc-07', {
    recebido: 14670,
    recebidoEm: '2026-05-10',
  });
  assert.equal(aposRecebimento.exito?.situacao, 'recebido');

  // 6. Posição mensal marca e desmarca envio
  await svc.marcarPosicaoEnviada(processoId, '2026-05', 'whatsapp');
  const listaPos = await svc.listarPosicaoMensal('2026-05', false);
  assert.equal(listaPos.find((x) => x.processoId === processoId)?.enviada, true);
  await svc.desmarcarPosicaoEnviada(processoId, '2026-05');
  const listaPos2 = await svc.listarPosicaoMensal('2026-05', false);
  assert.equal(listaPos2.find((x) => x.processoId === processoId)?.enviada, false);

  // 7. Ordenação em andamento preserva atrasados antes de prazos futuros
  const ord = ordenarListaJudicial(andamento.itens, 'andamento');
  assert.ok(ord[0].atrasados > 0);
});
