import { useMemo } from 'react';
import {
  Botao,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  Selecao,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { formatarDataBr, somenteDigitos } from '../../../../design-system/utilitarios/mascaras';
import type {
  ChaveCadastroPessoa,
  DependenteEquipe,
  PayloadEditarPessoaEquipe,
  PessoaEquipe,
} from '../../../../nucleo/tipos';
import { OPCOES_ESCOLARIDADE } from '../../clientes/servicos/codigosClientes';

export type GrupoCadastro = 'origem' | 'documentos' | 'bancarios';

interface DefinicaoCampo {
  chave: ChaveCadastroPessoa;
  rotulo: string;
  grupo: GrupoCadastro;
  tipo: 'texto' | 'nome' | 'digitos' | 'escolha' | 'pix';
  max: number;
  opcoes?: ReadonlyArray<{ valor: string; rotulo: string }>;
  /** ocupa a linha inteira */
  largo?: boolean;
}

const TIPOS_CONTA = [
  { valor: 'corrente', rotulo: 'Corrente' },
  { valor: 'poupanca', rotulo: 'Poupança' },
  { valor: 'salario', rotulo: 'Salário' },
];

/** os campos do cadastro além dos dados básicos (as regras de cada um ficam na API: CAMPOS_PESSOA) */
export const CAMPOS_CADASTRO: DefinicaoCampo[] = [
  { chave: 'naturalidade', rotulo: 'Naturalidade', grupo: 'origem', tipo: 'texto', max: 120 },
  { chave: 'escolaridade', rotulo: 'Escolaridade', grupo: 'origem', tipo: 'escolha', max: 40, opcoes: OPCOES_ESCOLARIDADE },
  { chave: 'nome_pai', rotulo: 'Pai', grupo: 'origem', tipo: 'nome', max: 200, largo: true },
  { chave: 'nome_mae', rotulo: 'Mãe', grupo: 'origem', tipo: 'nome', max: 200, largo: true },
  { chave: 'conjuge', rotulo: 'Cônjuge', grupo: 'origem', tipo: 'nome', max: 200, largo: true },
  { chave: 'titulo_eleitor', rotulo: 'Título de eleitor', grupo: 'documentos', tipo: 'digitos', max: 12 },
  { chave: 'ctps', rotulo: 'Carteira de trabalho', grupo: 'documentos', tipo: 'texto', max: 30 },
  { chave: 'pis', rotulo: 'PIS', grupo: 'documentos', tipo: 'digitos', max: 11 },
  { chave: 'reservista', rotulo: 'Reservista', grupo: 'documentos', tipo: 'texto', max: 30 },
  { chave: 'banco', rotulo: 'Banco', grupo: 'bancarios', tipo: 'texto', max: 80 },
  { chave: 'agencia', rotulo: 'Agência', grupo: 'bancarios', tipo: 'texto', max: 10 },
  { chave: 'conta', rotulo: 'Conta', grupo: 'bancarios', tipo: 'texto', max: 20 },
  { chave: 'tipo_conta', rotulo: 'Tipo de conta', grupo: 'bancarios', tipo: 'escolha', max: 20, opcoes: TIPOS_CONTA },
  { chave: 'chave_pix', rotulo: 'Chave Pix', grupo: 'bancarios', tipo: 'pix', max: 100, largo: true },
];

export const TITULO_GRUPO: Record<GrupoCadastro, string> = {
  origem: 'Origem e família',
  documentos: 'Documentos',
  bancarios: 'Dados bancários',
};

export type ValoresCadastro = Partial<Record<ChaveCadastroPessoa, string>>;

const camposDo = (grupo: GrupoCadastro) => CAMPOS_CADASTRO.filter((c) => c.grupo === grupo);

/** o que mudou, pronto para a API (vazio = apagar) */
export function cadastroParaEnvio(valores: ValoresCadastro, anterior: ValoresCadastro = {}) {
  const out: Partial<Record<ChaveCadastroPessoa, string | null>> = {};
  for (const [k, bruto] of Object.entries(valores) as Array<[ChaveCadastroPessoa, string]>) {
    const v = k === 'telefone2' ? somenteDigitos(bruto) : bruto.trim();
    if (v !== (anterior[k] ?? '')) out[k] = v || null;
  }
  return out;
}

/** os campos de um grupo em edição */
export function CamposCadastroGrupo({
  grupo,
  valores,
  erros,
  desabilitado,
  aoMudar,
}: {
  grupo: GrupoCadastro;
  valores: ValoresCadastro;
  erros: Record<string, string | undefined>;
  desabilitado?: boolean;
  aoMudar: (chave: ChaveCadastroPessoa, valor: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {camposDo(grupo).map((c) => {
        const comum = { disabled: desabilitado, erro: erros[c.chave] };
        const classe = c.largo ? 'sm:col-span-2' : undefined;
        if (c.tipo === 'escolha')
          return (
            <div key={c.chave} className={classe}>
              <Selecao
                rotulo={c.rotulo}
                valor={valores[c.chave] ?? ''}
                aoMudar={(v) => aoMudar(c.chave, v)}
                placeholder="Selecionar"
                opcoes={c.opcoes!.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
                {...comum}
              />
            </div>
          );
        return (
          <div key={c.chave} className={classe}>
            <Campo
              rotulo={c.rotulo}
              tipo={c.tipo === 'nome' ? 'nome' : c.tipo === 'pix' ? 'pix' : 'texto'}
              inputMode={c.tipo === 'digitos' ? 'numeric' : undefined}
              maxCaracteres={c.max}
              valor={valores[c.chave] ?? ''}
              aoMudar={(v) => aoMudar(c.chave, c.tipo === 'digitos' ? v.replace(/\D/g, '').slice(0, c.max) : v)}
              {...comum}
            />
          </div>
        );
      })}
    </div>
  );
}

function valorLeitura(c: DefinicaoCampo, v: string | undefined) {
  if (!v) return null;
  if (c.tipo === 'escolha') return c.opcoes?.find((o) => o.valor === v)?.rotulo ?? v;
  return v;
}

/** um cartão da ficha com os campos de um grupo */
export function CartaoCadastroPessoa({
  grupo,
  pessoa,
  podeEditar,
  aoSalvar,
}: {
  grupo: GrupoCadastro;
  pessoa: PessoaEquipe;
  podeEditar: boolean;
  aoSalvar: (dados: PayloadEditarPessoaEquipe) => Promise<PessoaEquipe | null>;
}) {
  const { notificar } = useAviso();
  const campos = camposDo(grupo);
  const salvo = useMemo(
    () => Object.fromEntries(campos.map((c) => [c.chave, pessoa.cadastro[c.chave] ?? ''])) as ValoresCadastro,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pessoa, grupo],
  );
  const edicao = useModoEdicao(salvo);

  async function salvar() {
    const cadastro = cadastroParaEnvio(edicao.rascunho, pessoa.cadastro);
    if (Object.keys(cadastro).length === 0) {
      edicao.concluir();
      return;
    }
    await edicao.executarSalvamento(async () => {
      const atualizada = await aoSalvar({ cadastro });
      notificar({ tom: 'sucesso', titulo: `${TITULO_GRUPO[grupo]} atualizados` });
      return atualizada
        ? (Object.fromEntries(campos.map((c) => [c.chave, atualizada.cadastro[c.chave] ?? ''])) as ValoresCadastro)
        : edicao.rascunho;
    });
  }

  return (
    <CartaoEditavel
      titulo={TITULO_GRUPO[grupo]}
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        <ListaCamposLeitura colunas={2}>
          {campos.map((c) => (
            <CampoLeitura
              key={c.chave}
              rotulo={c.rotulo}
              valor={valorLeitura(c, pessoa.cadastro[c.chave])}
              tabular={c.tipo === 'digitos'}
              className={c.largo ? 'break-all sm:col-span-2' : undefined}
            />
          ))}
        </ListaCamposLeitura>
      }
      edicao={
        <CamposCadastroGrupo
          grupo={grupo}
          valores={edicao.rascunho}
          erros={edicao.erros}
          desabilitado={edicao.salvando}
          aoMudar={(k, v) => {
            edicao.atualizarCampo(k, v);
            edicao.limparErro(k);
          }}
        />
      }
    />
  );
}

/** a lista de dependentes em edição */
export function EditorDependentes({
  lista,
  erros,
  desabilitado,
  aoMudar,
}: {
  lista: DependenteEquipe[];
  erros: Record<string, string | undefined>;
  desabilitado?: boolean;
  aoMudar: (lista: DependenteEquipe[]) => void;
}) {
  const mudar = (i: number, k: keyof DependenteEquipe, v: string) => aoMudar(lista.map((d, idx) => (idx === i ? { ...d, [k]: v } : d)));
  return (
    <div className="space-y-3">
      {lista.map((d, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_9.5rem_auto] items-start gap-2">
          <Campo
            aria-label={`Nome do dependente ${i + 1}`}
            placeholder="Nome do dependente"
            tipo="nome"
            disabled={desabilitado}
            valor={d.nome}
            aoMudar={(v) => mudar(i, 'nome', v)}
            erro={erros[`dependentes.${i}.nome`]}
          />
          <Campo
            aria-label={`Nascimento do dependente ${i + 1}`}
            tipo="data"
            disabled={desabilitado}
            valor={d.nascimento}
            aoMudar={(v) => mudar(i, 'nascimento', v)}
            erro={erros[`dependentes.${i}.nascimento`]}
          />
          <Botao
            variante="fantasma"
            icone="trash"
            apenasIcone
            aria-label={`Remover dependente ${i + 1}`}
            disabled={desabilitado}
            onClick={() => aoMudar(lista.filter((_, idx) => idx !== i))}
          />
        </div>
      ))}
      {lista.length < 20 && (
        <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={desabilitado} onClick={() => aoMudar([...lista, { nome: '', nascimento: '' }])}>
          Dependente
        </Botao>
      )}
      {erros.dependentes && (
        <p role="alert" className="text-sm text-perigo">
          {erros.dependentes}
        </p>
      )}
    </div>
  );
}

