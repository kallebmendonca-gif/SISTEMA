import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  ParceiroEquipe,
  PayloadSalvarParceiroEquipe,
  RegiaoApi,
  TipoParceiroEquipe,
} from '../../../../nucleo/tipos';
import {
  OPCOES_TIPO_PARCEIRO,
  ROTULO_TIPO_PARCEIRO,
  filtrarRegioesParaSelecao,
} from '../servicos/regrasEquipe';

interface PropriedadesCartaoParceiroPessoa {
  parceiro: ParceiroEquipe | null | undefined;
  regioesDisponiveis: RegiaoApi[];
  podeEditar: boolean;
  aoSalvarParceiro: (
    dados: PayloadSalvarParceiroEquipe,
  ) => Promise<ParceiroEquipe | null>;
}

export function CartaoParceiroPessoa({
  parceiro,
  regioesDisponiveis,
  podeEditar,
  aoSalvarParceiro,
}: PropriedadesCartaoParceiroPessoa) {
  const { notificar } = useAviso();

  const temParceiro = Boolean(parceiro);

  const [editando, definirEditando] = useState(false);
  const [tipo, definirTipo] = useState<TipoParceiroEquipe | ''>(
    parceiro?.tipo ?? '',
  );
  const [regiaoId, definirRegiaoId] = useState(parceiro?.regiaoId ?? '');
  const [ativo, definirAtivo] = useState(parceiro?.ativo ?? true);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  function sincronizar(alvo: ParceiroEquipe | null | undefined) {
    definirTipo(alvo?.tipo ?? 'prospectador');
    definirRegiaoId(alvo?.regiaoId ?? '');
    definirAtivo(alvo?.ativo ?? true);
    definirErros({});
    definirErroGeral(null);
  }

  useEffect(() => {
    sincronizar(parceiro);
  }, [parceiro]);

  const opcoesRegiao = useMemo(() => {
    const filtradas = filtrarRegioesParaSelecao(
      regioesDisponiveis,
      parceiro?.regiaoId ? [parceiro.regiaoId] : [],
    );
    const lista = filtradas.map((r) => {
      const base = r.codigo ? `${r.nome} (${r.codigo})` : r.nome;
      return {
        valor: r.id,
        rotulo: r.ativa === false ? `${base} — Inativa` : base,
      };
    });
    if (
      parceiro?.regiaoId &&
      parceiro.regiao &&
      !lista.some((o) => o.valor === parceiro.regiaoId)
    ) {
      lista.push({
        valor: parceiro.regiaoId,
        rotulo: `${parceiro.regiao} — Inativa`,
      });
    }
    return [{ valor: '', rotulo: 'Nenhuma' }, ...lista];
  }, [regioesDisponiveis, parceiro?.regiaoId, parceiro?.regiao]);

  function abrirEdicao() {
    sincronizar(parceiro);
    definirEditando(true);
  }

  function cancelar() {
    sincronizar(parceiro);
    definirEditando(false);
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    if (!tipo) {
      definirErros({ tipo: 'Selecione o tipo.' });
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      await aoSalvarParceiro({
        tipo,
        regiao_id: regiaoId || null,
        ativo,
      });
      notificar({
        tom: 'sucesso',
        titulo: temParceiro ? 'Parceiro atualizado' : 'Incluído como parceiro',
      });
      definirEditando(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error
            ? e.message
            : 'Não foi possível salvar os dados do parceiro.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Parceiro"
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            {parceiro && (
              <Selo tom={parceiro.ativo ? 'sucesso' : 'neutro'}>
                {parceiro.ativo ? 'Ativo' : 'Inativo'}
              </Selo>
            )}

            {podeEditar && !editando && temParceiro && (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="edit"
                onClick={abrirEdicao}
              >
                Editar
              </Botao>
            )}

            {podeEditar && !editando && !temParceiro && (
              <Botao
                variante="primaria"
                tamanho="sm"
                icone="plus"
                onClick={abrirEdicao}
              >
                Incluir como parceiro
              </Botao>
            )}
          </div>
        }
      />

      <CorpoCartao>
        {editando ? (
          <form
            onSubmit={(e) => void submeter(e)}
            noValidate
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Selecao
                rotulo="Tipo"
                obrigatorio
                valor={tipo}
                aoMudar={(v) => {
                  definirTipo((v || '') as TipoParceiroEquipe | '');
                  if (erros.tipo) definirErros((a) => ({ ...a, tipo: '' }));
                }}
                erro={erros.tipo}
                opcoes={OPCOES_TIPO_PARCEIRO.map((o) => ({
                  valor: o.valor,
                  rotulo: o.rotulo,
                }))}
              />

              <Selecao
                rotulo="Região"
                valor={regiaoId}
                aoMudar={(v) => {
                  definirRegiaoId(v);
                  if (erros.regiao_id) {
                    definirErros((a) => ({ ...a, regiao_id: '' }));
                  }
                }}
                erro={erros.regiao_id}
                opcoes={opcoesRegiao}
              />

              <div className="sm:col-span-2 pt-1">
                <Alternador
                  ligado={ativo}
                  aoMudar={definirAtivo}
                  rotulo="Ativo"
                  desabilitado={salvando}
                />
              </div>
            </div>

            {erroGeral && (
              <p
                role="alert"
                className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
              >
                {erroGeral}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <Botao
                variante="secundaria"
                disabled={salvando}
                onClick={cancelar}
              >
                Cancelar
              </Botao>
              <Botao type="submit" variante="primaria" carregando={salvando}>
                Salvar
              </Botao>
            </div>
          </form>
        ) : !parceiro ? (
          <p className="text-sm text-texto-suave">Não é parceiro</p>
        ) : (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-texto-suave">Tipo</dt>
              <dd className="mt-1 text-sm text-texto">
                {ROTULO_TIPO_PARCEIRO[parceiro.tipo] ?? parceiro.tipo}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">Região</dt>
              <dd className="mt-1 text-sm text-texto">
                {parceiro.regiao || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">Situação</dt>
              <dd className="mt-1 text-sm text-texto">
                {parceiro.ativo ? 'Ativo' : 'Inativo'}
              </dd>
            </div>
          </dl>
        )}
      </CorpoCartao>
    </Cartao>
  );
}
