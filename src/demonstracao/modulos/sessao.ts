// sessão, "eu" e regiões: o mínimo para entrar no sistema como gestor
import { CONFIG_ESCRITORIO, ESCRITORIO, EQUIPE, EU_ID, REGIOES } from '../base';
import { falhar, novoId, rota } from '../servidor';

function tokens() {
  return {
    access_token: 'demo-acesso',
    refresh_token: 'demo-renovacao',
    expira_em: Math.floor(Date.now() / 1000) + 12 * 3600,
  };
}

const eu = EQUIPE.find((p) => p.id === EU_ID)!;

export const rotasSessao = [
  rota('POST', '/sessao', () => ({ ...tokens(), usuario: { id: eu.id, nome: eu.nome, email: eu.email } })),
  rota('POST', '/sessao/renovar', () => tokens()),
  rota('POST', '/sessao/sair', () => undefined),
  rota('POST', '/sessao/senha', () => undefined),
  rota('GET', '/eu', () => ({
    usuario: {
      id: eu.id,
      nome: eu.nome,
      email: eu.email,
      cpf: eu.cpf,
      permissoes: [{ chave: '*' }],
      regioes: REGIOES.map((r) => r.id),
    },
    escritorio: { ...ESCRITORIO, config: CONFIG_ESCRITORIO },
  })),
  rota('GET', '/regioes', () => ({ regioes: REGIOES })),
  rota('POST', '/regioes', ({ corpo }) => {
    if (!corpo?.nome?.trim()) falhar(422, 'validacao', 'Informe o nome.', { nome: 'Obrigatório' });
    const r = { id: novoId('reg'), codigo: String(corpo.codigo ?? corpo.nome).slice(0, 3).toUpperCase(), nome: corpo.nome, ativa: true };
    REGIOES.push(r);
    return { regiao: r };
  }),
  rota('PATCH', '/regioes/:id', ({ params, corpo }) => {
    const r = REGIOES.find((x) => x.id === params.id);
    if (!r) falhar(404, 'nao_encontrado', 'Região não encontrada.');
    Object.assign(r, corpo);
    return { regiao: r };
  }),
];
