import { useMemo, useRef, useState } from 'react';
import { BotaoPilula, CabecalhoPagina, EstadoCarregando, EstadoErro, EstadoVazio, Filtros } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { PastaAberta } from '../componentes/PastaAberta';
import { SeletorRecorte } from '../componentes/SeletorRecorte';
import { combina, diasDesde, folhas, pendente, textoDias, TEXTO_ESTADO } from '../servicos/regrasGed';
import { usePainelGed } from '../servicos/usePainelGed';

const NOMES: Record<string, string> = { defeso: 'Defeso', previdenciario: 'Previdenciário', judicial: 'Judicial' };

/** as pastas dos clientes com serviço: a estante e a pasta escolhida aberta */
export default function TelaPastas() {
  const { irPara } = useNavegacao();
  const { config } = useConfiguracao();
  const veCliente = usePermissao('clientes:cliente:ver');
  const painel = usePainelGed(false);
  const { dados } = painel;
  const [busca, definirBusca] = useState('');
  const [estado, definirEstado] = useState('pendentes');
  const [modulo, definirModulo] = useState('');
  const [regiao, definirRegiao] = useState('');
  const [escolhida, definirEscolhida] = useState('');
  const aberta = useRef<HTMLDivElement>(null);

  const nomeModulo = (id: string) => config.escritorio.rotulos[id] ?? NOMES[id] ?? id;
  const pastas = useMemo(() => dados?.pastas ?? [], [dados]);
  const vistas = useMemo(
    () =>
      pastas
        .filter((p) => (estado === 'pendentes' ? pendente(p) : estado === 'completas' ? p.pasta === 'completa' : true))
        .filter((p) => (!modulo || p.modulo === modulo) && (!regiao || p.regiao_nome === regiao) && combina(p, busca))
        .sort((a, b) => a.aberto_em.localeCompare(b.aberto_em)),
    [pastas, estado, modulo, regiao, busca],
  );
  const atual = vistas.find((p) => p.servico_id === escolhida) ?? vistas[0];
  const opcoes = (l: string[], nome = (x: string) => x) => [...new Set(l)].map((x) => ({ valor: x, rotulo: nome(x) })).sort((a, b) => a.rotulo.localeCompare(b.rotulo));

  return (
    <>
      <CabecalhoPagina titulo="Pastas" trilha={['Início', 'GED', 'Pastas']} seletores={<SeletorRecorte painel={painel} />} />
      {painel.erro && !dados ? (
        <EstadoErro mensagem={painel.erro} aoTentarNovamente={() => void painel.recarregar()} />
      ) : !dados ? (
        <EstadoCarregando variante="cartoes" quantidade={6} />
      ) : (
        <div className="space-y-4">
          <Filtros
            busca={busca}
            aoMudarBusca={definirBusca}
            placeholderBusca="Nome ou CPF"
            selecoes={[
              { id: 'estado', rotulo: 'Pasta', valor: estado, padrao: 'pendentes', aoMudar: definirEstado, opcoes: [{ valor: 'pendentes', rotulo: 'Incompletas' }, { valor: 'completas', rotulo: 'Completas' }, { valor: 'todas', rotulo: 'Todas' }] },
              { id: 'modulo', rotulo: 'Serviço', valor: modulo, aoMudar: definirModulo, opcoes: [{ valor: '', rotulo: 'Todos' }, ...opcoes(pastas.map((p) => p.modulo), nomeModulo)] },
              { id: 'regiao', rotulo: config.escritorio.rotulos.unidade ?? 'Região', valor: regiao, aoMudar: definirRegiao, opcoes: [{ valor: '', rotulo: 'Todas' }, ...opcoes(pastas.map((p) => p.regiao_nome))] },
            ]}
            temFiltroAtivo={Boolean(busca || modulo || regiao || estado !== 'pendentes')}
            aoLimpar={() => {
              definirBusca('');
              definirEstado('pendentes');
              definirModulo('');
              definirRegiao('');
            }}
          />
          {!atual ? (
            <EstadoVazio icone="folder" titulo={pastas.length && estado === 'pendentes' && !busca && !modulo && !regiao ? 'Todas as pastas estão completas' : 'Nenhuma pasta'} />
          ) : (
            <div className="ged-estante">
              <div ref={aberta} className="aberta">
                <PastaAberta
                  key={atual.servico_id}
                  pasta={atual}
                  tipos={dados.tipos_documento}
                  hoje={dados.hoje}
                  acoes={
                    <>
                      {veCliente && (
                        <BotaoPilula tom="papel" icone="folder" onClick={() => irPara(`/clientes/${atual.cliente_id}?aba=documentos`, { origem: 'Pastas' })}>
                          Abrir documentos
                        </BotaoPilula>
                      )}
                      {atual.a_identificar > 0 && (
                        <BotaoPilula tom="vidro" icone="search" onClick={() => irPara(`/ged/identificar?cliente=${atual.cliente_id}`)}>
                          {atual.a_identificar === 1 ? '1 a identificar' : `${atual.a_identificar} a identificar`}
                        </BotaoPilula>
                      )}
                    </>
                  }
                />
              </div>
              <ul className="prateleira" aria-label="Pastas">
                {vistas.map((p) => {
                  const lista = folhas(p.itens, p.falta, dados.tipos_documento);
                  return (
                    <li key={p.servico_id}>
                      <button
                        type="button"
                        aria-pressed={p === atual}
                        onClick={() => {
                          definirEscolhida(p.servico_id);
                          if (window.matchMedia('(max-width: 1100px)').matches) aberta.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                        }}
                      >
                        <span className="folhas" aria-hidden="true">
                          {lista.map((f) => (
                            <i key={f.nome} data-estado={f.estado} />
                          ))}
                        </span>
                        <span className="frente">
                          <strong>{p.nome}</strong>
                          <small>{p.titulo}</small>
                          <span className="pe">
                            <b>{p.pasta === 'incompleta' || p.pasta === 'completa' ? `${lista.filter((f) => f.estado === 'tem').length} de ${lista.length}` : TEXTO_ESTADO[p.pasta]}</b>
                            {p.antes && <time dateTime={p.aberto_em}>{textoDias(diasDesde(p.aberto_em, dados.hoje))}</time>}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
