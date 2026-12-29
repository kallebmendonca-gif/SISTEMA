import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Campo, Icone, juntarClasses, ListaFlutuante, OpcaoFlutuante } from '../../../../design-system';
import { parecidas, sugerirLugares } from '../../../../design-system/utilitarios/lugares';
import { useLugaresDaRegiao } from '../../../../design-system/utilitarios/useLugares';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { normalizarTextoBusca } from '../servicos/codigosClientes';
import { useLocalidadesRegiao } from '../servicos/useClientes';

export interface ValorSeletorLocalidade {
  localidadeId?: string;
  localidadeNova?: string;
}

export interface PropriedadesSeletorLocalidade {
  rotulo?: string;
  obrigatorio?: boolean;
  regiaoId: string;
  localidadeId?: string;
  localidadeNomeInicial?: string;
  localidadeNova?: string;
  /** `nome` é o da localidade escolhida */
  aoMudar: (valor: ValorSeletorLocalidade, nome?: string) => void;
  erro?: string;
  desabilitado?: boolean;
  permitirNova?: boolean;
  placeholder?: string;
}

export function SeletorLocalidade({
  rotulo = 'Localidade',
  obrigatorio = false,
  regiaoId,
  localidadeId,
  localidadeNomeInicial,
  localidadeNova,
  aoMudar,
  erro,
  desabilitado = false,
  permitirNova = true,
  placeholder,
}: PropriedadesSeletorLocalidade) {
  const idCampo = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const { localidades, carregando } = useLocalidadesRegiao(regiaoId);
  const ativas = useMemo(
    () => localidades.filter((l) => l.ativa !== false),
    [localidades],
  );

  const [aberto, definirAberto] = useState(false);
  const [textoDigitado, definirTextoDigitado] = useState('');

  const rotuloSelecionado = useMemo(() => {
    if (localidadeNova?.trim()) return localidadeNova.trim();
    if (localidadeId) {
      const encontrada = ativas.find((l) => l.id === localidadeId);
      if (encontrada) return encontrada.nome;
      if (localidadeNomeInicial) return localidadeNomeInicial;
    }
    return '';
  }, [localidadeNova, localidadeId, ativas, localidadeNomeInicial]);

  useEffect(() => {
    if (!aberto) {
      definirTextoDigitado(rotuloSelecionado);
    }
  }, [rotuloSelecionado, aberto]);

  useEffect(() => {
    if (!aberto) return;
    function aoClicarFora(ev: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(ev.target as Node)
      ) {
        definirAberto(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto]);

  const termoNormalizado = normalizarTextoBusca(textoDigitado);

  const filtradas = useMemo(() => {
    if (!termoNormalizado) return ativas;
    return ativas.filter((l) =>
      normalizarTextoBusca(l.nome).includes(termoNormalizado),
    );
  }, [ativas, termoNormalizado]);

  const existeExata = useMemo(() => {
    if (!termoNormalizado) return true;
    return ativas.some(
      (l) => normalizarTextoBusca(l.nome) === termoNormalizado,
    );
  }, [ativas, termoNormalizado]);

  // o mesmo lugar escrito de outro jeito, já na lista do escritório
  const quaseIguais = useMemo(
    () => (existeExata ? [] : parecidas(textoDigitado, ativas).filter((l) => !filtradas.includes(l))),
    [existeExata, textoDigitado, ativas, filtradas],
  );
  const { config } = useConfiguracao();
  const fontes = useLugaresDaRegiao(config.unidades.find((u) => u.id === regiaoId)?.nome);
  const sugestoes = useMemo(
    () => (permitirNova && textoDigitado !== rotuloSelecionado ? sugerirLugares(textoDigitado, fontes, localidades.map((l) => l.nome)) : []),
    [permitirNova, textoDigitado, rotuloSelecionado, fontes, localidades],
  );

  const podeCriarNova =
    permitirNova && textoDigitado.trim().length > 0 && !existeExata && !sugestoes.some((s) => normalizarTextoBusca(s.nome) === termoNormalizado);

  const semRegiao = !regiaoId;
  const bloqueado = desabilitado || semRegiao;

  function selecionarExistente(id: string, nome: string) {
    aoMudar({ localidadeId: id, localidadeNova: undefined }, nome);
    definirTextoDigitado(nome);
    definirAberto(false);
  }

  function selecionarNova(nome: string) {
    const limpo = nome.trim();
    if (!limpo) return;
    aoMudar({ localidadeId: undefined, localidadeNova: limpo }, limpo);
    definirTextoDigitado(limpo);
    definirAberto(false);
  }

  function limpar() {
    aoMudar({ localidadeId: undefined, localidadeNova: undefined });
    definirTextoDigitado('');
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <div className="relative">
        <Campo
          id={idCampo}
          rotulo={rotulo}
          obrigatorio={obrigatorio}
          tipo="texto"
          validarAoSair={false}
          role="combobox"
          aria-expanded={aberto}
          aria-autocomplete="list"
          disabled={bloqueado}
          valor={textoDigitado}
          erro={erro}
          inputClassName="pr-14"
          placeholder={
            placeholder ??
            (semRegiao
              ? 'Selecione a região primeiro'
              : carregando
                ? 'Carregando localidades...'
                : 'Buscar ou informar localidade')
          }
          onFocus={() => {
            if (!bloqueado) definirAberto(true);
          }}
          aoMudar={(v) => {
            definirTextoDigitado(v);
            definirAberto(true);
            if (!v.trim()) {
              aoMudar({ localidadeId: undefined, localidadeNova: undefined });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              definirAberto(false);
              definirTextoDigitado(rotuloSelecionado);
            } else if (e.key === 'Enter' && aberto) {
              e.preventDefault();
              if (filtradas.length === 1) {
                selecionarExistente(filtradas[0].id, filtradas[0].nome);
              } else if (podeCriarNova) {
                selecionarNova(textoDigitado);
              }
            }
          }}
        />

        <div
          className={juntarClasses(
            'absolute right-2 flex items-center gap-1',
            rotulo ? 'top-[26px] h-campo' : 'top-0 h-campo',
          )}
        >
          {!bloqueado && (localidadeId || localidadeNova || textoDigitado) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Limpar localidade"
              onClick={limpar}
              className="p-1 text-texto-suave hover:text-texto transition-colors cursor-pointer"
            >
              <Icone nome="x" tamanho={14} />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={bloqueado}
            aria-label="Abrir lista de localidades"
            onClick={() => definirAberto((v) => !v)}
            className="p-1 text-texto-suave hover:text-texto transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Icone
              nome={carregando ? 'loader' : aberto ? 'chevron-up' : 'chevron-down'}
              tamanho={14}
              className={carregando ? 'animate-spin' : undefined}
            />
          </button>
        </div>
      </div>

      {aberto && !bloqueado && (
        <ListaFlutuante
          mensagem={
            carregando
              ? 'Carregando localidades...'
              : filtradas.length === 0 && quaseIguais.length === 0 && sugestoes.length === 0 && !podeCriarNova
                ? 'Nenhuma localidade encontrada'
                : undefined
          }
        >
          {filtradas.map((loc) => (
            <OpcaoFlutuante
              key={loc.id}
              selecionada={!localidadeNova && localidadeId === loc.id}
              aoEscolher={() => selecionarExistente(loc.id, loc.nome)}
            >
              {loc.nome}
            </OpcaoFlutuante>
          ))}
          {quaseIguais.map((loc) => (
            <OpcaoFlutuante key={loc.id} detalhe="Já cadastrada, nome parecido" selecionada={!localidadeNova && localidadeId === loc.id} aoEscolher={() => selecionarExistente(loc.id, loc.nome)}>
              {loc.nome}
            </OpcaoFlutuante>
          ))}
          {sugestoes.map((s) => (
            <OpcaoFlutuante key={`${s.municipio}|${s.nome}`} antes={<Icone nome="plus" tamanho={14} className="shrink-0 text-texto-suave" />} detalhe={`Nova, em ${s.municipio}`} aoEscolher={() => selecionarNova(s.nome)}>
              {s.nome}
            </OpcaoFlutuante>
          ))}
          {podeCriarNova && (
            <OpcaoFlutuante incluir selecionada={Boolean(localidadeNova)} aoEscolher={() => selecionarNova(textoDigitado)}>
              Nova localidade: {textoDigitado.trim()}
            </OpcaoFlutuante>
          )}
        </ListaFlutuante>
      )}

      {localidadeNova && !aberto && (
        <p className="text-xs text-primaria">
          Nova localidade será criada: {localidadeNova}
        </p>
      )}
    </div>
  );
}
