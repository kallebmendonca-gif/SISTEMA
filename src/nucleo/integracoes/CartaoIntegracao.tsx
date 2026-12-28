import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  ListaCamposLeitura,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../design-system';
import {
  NOME_INTEGRACAO,
  servicoIntegracoes,
  type ConfigsIntegracao,
  type IdIntegracao,
  type Integracao,
} from './servicoIntegracoes';

const AMBIENTE = { sandbox: 'Teste', producao: 'Produção' } as const;
const TIPO_ASAAS = { UNDEFINED: 'Pix, boleto ou cartão', PIX: 'Pix', BOLETO: 'Boleto' } as const;

/** a rotina grava as contagens em JSON ({"novas":2}); uma mensagem comum fica como veio */
function lerDetalhe(detalhe: string): string {
  if (!detalhe.startsWith('{')) return detalhe;
  try {
    const nomes: Record<string, string> = { historico: 'do histórico' };
    return Object.entries(JSON.parse(detalhe) as Record<string, unknown>)
      .map(([k, v]) => `${v} ${nomes[k] ?? k}`)
      .join(' · ');
  } catch {
    return detalhe;
  }
}

function Estado({ integracao }: { integracao: Integracao }) {
  const e = integracao.estado;
  if (!e) return null;
  const quando = `${formatarDataBr(e.executadoEm.slice(0, 10))} ${e.executadoEm.slice(11, 16)}`;
  return (
    <p className={`text-xs ${e.ok ? 'text-texto-suave' : 'text-perigo'}`}>
      {quando}
      {e.detalhe ? ` · ${lerDetalhe(e.detalhe)}` : ''}
    </p>
  );
}

interface PropriedadesCartao {
  integracao: Integracao;
  ufs: string[];
  podeEditar: boolean;
  aoSalvar: (i: Integracao) => void;
}

let sequenciaOab = 0;

