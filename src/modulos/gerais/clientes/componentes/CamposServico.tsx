import { useEffect } from 'react';
import { Selecao } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { CamposRgp } from '../../../verticais/defeso/componentes/CamposRgp';
import {
  RGP_VAZIO,
  corpoRgp,
  faltasRgp,
  portariaBienio,
  rotuloPortaria,
  type DadosRgp,
} from '../../../verticais/defeso/servicos/codigosDefeso';
import type { PortariaDefeso } from '../../../../nucleo/tipos';
import type { NovoServicoCliente } from '../tipos';
import { SeletorProvas } from './SeletorProvas';

export type Setor = 'defeso' | 'previdenciario';

/** o serviço como a tela guarda enquanto se preenche */
export interface DadosServico {
  setor: Setor | '';
  tipoCliente: 'metade' | 'manutencao' | '';
  portaria: string;
  primeiroRecebimento: string;
  rgp: DadosRgp;
  beneficio: string;
  categoria: string;
  provas: string[];
}

export const SERVICO_VAZIO: DadosServico = {
  setor: '',
  tipoCliente: '',
  portaria: '',
  primeiroRecebimento: '',
  rgp: RGP_VAZIO,
  beneficio: '',
  categoria: '',
  provas: [],
};

/** setores que o escritório usa (módulos ativos) */
export function useSetores(): { setores: Setor[]; nomes: Record<Setor, string> } {
  const { config } = useConfiguracao();
  const { modulosAtivos } = useModulos();
  return {
    setores: (['defeso', 'previdenciario'] as Setor[]).filter((s) => modulosAtivos.some((m) => m.id === s)),
    nomes: { defeso: config.escritorio.rotulos.defeso ?? 'Defeso', previdenciario: 'Previdenciário' },
  };
}

/** o que falta, com as chaves de erro da API */
export function faltasServico(d: DadosServico, portarias: PortariaDefeso[]): Record<string, string> {
  const f: Record<string, string> = {};
  if (!d.setor) f.modulo = 'Escolha o setor.';
  else if (d.setor === 'previdenciario') {
    if (!d.beneficio) f.beneficio = 'Escolha o benefício.';
    if (!d.categoria) f.categoria = 'Escolha a categoria.';
    else if (!d.provas.length) f.provas = 'Marque as provas.';
  } else {
    const portaria = portarias.find((p) => p.id === d.portaria);
    if (!d.tipoCliente) f.tipo_cliente = 'Escolha a classificação.';
    if (!portaria) f.portaria = 'Escolha a portaria.';
    else if (!d.primeiroRecebimento)
      f.primeiro_recebimento = portariaBienio(portaria)
        ? 'Escolha o biênio do primeiro recebimento.'
        : 'Escolha o ano do primeiro recebimento.';
    Object.assign(f, faltasRgp(d.rgp));
  }
  return f;
}

export function corpoServico(d: DadosServico): NovoServicoCliente {
  return d.setor === 'defeso'
    ? {
        modulo: 'defeso',
        tipo_cliente: d.tipoCliente as 'metade' | 'manutencao',
        portaria: d.portaria,
        primeiro_recebimento: d.primeiroRecebimento,
        rgp: corpoRgp(d.rgp),
      }
    : { modulo: 'previdenciario', beneficio: d.beneficio, categoria: d.categoria, provas: d.provas };
}

export interface PropriedadesCamposServico {
  valor: DadosServico;
  aoMudar: (v: DadosServico) => void;
  erros: Record<string, string>;
  aoLimparErros: (chaves: string[]) => void;
  desabilitado?: boolean;
  /** o setor já vem definido (pelo produto do closer): não se escolhe */
  setorFixo?: boolean;
  /** o setor chega decidido: aparece, sem escolha */
  setorSomenteLeitura?: boolean;
  /** só estes setores entre os ativos (o cadastro pelo botão: os que o gestor abriu) */
  setoresPermitidos?: Setor[];
  /** benefícios que o gestor fechou para o cadastro pelo botão */
  beneficiosFechados?: string[];
}

