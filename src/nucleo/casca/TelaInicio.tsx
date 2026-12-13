import { Suspense } from 'react';
import type { ComponentType } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Icone,
  LogoEscritorio,
} from '../../design-system';
import {
  useListaClientes,
} from '../../modulos/gerais/clientes/servicos/useClientes';
import { usePermissao, useUsuarioAtual } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';
import type { PropriedadesContador } from '../tipos';

interface Pendencia {
  chave: string;
  rotulo: string;
  modulo: string;
  icone: string;
  caminho: string;
  Contador: ComponentType<PropriedadesContador>;
}

function saudacao(hora: number) {
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function TelaInicio() {
  const usuario = useUsuarioAtual();
  const { itensMenu, cartoesInicio } = useModulos();
  const { irPara } = useNavegacao();

  const podeVerClientes = usePermissao('clientes:cliente:ver');
  const podeCriarCliente = usePermissao('clientes:cliente:criar');

  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';

  // toda seção de módulo com contador vira um cartão de pendência
  const pendencias: Pendencia[] = itensMenu.flatMap((item) =>
    (item.subitens ?? []).flatMap((s) =>
      s.Contador
        ? [{ chave: `${item.id}:${s.id}`, rotulo: s.rotulo, modulo: item.rotulo, icone: item.icone, caminho: s.caminho, Contador: s.Contador }]
        : [],
    ),
  );

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo={primeiroNome ? `${saudacao(new Date().getHours())}, ${primeiroNome}` : 'Início'}
        acoes={
          podeCriarCliente ? (
            <Botao variante="primaria" tamanho="sm" icone="plus" onClick={() => irPara('/clientes/novo')}>
              Cadastrar cliente
            </Botao>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {podeVerClientes && <DestaqueClientes aoAbrir={() => irPara('/clientes')} />}

        {pendencias.map((p) => (
          <p.Contador
            key={p.chave}
            exibir={(total) => (
              <CartaoPendencia
                total={total}
                rotulo={p.rotulo}
                modulo={p.modulo}
                icone={p.icone}
                aoAbrir={() => irPara(p.caminho)}
              />
            )}
          />
        ))}

        {/* cartões que os módulos põem no Início ocupam duas colunas */}
        {cartoesInicio.map((c) => (
          <div key={c.id} className="grid sm:col-span-2">
            <Suspense fallback={null}>
              <c.componente />
            </Suspense>
          </div>
        ))}
      </div>
    </div>
  );
}

// cartão na cor da marca, com o emblema vazando do canto (como no login)
function DestaqueClientes({ aoAbrir }: { aoAbrir: () => void }) {
  const { tema } = useConfiguracao();
  const { total, carregando } = useListaClientes({ situacao: 'ativo', pagina: 1, porPagina: 1 });

  return (
    <button
      type="button"
      onClick={aoAbrir}
      className="sobre-marca group relative flex min-h-40 flex-col justify-between overflow-hidden rounded-[1.5rem] bg-lateral p-5 text-left shadow-md transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
    >
      <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-12 opacity-[0.12] transition-transform duration-500 group-hover:rotate-6">
        <LogoEscritorio logo={tema.logo} className="block h-44 w-44" />
      </div>
      <span className="relative flex items-center gap-2 text-sm font-medium text-texto-suave">
        <Icone nome="users" tamanho={16} />
        Clientes ativos
      </span>
      <span className="relative font-titulo text-5xl font-semibold tracking-tight tabular-nums">
        {carregando ? '—' : total.toLocaleString('pt-BR')}
      </span>
    </button>
  );
}

// pendência de um módulo: número grande e a lingueta na borda direita
function CartaoPendencia({
  total,
  rotulo,
  modulo,
  icone,
  aoAbrir,
}: {
  total: number;
  rotulo: string;
  modulo: string;
  icone: string;
  aoAbrir: () => void;
}) {
  return (
    <button
      type="button"
      onClick={aoAbrir}
      className="group relative flex min-h-40 flex-col justify-between rounded-[1.5rem] border border-borda bg-superficie p-5 pr-8 text-left shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
    >
      <span
        aria-hidden
        className="absolute top-1/2 -right-px h-16 w-2 -translate-y-1/2 rounded-l-full bg-primaria transition-[height] duration-200 group-hover:h-24"
      />
      <span className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primaria-suave text-primaria">
          <Icone nome={icone} tamanho={18} />
        </span>
        <Icone nome="arrow-right" tamanho={16} className="text-texto-suave transition-transform group-hover:translate-x-0.5" />
      </span>
      <span>
        <span className="block font-titulo text-4xl font-semibold tracking-tight tabular-nums text-texto">
          {total.toLocaleString('pt-BR')}
        </span>
        <span className="mt-1 block text-sm font-medium text-texto">{rotulo}</span>
        <span className="block text-xs text-texto-suave">{modulo}</span>
      </span>
    </button>
  );
}
