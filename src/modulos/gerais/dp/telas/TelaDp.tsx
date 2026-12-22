import { CabecalhoPagina } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { AbaFolhas } from '../componentes/AbaFolhas';
import { AbaPessoasDp } from '../componentes/AbaPessoasDp';

const ABAS = {
  folhas: 'Folha de pagamento',
  pessoas: 'Férias e afastamentos',
} as const;
type AbaDp = keyof typeof ABAS;

export default function TelaDp() {
  const { buscaAtual } = useNavegacao();
  const podeEditar = usePermissao('dp:folha:editar');
  const daUrl = new URLSearchParams(buscaAtual).get('aba');
  const aba: AbaDp = daUrl && daUrl in ABAS ? (daUrl as AbaDp) : 'folhas';

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo={ABAS[aba]}
        trilha={['Início', 'Administrativo', 'Departamento Pessoal', ABAS[aba]]}
      />
      {aba === 'folhas' ? <AbaFolhas podeEditar={podeEditar} /> : <AbaPessoasDp podeEditar={podeEditar} />}
    </div>
  );
}