/** Setor do cliente e os campos do setor: Defeso (classificação, portaria, 1º recebimento, RGP) ou Previdenciário. */
export function CamposServico({
  valor: d,
  aoMudar,
  erros,
  aoLimparErros,
  desabilitado,
  setorFixo,
  setorSomenteLeitura: somenteLeituraPedido,
  setoresPermitidos,
  beneficiosFechados,
}: PropriedadesCamposServico) {
  const { config } = useConfiguracao();
  const { setores: ativos, nomes } = useSetores();
  const setores = setoresPermitidos ? ativos.filter((s) => setoresPermitidos.includes(s)) : ativos;
  // um setor só: vem escolhido, sem escolha
  const unico = setores.length === 1 ? setores[0] : null;
  const setorSomenteLeitura = somenteLeituraPedido || (Boolean(unico) && !setorFixo);
  useEffect(() => {
    if (unico && d.setor !== unico && !setorFixo && !somenteLeituraPedido) aoMudar({ ...SERVICO_VAZIO, setor: unico });
  }, [unico, d.setor, setorFixo, somenteLeituraPedido, aoMudar]);
  const portarias = config.defeso.portarias.filter((p) => p.ativa && p.inicio && p.fim);
  const portariaEscolhida = portarias.find((p) => p.id === d.portaria);
  const mudar = (parcial: Partial<DadosServico>, chaves: string[]) => {
    aoMudar({ ...d, ...parcial });
    aoLimparErros(chaves);
  };

  return (
    <div className="space-y-4">
      {setorSomenteLeitura && (
        <div>
          <p className="text-xs text-texto-suave">Setor</p>
          <p className="mt-0.5 text-sm font-semibold text-texto">{d.setor ? nomes[d.setor] : '—'}</p>
        </div>
      )}
      <div className={setorFixo || setorSomenteLeitura ? 'hidden' : 'space-y-1.5'}>
        <p className="text-sm font-medium text-texto">Setor</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Setor">
          {setores.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={d.setor === s}
              disabled={desabilitado}
              onClick={() => mudar({ ...SERVICO_VAZIO, setor: s }, Object.keys(erros))}
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                d.setor === s
                  ? 'border-primaria bg-primaria-suave text-primaria'
                  : 'border-borda text-texto hover:bg-superficie-elevada'
              }`}
            >
              {nomes[s]}
            </button>
          ))}
        </div>
        {erros.modulo && <p className="text-xs text-perigo">{erros.modulo}</p>}
      </div>

      {d.setor === 'defeso' && (
        <>
          <Selecao
            rotulo="Classificação"
            obrigatorio
            placeholder="Escolha"
            disabled={desabilitado}
            valor={d.tipoCliente}
            aoMudar={(v) => mudar({ tipoCliente: v as DadosServico['tipoCliente'] }, ['tipo_cliente'])}
            opcoes={[
              { valor: 'manutencao', rotulo: 'Aditivo/Manutenção' },
              { valor: 'metade', rotulo: 'Metade' },
            ]}
            erro={erros.tipo_cliente}
          />
          <Selecao
            rotulo="Portaria"
            obrigatorio
            placeholder="Escolha"
            disabled={desabilitado}
            valor={d.portaria}
            aoMudar={(v) => mudar({ portaria: v, primeiroRecebimento: '' }, ['portaria', 'primeiro_recebimento'])}
            opcoes={portarias.map((p) => ({ valor: p.id, rotulo: rotuloPortaria(p) }))}
            erro={erros.portaria}
          />
          {portariaEscolhida && (
            <Selecao
              rotulo={portariaBienio(portariaEscolhida) ? 'Biênio do primeiro recebimento' : 'Ano do primeiro recebimento'}
              obrigatorio
              placeholder="Escolha"
              disabled={desabilitado}
              valor={d.primeiroRecebimento}
              aoMudar={(v) => mudar({ primeiroRecebimento: v }, ['primeiro_recebimento'])}
              opcoes={[...portariaEscolhida.periodos]
                .sort()
                .reverse()
                .map((p) => ({ valor: p, rotulo: p }))}
              erro={erros.primeiro_recebimento}
            />
          )}
          <CamposRgp
            valor={d.rgp}
            aoMudar={(rgp) => aoMudar({ ...d, rgp })}
            erros={erros}
            aoLimparErro={(k) => aoLimparErros([k])}
            desabilitado={desabilitado}
          />
        </>
      )}

      {d.setor === 'previdenciario' && (
        <>
          <Selecao
            rotulo="Benefício"
            obrigatorio
            placeholder="Escolha"
            disabled={desabilitado}
            valor={d.beneficio}
            aoMudar={(v) => mudar({ beneficio: v }, ['beneficio'])}
            opcoes={config.previdenciario.beneficios
              .filter((b) => (b.ativo !== false && !beneficiosFechados?.includes(b.id)) || b.id === d.beneficio)
              .map((b) => ({ valor: b.id, rotulo: b.rotulo }))}
            erro={erros.beneficio}
          />
          <Selecao
            rotulo="Categoria"
            obrigatorio
            placeholder="Escolha"
            disabled={desabilitado}
            valor={d.categoria}
            aoMudar={(v) => mudar({ categoria: v }, ['categoria'])}
            opcoes={config.previdenciario.categorias
              .filter((c) => c.ativo !== false || c.id === d.categoria)
              .map((c) => ({ valor: c.id, rotulo: c.rotulo }))}
            erro={erros.categoria}
          />
          {d.categoria && (
            <SeletorProvas
              obrigatorio
              desabilitado={desabilitado}
              opcoes={config.previdenciario.provas.filter((p) => p.ativo !== false).map((p) => p.rotulo)}
              valor={d.provas}
              aoMudar={(v) => mudar({ provas: v }, ['provas'])}
              erro={erros.provas}
            />
          )}
        </>
      )}
    </div>
  );
}

/** o serviço que chegou na entrada, para a tela de validação conferir e completar */
export function servicoParaDados(s: NovoServicoCliente | null | undefined, setorPadrao: Setor | '' = ''): DadosServico {
  if (!s) return { ...SERVICO_VAZIO, setor: setorPadrao };
  if (s.modulo === 'judicial' || s.modulo === 'recursos') return { ...SERVICO_VAZIO, setor: setorPadrao };
  if (s.modulo === 'previdenciario') {
    return { ...SERVICO_VAZIO, setor: 'previdenciario', beneficio: s.beneficio, categoria: s.categoria, provas: Array.isArray(s.provas) ? s.provas : [s.provas].filter(Boolean) };
  }
  const tipo = s.rgp?.tipo;
  return {
    ...SERVICO_VAZIO,
    setor: 'defeso',
    tipoCliente: s.tipo_cliente ?? '',
    portaria: s.portaria ?? '',
    primeiroRecebimento: s.primeiro_recebimento ?? '',
    rgp: {
      situacao: (s.rgp?.situacao as DadosRgp['situacao']) ?? '',
      tipo: tipo === 'recadastramento' || tipo === 'protocolo' || tipo === 'inicial' ? tipo : '',
      data: s.rgp?.data ?? '',
    },
  };
}

/** chaves de erro que são do serviço */
export const ehErroDeServico = (chave: string) =>
  ['modulo', 'tipo_cliente', 'portaria', 'primeiro_recebimento', 'beneficio', 'categoria', 'provas'].includes(chave) ||
  chave.startsWith('rgp.');
