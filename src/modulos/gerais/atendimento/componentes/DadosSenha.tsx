import type { ReactNode } from 'react';
import { mascararCpf } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { rotuloDe } from '../servicos/codigosAtendimento';
import type { FilaDoDia, SenhaAtendimento } from '../tipos';

/** nome do cliente; com ficha, leva a ela */
export function NomeCliente({ senha, className }: { senha: Pick<SenhaAtendimento, 'nome' | 'clienteId'>; className?: string }) {
  const { irPara } = useNavegacao();
  const podeVer = usePermissao('clientes:cliente:ver');
  if (!senha.clienteId || !podeVer) return <span className={className}>{senha.nome}</span>;
  return (
    <button type="button" className={`cursor-pointer text-left underline-offset-4 hover:underline ${className ?? ''}`} onClick={() => irPara(`/clientes/${senha.clienteId}`)}>
      {senha.nome}
    </button>
  );
}

/** o que se sabe de uma senha; o que não existe não aparece */
export function DadosSenha({ senha: s, dados, tempo }: { senha: SenhaAtendimento; dados: FilaDoDia; tempo?: { rotulo: string; valor: string } }) {
  const linhas: Array<[string, ReactNode]> = [
    ['Prioridade', rotuloDe(dados.prioridades, s.prioridade)],
    ['Horário marcado', s.horaMarcada],
    ['Setor', dados.setores.filter((x) => x.ativo).length > 1 && rotuloDe(dados.setores, s.setor)],
    ['CPF', s.cpf && (s.cpf.includes('*') ? s.cpf : mascararCpf(s.cpf))],
    ['Guichê', rotuloDe(dados.guiches, s.guiche)],
    ['Atendente', s.atendente],
    [tempo?.rotulo ?? '', tempo?.valor],
    ['Observação', s.observacao],
  ];
  return (
    <dl className="nova-dados">
      {linhas
        .filter(([, valor]) => valor)
        .map(([rotulo, valor]) => (
          <div key={rotulo} className={rotulo === 'Observação' ? 'larga' : undefined}>
            <dt>{rotulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
    </dl>
  );
}
