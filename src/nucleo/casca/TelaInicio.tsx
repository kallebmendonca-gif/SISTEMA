import { Suspense } from 'react';
import type { ComponentType } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Cartao,
  Kpi,
  LogoEscritorio,
} from '../../design-system';
import {
  useListaClientes,
} from '../../modulos/gerais/clientes/servicos/useClientes';
import { usePermissao, useUsuarioAtual } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useCadastroManual } from '../modulos/useCadastroManual';
import { useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';
import type { PropriedadesContador } from '../tipos';

interface Pendencia {
  chave: string;
  rotulo: string;
  modulo: string;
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
  const { pode: podeCriarCliente } = useCadastroManual();

  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';

  // toda seção de módulo com contador vira um cartão de pendência
  const pendencias: Pendencia[] = itensMenu.flatMap((item) =>
    (item.subitens ?? []).flatMap((s) =>
      s.Contador
        ? [{ chave: `${item.id}:${s.id}`, rotulo: s.rotulo, modulo: item.rotulo, caminho: s.caminho, Contador: s.Contador }]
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

      <div className="flex flex-wrap gap-4 *:min-w-0 *:flex-[1_1_13rem]">
        {podeVerClientes && <DestaqueClientes aoAbrir={() => irPara('/clientes')} />}

        {pendencias.map((p) => (
          <p.Contador
            key={p.chave}
            exibir={(total) => (
              <Kpi rotulo={p.rotulo} valor={total.toLocaleString('pt-BR')} descricao={p.modulo} aoClicar={() => irPara(p.caminho)} />
            )}
          />
        ))}

        {/* cartões que os módulos põem no Início ocupam o dobro da largura */}
        {cartoesInicio.map((c) => (
          <div key={c.id} className="grid flex-[2_1_24rem]! empty:hidden">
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
    <Cartao variante="marca" aoClicar={aoAbrir} className="flex flex-col gap-1 p-5">
      <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-12 opacity-[0.12]">
        <LogoEscritorio logo={tema.logo} className="block h-44 w-44" />
      </div>
      <span className="relative text-sm text-texto-suave">Clientes ativos</span>
      <span className="relative font-titulo text-5xl font-semibold tracking-tight tabular-nums">
        {carregando ? '—' : total.toLocaleString('pt-BR')}
      </span>
    </Cartao>
  );
}
