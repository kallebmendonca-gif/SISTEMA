import { useEffect, useState } from 'react';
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
  TipoParceiroEquipe,
} from '../../../../nucleo/tipos';
import {
  OPCOES_TIPO_PARCEIRO,
  ROTULO_TIPO_PARCEIRO,
} from '../servicos/regrasEquipe';

interface PropriedadesCartaoParceiroPessoa {
  parceiro: ParceiroEquipe | null | undefined;
  podeEditar: boolean;
  aoSalvarParceiro: (
    dados: PayloadSalvarParceiroEquipe,
  ) => Promise<ParceiroEquipe | null>;
}

export function CartaoParceiroPessoa({
  parceiro,
  podeEditar,
  aoSalvarParceiro,
}: PropriedadesCartaoParceiroPessoa) {
  const { notificar } = useAviso();

  const temParceiro = Boolean(parceiro);

  const [editando, definirEditando] = useState(false);
  const [tipo, definirTipo] = useState<TipoParceiroEquipe | ''>(
    parceiro?.tipo ?? '',
  );
  const [ativo, definirAtivo] = useState(parceiro?.ativo ?? true);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  function sincronizar(alvo: ParceiroEquipe | null | undefined) {
    definirTipo(alvo?.tipo ?? 'prospectador');
    definirAtivo(alvo?.ativo ?? true);
    definirErros({});
    definirErroGeral(null);
  }

  useEffect(() => {
    sincronizar(parceiro);
  }, [parceiro]);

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
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-texto-suave">Tipo</dt>
              <dd className="mt-1 text-sm text-texto">
                {ROTULO_TIPO_PARCEIRO[parceiro.tipo] ?? parceiro.tipo}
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