/** o dependente sem nome não vai */
export const dependentesParaEnvio = (lista: DependenteEquipe[]) =>
  lista.filter((d) => d.nome.trim() || d.nascimento).map((d) => ({ nome: d.nome.trim(), nascimento: d.nascimento }));

export function CartaoDependentes({
  pessoa,
  podeEditar,
  aoSalvar,
}: {
  pessoa: PessoaEquipe;
  podeEditar: boolean;
  aoSalvar: (dados: PayloadEditarPessoaEquipe) => Promise<PessoaEquipe | null>;
}) {
  const { notificar } = useAviso();
  const edicao = useModoEdicao(pessoa.dependentes);

  async function salvar() {
    const dependentes = dependentesParaEnvio(edicao.rascunho);
    await edicao.executarSalvamento(async () => {
      const atualizada = await aoSalvar({ dependentes });
      notificar({ tom: 'sucesso', titulo: 'Dependentes atualizados' });
      return atualizada?.dependentes ?? dependentes;
    });
  }

  return (
    <CartaoEditavel
      titulo="Dependentes"
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        pessoa.dependentes.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum dependente</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {pessoa.dependentes.map((d, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-3">
                <span className="font-medium">{d.nome}</span>
                <span className="tabular-nums text-texto-suave">{d.nascimento ? formatarDataBr(d.nascimento) : '—'}</span>
              </li>
            ))}
          </ul>
        )
      }
      edicao={<EditorDependentes lista={edicao.rascunho} erros={edicao.erros} desabilitado={edicao.salvando} aoMudar={(l) => edicao.atualizar(() => l)} />}
    />
  );
}
