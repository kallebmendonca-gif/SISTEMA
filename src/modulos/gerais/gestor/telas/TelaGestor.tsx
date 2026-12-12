import { useEffect, useMemo, useState } from 'react';
import {
  Abas,
  CabecalhoPagina,
  EstadoVazio,
} from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { AbaAuditoria } from '../componentes/AbaAuditoria';
import { AbaCargos } from '../componentes/AbaCargos';
import { AbaListasValidacao } from '../componentes/AbaListasValidacao';
import { AbaPerfis } from '../componentes/AbaPerfis';
import { AbaRegimes } from '../componentes/AbaRegimes';
import { AbaRegioes } from '../componentes/AbaRegioes';

type AbaGestorId = 'perfis' | 'cargos' | 'regioes' | 'regimes' | 'validacao' | 'auditoria';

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
        { id: 'perfis', rotulo: 'Perfis', icone: 'shield' },
        { id: 'cargos', rotulo: 'Cargos', icone: 'user-cog' },
        { id: 'regioes', rotulo: 'Regiões', icone: 'building' },
        { id: 'regimes', rotulo: 'Regimes', icone: 'briefcase' },
      );
    }
    if (podeEditarValidacao) {
      lista.push({ id: 'validacao', rotulo: 'Listas de validação', icone: 'check-circle' });
    }
    if (podeVerAuditoria) {
      lista.push({ id: 'auditoria', rotulo: 'Auditoria', icone: 'clock' });
    }
    return lista;
  }, [podeVerAcessos, podeVerAuditoria, podeEditarValidacao]);

  const [abaAtiva, definirAbaAtiva] = useState<AbaGestorId>(
    (abas[0]?.id as AbaGestorId | undefined) ?? 'perfis',
  );

  useEffect(() => {
    if (abas.length > 0 && !abas.some((a) => a.id === abaAtiva)) {
      definirAbaAtiva(abas[0].id as AbaGestorId);
    }
  }, [abas, abaAtiva]);

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Painel do Gestor"
        trilha={['Início', 'Painel do Gestor']}
      />

      {abas.length === 0 ? (
        <EstadoVazio icone="shield-check" titulo="Sem permissão" />
      ) : (
        <>
          <Abas
            itens={abas}
            ativa={abaAtiva}
            aoSelecionar={(id) => definirAbaAtiva(id as AbaGestorId)}
          />

          {abaAtiva === 'perfis' && podeVerAcessos && (
            <AbaPerfis podeEditar={podeEditarAcessos} />
          )}
          {abaAtiva === 'cargos' && podeVerAcessos && (
            <AbaCargos podeEditar={podeEditarAcessos} />
          )}
          {abaAtiva === 'regioes' && podeVerAcessos && (
            <AbaRegioes podeEditar={podeEditarConfig} />
          )}
          {abaAtiva === 'regimes' && podeVerAcessos && (
            <AbaRegimes podeEditar={podeEditarConfig} />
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
