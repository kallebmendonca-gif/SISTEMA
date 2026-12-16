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
    if (!corpo?.nome?.trim()) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { nome: 'Informe o nome da região.' });
    const codigo = Math.max(0, ...REGIOES.map((x) => Number(x.codigo) || 0)) + 1;
    const r = { id: novoId('reg'), codigo: String(codigo), nome: corpo.nome.trim(), ativa: true };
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
