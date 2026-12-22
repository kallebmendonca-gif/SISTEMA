import { useMemo } from 'react';
import {
  CabecalhoPagina,
  EstadoVazio,
} from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { AbaAuditoria } from '../componentes/AbaAuditoria';
import { AbaCadastroClientes } from '../componentes/AbaCadastroClientes';
import { AbaCargos } from '../componentes/AbaCargos';
import { AbaListasValidacao } from '../componentes/AbaListasValidacao';
import { AbaModulos } from '../componentes/AbaModulos';
import { AbaRegimes } from '../componentes/AbaRegimes';
import { AbaRegioes } from '../componentes/AbaRegioes';

type AbaGestorId = 'cargos' | 'regioes' | 'regimes' | 'modulos' | 'cadastro' | 'validacao' | 'auditoria';

export default function TelaGestor() {
  const podeVerAcessos = usePermissao('gestor:acessos:ver');
  const podeEditarAcessos = usePermissao('gestor:acessos:editar');
  const podeEditarConfig = usePermissao('gestor:config:editar');
  const podeVerAuditoria = usePermissao('gestor:auditoria:ver');
  const podeEditarValidacao = usePermissao('clientes:configuracao:editar');

  const abas = useMemo<ItemAba[]>(() => {
    const lista: ItemAba[] = [];
    if (podeVerAcessos) {
      lista.push(
        { id: 'cargos', rotulo: 'Cargos', icone: 'user-cog' },
        { id: 'regioes', rotulo: 'Regiões', icone: 'building' },
        { id: 'regimes', rotulo: 'Regimes', icone: 'briefcase' },
        { id: 'modulos', rotulo: 'Módulos', icone: 'layout-dashboard' },
      );
    }
    if (podeEditarValidacao) {
      lista.push(
        { id: 'cadastro', rotulo: 'Cadastro de clientes', icone: 'user-plus' },
        { id: 'validacao', rotulo: 'Listas de validação', icone: 'check-circle' },
      );
    }
    if (podeVerAuditoria) {
      lista.push({ id: 'auditoria', rotulo: 'Auditoria', icone: 'clock' });
    }
    return lista;
  }, [podeVerAcessos, podeVerAuditoria, podeEditarValidacao]);

  // a função vem da linha do alto (?aba=)
  const { buscaAtual } = useNavegacao();
  const abaDaUrl = new URLSearchParams(buscaAtual).get('aba');
  const abaAtiva = (abas.find((a) => a.id === abaDaUrl) ?? abas[0])?.id as AbaGestorId | undefined;
  const rotuloAba = abas.find((a) => a.id === abaAtiva)?.rotulo;

  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo={rotuloAba ?? 'Painel do Gestor'} trilha={['Painel do Gestor']} />

      {abas.length === 0 ? (
        <EstadoVazio icone="shield-check" titulo="Sem permissão" />
      ) : (
        <>

          {abaAtiva === 'cargos' && podeVerAcessos && (
            <AbaCargos podeEditar={podeEditarAcessos} />
          )}
          {abaAtiva === 'regioes' && podeVerAcessos && (
            <AbaRegioes podeEditar={podeEditarConfig} />
          )}
          {abaAtiva === 'regimes' && podeVerAcessos && (
            <AbaRegimes podeEditar={podeEditarConfig} />
          )}
          {abaAtiva === 'modulos' && podeVerAcessos && (
            <AbaModulos podeEditar={podeEditarConfig} />
          )}
          {abaAtiva === 'cadastro' && podeEditarValidacao && (
            <AbaCadastroClientes podeEditar={podeEditarValidacao} />
          )}
          {abaAtiva === 'validacao' && podeEditarValidacao && (
            <AbaListasValidacao podeEditar={podeEditarValidacao} />
          )}
          {abaAtiva === 'auditoria' && podeVerAuditoria && <AbaAuditoria />}
        </>
      )}
    </div>
  );
}