function CartaoIntegracao({ integracao, ufs, podeEditar, aoSalvar }: PropriedadesCartao) {
  const { notificar } = useAviso();
  const edicao = useModoEdicao<Record<string, any>>(integracao.config as Record<string, any>);
  const r = edicao.rascunho;
  const c = integracao.config as Record<string, any>;
  const id = integracao.id;
  const mudar = (campo: string, valor: unknown) => {
    edicao.atualizarCampo(campo, valor);
    edicao.limparErro(campo);
  };
  const campo = (rotulo: string, chave: string, extra: Partial<Parameters<typeof Campo>[0]> = {}) => (
    <Campo
      rotulo={rotulo}
      caixa="livre"
      disabled={edicao.salvando}
      valor={String(r[chave] ?? '')}
      aoMudar={(v) => mudar(chave, v)}
      erro={edicao.erros[chave]}
      {...extra}
    />
  );

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const config = await servicoIntegracoes.salvar(id, rascunho as ConfigsIntegracao[typeof id]);
      aoSalvar({ ...integracao, config });
      notificar({ tom: 'sucesso', titulo: `${NOME_INTEGRACAO[id]} salvo` });
      return config as Record<string, any>;
    });
  }

  const leitura = (
    <div className="space-y-3">
      <ListaCamposLeitura colunas={3}>
        {integracao.chave !== null && <CampoLeitura rotulo="Chave" valor={integracao.chave ? 'Nos segredos' : 'Sem chave'} />}
        {id === 'datajud' && <CampoLeitura rotulo="Processos por execução" valor={String(c.porRotina)} tabular />}
        {id === 'djen' && <CampoLeitura rotulo="Dias consultados" valor={String(c.dias)} tabular />}
        {id === 'djen' && <CampoLeitura rotulo="Histórico desde" valor={formatarDataBr(String(c.historicoDesde ?? ''))} tabular />}
        {id === 'djen' && (
          <CampoLeitura rotulo="OABs" valor={(c.oabs as { numero: string; uf: string }[]).map((o) => `${o.numero}/${o.uf}`).join(', ')} />
        )}
        {id === 'asaas' && <CampoLeitura rotulo="Ambiente" valor={AMBIENTE[c.ambiente as keyof typeof AMBIENTE]} />}
        {id === 'asaas' && <CampoLeitura rotulo="Cobrança" valor={TIPO_ASAAS[c.tipo as keyof typeof TIPO_ASAAS]} />}
        {id === 'whatsapp' && <CampoLeitura rotulo="Identificador do número" valor={c.telefoneId} tabular />}
        {id === 'whatsapp' && <CampoLeitura rotulo="Idioma dos modelos" valor={c.idioma} />}
        {id === 'sms' && <CampoLeitura rotulo="Número do celular" valor={c.remetente} tabular />}
        {id === 'email' && <CampoLeitura rotulo="Remetente" valor={c.remetente} />}
        {id === 'email' && <CampoLeitura rotulo="Assunto" valor={c.assunto} />}
      </ListaCamposLeitura>
      <Estado integracao={integracao} />
    </div>
  );

  const oabs = (r.oabs ?? []) as { numero: string; uf: string; chave?: string }[];
  const edicaoConteudo = (
    <div className="space-y-4">
      <Alternador rotulo="Ligada" ligado={Boolean(r.ativo)} desabilitado={edicao.salvando} aoMudar={(v) => mudar('ativo', v)} />
      {edicao.erros.ativo && <p className="text-sm text-perigo">{edicao.erros.ativo}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {id === 'datajud' &&
          campo('Processos por execução', 'porRotina', {
            inputMode: 'numeric',
            maxCaracteres: 3,
            aoMudar: (v) => mudar('porRotina', Number(v.replace(/\D/g, '')) || 0),
          })}
        {id === 'djen' &&
          campo('Dias consultados', 'dias', {
            inputMode: 'numeric',
            maxCaracteres: 2,
            aoMudar: (v) => mudar('dias', Number(v.replace(/\D/g, '')) || 0),
          })}
        {id === 'djen' && campo('Histórico desde', 'historicoDesde', { tipo: 'data' })}
        {id === 'asaas' && (
          <>
            <Selecao
              rotulo="Ambiente"
              valor={r.ambiente}
              aoMudar={(v) => mudar('ambiente', v)}
              opcoes={Object.entries(AMBIENTE).map(([valor, rotulo]) => ({ valor, rotulo }))}
            />
            <Selecao
              rotulo="Cobrança"
              valor={r.tipo}
              aoMudar={(v) => mudar('tipo', v)}
              opcoes={Object.entries(TIPO_ASAAS).map(([valor, rotulo]) => ({ valor, rotulo }))}
            />
          </>
        )}
        {id === 'whatsapp' && (
          <>
            {campo('Identificador do número', 'telefoneId', { inputMode: 'numeric', maxCaracteres: 40 })}
            {campo('Idioma dos modelos', 'idioma', { maxCaracteres: 10 })}
          </>
        )}
        {id === 'sms' && campo('Número do celular', 'remetente', { inputMode: 'tel', maxCaracteres: 20, placeholder: '+55 94 99999-0000' })}
        {id === 'email' && (
          <>
            {campo('Remetente', 'remetente', { maxCaracteres: 200, placeholder: 'Escritório <cobranca@dominio.com.br>' })}
            {campo('Assunto', 'assunto', { maxCaracteres: 200 })}
          </>
        )}
      </div>
      {id === 'djen' && (
        <div className="space-y-2">
          {edicao.erros.oabs && <p className="text-sm text-perigo">{edicao.erros.oabs}</p>}
          {oabs.map((o, i) => (
            <div key={o.chave ?? `${o.numero}-${o.uf}-${i}`} className="flex items-end gap-2">
              <Campo
                rotulo="OAB"
                caixa="livre"
                inputMode="numeric"
                maxCaracteres={10}
                className="w-40"
                valor={o.numero}
                aoMudar={(v) => mudar('oabs', oabs.map((x, j) => (j === i ? { ...x, numero: v.replace(/\D/g, '') } : x)))}
              />
              <Selecao
                rotulo="UF"
                className="w-28"
                valor={o.uf}
                aoMudar={(v) => mudar('oabs', oabs.map((x, j) => (j === i ? { ...x, uf: v } : x)))}
                opcoes={ufs.map((uf) => ({ valor: uf, rotulo: uf }))}
              />
              <Botao
                variante="fantasma"
                tamanho="sm"
                icone="trash"
                apenasIcone
                aria-label="Remover OAB"
                onClick={() => mudar('oabs', oabs.filter((_, j) => j !== i))}
              />
            </div>
          ))}
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="plus"
            onClick={() => mudar('oabs', [...oabs, { numero: '', uf: 'CE', chave: `nova_${++sequenciaOab}` }])}
          >
            OAB
          </Botao>
        </div>
      )}
    </div>
  );

  return (
    <CartaoEditavel
      titulo={NOME_INTEGRACAO[id]}
      acoesCabecalho={
        !c.ativo ? (
          <Selo tom="neutro">
            Desligada
          </Selo>
        ) : integracao.estado && !integracao.estado.ok ? (
          <Selo tom="perigo">
            Com erro
          </Selo>
        ) : (
          <Selo tom="sucesso">
            Ligada
          </Selo>
        )
      }
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={leitura}
      edicao={edicaoConteudo}
    />
  );
}

/** Os cartões das integrações pedidas, cada um com seu Editar. */
export function CartoesIntegracoes({ ids, podeEditar }: { ids: IdIntegracao[]; podeEditar: boolean }) {
  const [dados, definirDados] = useState<{ integracoes: Integracao[]; ufs: string[] } | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  async function carregar() {
    definirErro(null);
    try {
      definirDados(await servicoIntegracoes.listar());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!dados) return <EstadoCarregando />;
  return (
    <>
      {ids.flatMap((id) => {
        const integracao = dados.integracoes.find((i) => i.id === id);
        return integracao
          ? [
              <CartaoIntegracao
                key={id}
                integracao={integracao}
                ufs={dados.ufs}
                podeEditar={podeEditar}
                aoSalvar={(nova) =>
                  definirDados((d) => d && { ...d, integracoes: d.integracoes.map((i) => (i.id === nova.id ? nova : i)) })
                }
              />,
            ]
          : [];
      })}
    </>
  );
}
