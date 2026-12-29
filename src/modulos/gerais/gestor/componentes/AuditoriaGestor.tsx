import { useMemo, useState } from 'react';
import { Botao, Campo, CampoLeitura, DetalheMesa, EstadoCarregando, EstadoErro, Filtros, ListaMesa, useItemMesa } from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import { formatarDataHoraCompletaBr } from '../../rh/servicos/regrasEquipe';
import {
  formatarDetalhesAuditoria,
  formatarRotuloAcaoAuditoria,
  formatarRotuloEntidadeAuditoria,
  montarCatalogoPermissoes,
  montarMapaRotulosPermissoes,
  OPCOES_ENTIDADE_AUDITORIA,
} from '../servicos/regrasGestor';
import { useAuditoriaGestor, useAutoresAuditoria } from '../servicos/useGestor';

const ICONES: Record<string, string> = {
  pessoa: 'user',
  cargo: 'user-cog',
  regiao: 'building',
  regime: 'briefcase',
  cliente: 'user-check',
  express: 'user-plus',
  cadastro_app: 'smartphone',
  localidade: 'building',
  escritorio: 'settings',
  judicial: 'scale',
  fin_lancamento: 'wallet',
  fin_transferencia: 'wallet',
  dp_folha: 'briefcase',
  app_aviso: 'bell',
};

/** quem mudou o quê, do mais recente para o mais antigo */
export function AuditoriaGestor() {
  const usuario = useUsuarioAtual();
  const [entidade, definirEntidade] = useState('');
  const [autor, definirAutor] = useState('');
  const [de, definirDe] = useState('');
  const [ate, definirAte] = useState('');
  const autores = useAutoresAuditoria(usuario?.escritorioId ?? '', true);
  const { registros, mais, carregando, carregandoMais, erro, recarregar, carregarMais } = useAuditoriaGestor(
    { entidade: entidade || undefined, autor: autor || undefined, de: de || undefined, ate: ate || undefined },
    true,
  );
  const rotulosPermissoes = useMemo(() => montarMapaRotulosPermissoes(montarCatalogoPermissoes(MANIFESTOS_MODULOS)), []);
  const itens = useMemo(() => registros.map((r) => ({ ...r, chave: r.id })), [registros]);
  const mesa = useItemMesa(itens, () => undefined);
  const x = mesa.escolhido;
  const filtrado = Boolean(entidade || autor || de || ate);

  if (erro && !registros.length) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void recarregar()} />;
  if (carregando && !registros.length && !filtrado) return <EstadoCarregando />;

  const alvo = (r: (typeof itens)[number]) => r.alvo_nome?.trim() || r.alvo?.trim() || '';
  const quem = (r: (typeof itens)[number]) => r.autor_nome?.trim() || r.autor?.trim() || 'Sistema';
  const detalhes = x ? formatarDetalhesAuditoria(x.dados, rotulosPermissoes) : [];

  return (
    <ListaMesa
      titulo="Auditoria"
      quantos={registros.length}
      semBusca
      itens={itens.map((r) => ({
        chave: r.id,
        icone: ICONES[r.entidade] ?? 'clock',
        titulo: `${formatarRotuloAcaoAuditoria(r.acao)}${alvo(r) ? ` · ${alvo(r)}` : ''}`,
        apoio: formatarDataHoraCompletaBr(r.em),
      }))}
      escolhido={x?.chave ?? null}
      aberto={mesa.aberto}
      aoEscolher={mesa.escolher}
      vazio={carregando ? 'Carregando…' : 'Nenhum registro'}
      filtro={
        <Filtros
          className="w-full"
          recorte={
            <>
              <Campo aria-label="De" tipo="data" className="w-40" valor={de} aoMudar={definirDe} />
              <span className="text-sm text-texto-suave">a</span>
              <Campo aria-label="Até" tipo="data" className="w-40" valor={ate} aoMudar={definirAte} />
            </>
          }
          temFiltroAtivo={filtrado}
          aoLimpar={() => {
            definirEntidade('');
            definirAutor('');
            definirDe('');
            definirAte('');
          }}
          selecoes={[
            { id: 'entidade', rotulo: 'O que mudou', valor: entidade, aoMudar: definirEntidade, opcoes: OPCOES_ENTIDADE_AUDITORIA.map((o) => ({ valor: o.valor, rotulo: o.rotulo })) },
            { id: 'autor', rotulo: 'Autor', valor: autor, aoMudar: definirAutor, opcoes: autores.map((p) => ({ valor: p.id, rotulo: p.nome })) },
          ]}
        />
      }
      rodape={
        mais && (
          <Botao variante="secundaria" carregando={carregandoMais} onClick={() => void carregarMais()}>
            Carregar mais
          </Botao>
        )
      }
    >
      {x && (
        <DetalheMesa
          tipo={formatarRotuloEntidadeAuditoria(x.entidade)}
          titulo={alvo(x) || formatarRotuloAcaoAuditoria(x.acao)}
          podeEditar={false}
          editando={false}
          mudou={false}
          aoEditar={() => undefined}
          aoCancelar={() => undefined}
          aoSalvar={() => undefined}
          aoFechar={mesa.fechar}
          edicao={null}
          leitura={
            <>
              <CampoLeitura rotulo="Ação" valor={formatarRotuloAcaoAuditoria(x.acao)} />
              <CampoLeitura rotulo="Autor" valor={quem(x)} />
              <CampoLeitura rotulo="Data e hora" valor={formatarDataHoraCompletaBr(x.em)} tabular />
              {detalhes.length > 0 && (
                <CampoLeitura
                  rotulo="Detalhes"
                  valor={
                    <span className="block space-y-1">
                      {detalhes.map((d, i) => (
                        <span key={i} className="block break-words">
                          {d}
                        </span>
                      ))}
                    </span>
                  }
                />
              )}
            </>
          }
        />
      )}
    </ListaMesa>
  );
}
