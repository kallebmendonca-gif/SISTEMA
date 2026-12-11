import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  Caixa,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  LinhaDoTempo,
  ModeloLista,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { servicosNucleo } from '../../../../nucleo/servicos';
import type { EventoAuditoria } from '../../../../nucleo/tipos';

const CAMPOS_CICLO_DEFESO = [
  { id: 'tipoCobranca', rotulo: 'Tipo Metade / Manutenção' },
  { id: 'classificacao', rotulo: 'Classificação do pescador' },
  { id: 'portaria', rotulo: 'Portaria vigente' },
  { id: 'coordenador', rotulo: 'Coordenador' },
  { id: 'dadosComplementares', rotulo: 'Dados complementares' },
];

export default function TelaGestor() {
  const [abaAtiva, definirAbaAtiva] = useState('acessos');
  const { perfis } = useAcessos();
  const {
    config,
    tema,
    temasDisponiveis,
    modo,
    alternarModo,
    selecionarTema,
    alternarModulo,
    alternarMenuUnificadoDefeso,
    atualizarCicloDefeso,
    criarCicloDefeso,
  } = useConfiguracao();
  const { todosManifestos, permissoesPorModulo } = useModulos();
  const { notificar } = useAviso();

  const [auditoria, definirAuditoria] = useState<EventoAuditoria[]>([]);
  const [carregandoAuditoria, definirCarregandoAuditoria] = useState(false);
  const [alterandoModulo, definirAlterandoModulo] = useState<string | null>(
    null,
  );

  const proximoAno = String(
    Math.max(
      2028,
      ...config.defeso.ciclos.map((c) => Number(c.id) || 2028),
    ) + 1,
  );
  const [novoAno, definirNovoAno] = useState(proximoAno);
  const [campanhaNoNovo, definirCampanhaNoNovo] = useState(true);
  const [camposNovoCiclo, definirCamposNovoCiclo] = useState<string[]>([
    'classificacao',
    'portaria',
  ]);
  const [salvandoDefeso, definirSalvandoDefeso] = useState(false);

  useEffect(() => {
    if (abaAtiva !== 'historico') return;
    let ativo = true;
    definirCarregandoAuditoria(true);
    servicosNucleo.acessos
      .listarAuditoria(config.escritorio.id)
      .then((lista) => {
        if (!ativo) return;
        definirAuditoria(lista);
        definirCarregandoAuditoria(false);
      })
      .catch(() => {
        if (!ativo) return;
        definirCarregandoAuditoria(false);
      });
    return () => {
      ativo = false;
    };
  }, [abaAtiva, config.escritorio.id]);

  async function lidarAlternarModulo(
    moduloId: string,
    ativo: boolean,
    nome: string,
  ) {
    if (moduloId === 'gestor') {
      notificar({
        tom: 'alerta',
        titulo: 'Módulo obrigatório',
      });
      return;
    }
    definirAlterandoModulo(moduloId);
    try {
      await alternarModulo(moduloId, ativo);
      notificar({
        tom: 'sucesso',
        titulo: `${nome} ${ativo ? 'ativado' : 'desativado'}`,
      });
    } finally {
      definirAlterandoModulo(null);
    }
  }

  async function lidarAlternarMenuUnificado(unificado: boolean) {
    definirSalvandoDefeso(true);
    try {
      await alternarMenuUnificadoDefeso(unificado);
      notificar({
        tom: 'sucesso',
        titulo: unificado ? 'Menu unificado' : 'Um item por ciclo',
      });
    } finally {
      definirSalvandoDefeso(false);
    }
  }

  async function lidarAlternarCampanha(cicloId: string, ligar: boolean) {
    definirSalvandoDefeso(true);
    try {
      await atualizarCicloDefeso(cicloId, {
        campanha: ligar
          ? { ativa: true, contaParaMeta: 'validados-no-prazo' }
          : null,
      });
      notificar({
        tom: 'sucesso',
        titulo: `Campanha ${ligar ? 'ativada' : 'desativada'} (${cicloId})`,
      });
    } finally {
      definirSalvandoDefeso(false);
    }
  }

  async function lidarCriarCiclo() {
    const idLimpo = novoAno.trim();
    if (!idLimpo) {
      notificar({ tom: 'alerta', titulo: 'Informe o ano do ciclo' });
      return;
    }
    if (config.defeso.ciclos.some((c) => c.id === idLimpo)) {
      notificar({ tom: 'alerta', titulo: `Ciclo ${idLimpo} já existe` });
      return;
    }

    definirSalvandoDefeso(true);
    try {
      const prefixo = config.escritorio.rotulos.defeso ?? 'Defeso';
      await criarCicloDefeso({
        id: idLimpo,
        rotulo: `${prefixo} ${idLimpo}`,
        campanha: campanhaNoNovo
          ? { ativa: true, contaParaMeta: 'validados-no-prazo' }
          : null,
        campos:
          camposNovoCiclo.length > 0 ? camposNovoCiclo : ['tipoCobranca'],
        itemDeMenuProprio: !config.defeso.menuUnificado,
      });
      notificar({
        tom: 'sucesso',
        titulo: `${prefixo} ${idLimpo} criado`,
      });
      definirNovoAno(String((Number(idLimpo) || 2029) + 1));
    } finally {
      definirSalvandoDefeso(false);
    }
  }

  const defesoAtivo = config.escritorio.modulosAtivos.includes('defeso');

  return (
    <ModeloLista
      titulo="Painel do Gestor"
      trilha={['Gestão', 'Painel do Gestor']}
      abas={{
        ativa: abaAtiva,
        aoSelecionar: definirAbaAtiva,
        itens: [
          {
            id: 'acessos',
            rotulo: 'Acessos',
            icone: 'shield-check',
            contador: perfis.length,
          },
          { id: 'configuracoes', rotulo: 'Configurações', icone: 'settings' },
          { id: 'historico', rotulo: 'Histórico', icone: 'clock' },
        ],
      }}
    >
      {abaAtiva === 'acessos' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {perfis.map((perfil) => (
              <Cartao key={perfil.id}>
                <CabecalhoCartao
                  titulo={perfil.nome}
                  acoes={
                    <Selo tom="info" icone="key">
                      {perfil.permissoes.length}
                    </Selo>
                  }
                />
                <CorpoCartao>
                  <div className="flex flex-wrap gap-1.5">
                    {perfil.permissoes.map((perm) => (
                      <Selo
                        key={`${perfil.id}-${perm.chave}`}
                        tom="neutro"
                        icone="shield"
                      >
                        {perm.chave} ({perm.escopo})
                      </Selo>
                    ))}
                  </div>
                </CorpoCartao>
              </Cartao>
            ))}
          </div>

          <Cartao>
            <CabecalhoCartao titulo="Permissões por módulo" />
            <CorpoCartao className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {permissoesPorModulo.map((grupo) => (
                <div
                  key={grupo.moduloId}
                  className="rounded-padrao border border-borda p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-texto">
                      {grupo.moduloNome}
                    </h4>
                    <Selo
                      tom={grupo.moduloTipo === 'vertical' ? 'marca' : 'neutro'}
                      icone="layers"
                    >
                      {grupo.moduloTipo}
                    </Selo>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {grupo.permissoes.map((perm) => (
                      <li key={perm.chave} className="flex flex-col">
                        <span className="font-mono text-texto">
                          {perm.chave}
                        </span>
                        <span className="text-texto-suave">{perm.rotulo}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </CorpoCartao>
          </Cartao>
        </div>
      )}

      {abaAtiva === 'configuracoes' && (
        <div className="space-y-6">
          <Cartao>
            <CabecalhoCartao titulo="Módulos" />
            <CorpoCartao className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {todosManifestos.map((manifesto) => {
                const ligado = config.escritorio.modulosAtivos.includes(
                  manifesto.id,
                );
                return (
                  <div
                    key={manifesto.id}
                    className="flex items-center justify-between gap-4 rounded-padrao border border-borda px-4 py-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-medium text-texto truncate">
                        {manifesto.nome}
                      </span>
                      <Selo
                        tom={manifesto.tipo === 'vertical' ? 'marca' : 'neutro'}
                      >
                        {manifesto.tipo}
                      </Selo>
                    </div>
                    <Alternador
                      ligado={ligado}
                      desabilitado={
                        manifesto.id === 'gestor' ||
                        alterandoModulo === manifesto.id
                      }
                      ariaLabel={`${ligado ? 'Desativar' : 'Ativar'} ${manifesto.nome}`}
                      aoMudar={(novo) =>
                        void lidarAlternarModulo(
                          manifesto.id,
                          novo,
                          manifesto.nome,
                        )
                      }
                    />
                  </div>
                );
              })}
            </CorpoCartao>
          </Cartao>

          {defesoAtivo && (
            <Cartao>
              <CabecalhoCartao
                titulo={config.escritorio.rotulos.defeso ?? 'Defeso'}
              />
              <CorpoCartao className="space-y-5">
                <Alternador
                  rotulo="Unificar menu do Defeso"
                  ligado={config.defeso.menuUnificado}
                  desabilitado={salvandoDefeso}
                  aoMudar={(valor) => void lidarAlternarMenuUnificado(valor)}
                />

                <div className="space-y-2.5 border-t border-borda pt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                    Ciclos
                  </p>
                  {config.defeso.ciclos.map((ciclo) => {
                    const campanhaLigada = Boolean(ciclo.campanha?.ativa);
                    return (
                      <div
                        key={ciclo.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-padrao border border-borda px-4 py-3"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-texto">
                            {ciclo.rotulo}
                          </span>
                          <Selo tom={campanhaLigada ? 'marca' : 'neutro'}>
                            {campanhaLigada ? 'Campanha ativa' : 'Sem campanha'}
                          </Selo>
                        </div>
                        <Alternador
                          rotulo="Campanha"
                          ligado={campanhaLigada}
                          desabilitado={salvandoDefeso}
                          aoMudar={(ligar) =>
                            void lidarAlternarCampanha(ciclo.id, ligar)
                          }
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-4 border-t border-borda pt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                    Novo ciclo
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Campo
                      rotulo="Ano"
                      valor={novoAno}
                      aoMudar={definirNovoAno}
                      placeholder="2029"
                      obrigatorio
                    />
                    <div className="flex items-end pb-1">
                      <Alternador
                        rotulo="Campanha ativa"
                        ligado={campanhaNoNovo}
                        aoMudar={definirCampanhaNoNovo}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {CAMPOS_CICLO_DEFESO.map((campo) => (
                      <Caixa
                        key={campo.id}
                        rotulo={campo.rotulo}
                        marcado={camposNovoCiclo.includes(campo.id)}
                        aoMudar={(marcado) =>
                          definirCamposNovoCiclo((atuais) =>
                            marcado
                              ? [...atuais, campo.id]
                              : atuais.filter((id) => id !== campo.id),
                          )
                        }
                      />
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <Botao
                      variante="primaria"
                      icone="plus"
                      carregando={salvandoDefeso}
                      onClick={() => void lidarCriarCiclo()}
                    >
                      Criar ciclo
                    </Botao>
                  </div>
                </div>
              </CorpoCartao>
            </Cartao>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Cartao>
              <CabecalhoCartao titulo="Aparência" />
              <CorpoCartao className="space-y-4">
                <Selecao
                  rotulo="Tema"
                  valor={tema.id}
                  aoMudar={(id) => void selecionarTema(id)}
                  opcoes={temasDisponiveis.map((t) => ({
                    valor: t.id,
                    rotulo: `${t.nomeEscritorio} (${t.sigla})`,
                  }))}
                />
                <Alternador
                  rotulo="Modo escuro"
                  ligado={modo === 'escuro'}
                  aoMudar={() => alternarModo()}
                />
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CabecalhoCartao
                titulo={config.escritorio.rotulos.unidades ?? 'Unidades'}
              />
              <CorpoCartao>
                <div className="flex flex-wrap gap-2">
                  {config.unidades.map((u) => (
                    <Selo
                      key={u.id}
                      tom={u.tipo === 'Sede' ? 'marca' : 'neutro'}
                      icone="building"
                    >
                      {u.nome}
                    </Selo>
                  ))}
                </div>
              </CorpoCartao>
            </Cartao>
          </div>
        </div>
      )}

      {abaAtiva === 'historico' && (
        <Cartao>
          <CabecalhoCartao titulo="Histórico" />
          <CorpoCartao>
            {carregandoAuditoria ? (
              <EstadoCarregando variante="linhas" quantidade={4} />
            ) : (
              <LinhaDoTempo eventos={auditoria} />
            )}
          </CorpoCartao>
        </Cartao>
      )}
    </ModeloLista>
  );
}
