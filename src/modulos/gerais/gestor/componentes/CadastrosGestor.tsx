import { useMemo } from 'react';
import { Alternador, Campo, CampoLeitura, MesaRegistros, useAviso } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { useRegimesGestor, useRegioesGestor } from '../servicos/useGestor';

interface Nomeado {
  chave: string;
  nome: string;
  ativo: boolean;
  codigo?: string;
}

const exigirNome = (nome: string) => {
  const limpo = nome.trim();
  if (!limpo) throw new ErroApi(400, 'dados_invalidos', 'Informe o nome.', { campos: { nome: 'Informe o nome.' } });
  return limpo;
};

export function RegioesGestor({ podeEditar }: { podeEditar: boolean }) {
  const { notificar } = useAviso();
  const { regioes, carregando, erro, recarregar, criarRegiao, editarRegiao } = useRegioesGestor(true);
  const itens = useMemo(() => regioes.map((r): Nomeado => ({ chave: r.id, nome: r.nome, ativo: r.ativa, codigo: String(r.codigo) })), [regioes]);
  return (
    <MesaRegistros<Nomeado>
      titulo="Regiões"
      tipo="Região"
      vazio="Nenhuma região"
      itens={itens}
      carregando={carregando}
      erro={erro}
      aoTentarNovamente={() => void recarregar()}
      podeEditar={podeEditar}
      // o código não se escolhe: o servidor dá o próximo número
      novo={() => ({ nome: '', ativo: true })}
      salvar={async (r, ehNova) => {
        const nome = exigirNome(r.nome);
        const chave = ehNova ? (await criarRegiao({ nome })).id : (await editarRegiao(r.chave, { nome, ativa: r.ativo })).id;
        notificar({ tom: 'sucesso', titulo: ehNova ? 'Região criada' : 'Região atualizada' });
        return chave;
      }}
      linha={(r) => ({ titulo: r.nome, marca: r.codigo, inativo: !r.ativo })}
      leitura={(r) => (
        <>
          <CampoLeitura rotulo="Código" valor={r.codigo} tabular />
          <CampoLeitura rotulo="Situação" valor={r.ativo ? 'Ativa' : 'Desativada'} />
        </>
      )}
      edicao={(r, ed) => <Nome registro={r} rotulo="Ativa" ed={ed} />}
    />
  );
}

export function RegimesGestor({ podeEditar }: { podeEditar: boolean }) {
  const { notificar } = useAviso();
  const { regimes, carregando, erro, recarregar, criarRegime, editarRegime } = useRegimesGestor(true);
  const itens = useMemo(() => regimes.map((r): Nomeado => ({ chave: r.id, nome: r.nome, ativo: r.ativo })), [regimes]);
  return (
    <MesaRegistros<Nomeado>
      titulo="Regimes"
      tipo="Regime"
      vazio="Nenhum regime"
      itens={itens}
      carregando={carregando}
      erro={erro}
      aoTentarNovamente={() => void recarregar()}
      podeEditar={podeEditar}
      novo={() => ({ nome: '', ativo: true })}
      salvar={async (r, ehNovo) => {
        const nome = exigirNome(r.nome);
        const chave = ehNovo ? (await criarRegime({ nome })).id : (await editarRegime(r.chave, { nome, ativo: r.ativo })).id;
        notificar({ tom: 'sucesso', titulo: ehNovo ? 'Regime criado' : 'Regime atualizado' });
        return chave;
      }}
      linha={(r) => ({ titulo: r.nome, icone: 'briefcase', inativo: !r.ativo })}
      leitura={(r) => <CampoLeitura rotulo="Situação" valor={r.ativo ? 'Ativo' : 'Desativado'} />}
      edicao={(r, ed) => <Nome registro={r} rotulo="Ativo" ed={ed} />}
    />
  );
}

function Nome({
  registro: r,
  rotulo,
  ed,
}: {
  registro: Nomeado;
  rotulo: string;
  ed: { mudar: (m: Partial<Nomeado>) => void; erro: (campo: string) => string | undefined; salvando: boolean };
}) {
  return (
    <>
      <Campo rotulo="Nome" obrigatorio autoFocus disabled={ed.salvando} valor={r.nome} aoMudar={(nome) => ed.mudar({ nome })} erro={ed.erro('nome')} />
      {r.chave !== 'novo' && <Alternador rotulo={rotulo} ligado={r.ativo} desabilitado={ed.salvando} aoMudar={(ativo) => ed.mudar({ ativo })} />}
    </>
  );
}
