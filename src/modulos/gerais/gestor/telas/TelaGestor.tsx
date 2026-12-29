import { CabecalhoPagina, EstadoVazio, MesaFormulario } from '../../../../design-system';
import type { GrupoMesa, SecaoMesa } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { AvisosAplicativo } from '../../aplicativo/componentes/AvisosAplicativo';
import { CartaoContratoPapel } from '../../aplicativo/componentes/CartaoContratoPapel';
import { CartaoLinkBaixarApp } from '../../aplicativo/componentes/CartaoLinkBaixarApp';
import { CartaoVersaoAplicativo } from '../../aplicativo/componentes/CartaoVersaoAplicativo';
import { AbaCadastroClientes } from '../componentes/AbaCadastroClientes';
import { AuditoriaGestor } from '../componentes/AuditoriaGestor';
import { RegimesGestor, RegioesGestor } from '../componentes/CadastrosGestor';
import { CargosGestor } from '../componentes/CargosGestor';
import { ListasValidacao } from '../componentes/ListasValidacao';
import { ModulosGestor } from '../componentes/ModulosGestor';

type Secao = 'cargos' | 'auditoria' | 'regioes' | 'regimes' | 'modulos' | 'cadastro' | 'validacao' | 'aplicativo' | 'avisos';

/** o que só a gestão define: quem pode o quê, a estrutura do escritório, a entrada de clientes e o aplicativo */
export default function TelaGestor() {
  const vePermissoes = usePermissao('gestor:acessos:ver');
  const editaPermissoes = usePermissao('gestor:acessos:editar');
  const editaEstrutura = usePermissao('gestor:config:editar');
  const veAuditoria = usePermissao('gestor:auditoria:ver');
  const editaClientes = usePermissao('clientes:configuracao:editar');
  const { modulosAtivos } = useModulos();
  const comAplicativo = editaClientes && modulosAtivos.some((m) => m.id === 'aplicativo');

  const se = (pode: boolean, ...secoes: Array<SecaoMesa<Secao>>) => (pode ? secoes : []);
  const grupos: Array<GrupoMesa<Secao>> = [
    {
      titulo: 'Acessos',
      secoes: [
        ...se(vePermissoes, { id: 'cargos', rotulo: 'Cargos', icone: 'user-cog' }),
        ...se(veAuditoria, { id: 'auditoria', rotulo: 'Auditoria', icone: 'clock' }),
      ],
    },
    {
      titulo: 'Estrutura',
      secoes: se(
        vePermissoes,
        { id: 'regioes', rotulo: 'Regiões', icone: 'building' },
        { id: 'regimes', rotulo: 'Regimes', icone: 'briefcase' },
        { id: 'modulos', rotulo: 'Módulos', icone: 'layout-dashboard' },
      ),
    },
    {
      titulo: 'Entrada de clientes',
      secoes: se(
        editaClientes,
        { id: 'cadastro', rotulo: 'Cadastro de clientes', icone: 'user-plus' },
        { id: 'validacao', rotulo: 'Listas de validação', icone: 'check-circle' },
      ),
    },
    {
      titulo: 'Aplicativo',
      secoes: se(comAplicativo, { id: 'aplicativo', rotulo: 'Versão', icone: 'smartphone' }, { id: 'avisos', rotulo: 'Avisos', icone: 'bell' }),
    },
  ];

  if (grupos.every((g) => g.secoes.length === 0)) {
    return (
      <>
        <CabecalhoPagina titulo="Gestor" trilha={['Início', 'Administrativo', 'Gestor']} />
        <EstadoVazio icone="shield-check" titulo="Sem permissão" />
      </>
    );
  }

  return (
    <PaginaConfiguracao titulo="Gestor" trilha={['Administrativo']} grupos={grupos}>
      {(secao) => {
        switch (secao) {
          case 'cargos':
            return <CargosGestor podeEditar={editaPermissoes} />;
          case 'auditoria':
            return <AuditoriaGestor />;
          case 'regioes':
            return <RegioesGestor podeEditar={editaEstrutura} />;
          case 'regimes':
            return <RegimesGestor podeEditar={editaEstrutura} />;
          case 'modulos':
            return <ModulosGestor podeEditar={editaEstrutura} />;
          case 'validacao':
            return <ListasValidacao podeEditar={editaClientes} />;
          case 'avisos':
            return <AvisosAplicativo podeEditar={editaClientes} />;
          case 'cadastro':
            return (
              <MesaFormulario>
                <AbaCadastroClientes podeEditar={editaClientes} />
              </MesaFormulario>
            );
          default:
            return (
              <MesaFormulario>
                <CartaoVersaoAplicativo />
                <CartaoContratoPapel />
                <CartaoLinkBaixarApp />
              </MesaFormulario>
            );
        }
      }}
    </PaginaConfiguracao>
  );
}
