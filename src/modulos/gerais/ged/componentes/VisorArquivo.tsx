import { useEffect, useState } from 'react';
import { EstadoCarregando, EstadoErro } from '../../../../design-system';
import { Visualizador } from '../../clientes/componentes/Acervo';
import { urlArquivoAcervo } from '../../clientes/servicos/acervoRemoto';
import { servicoClientes } from '../../clientes/servicos/provedorClientes';
import type { AcessoAcervo } from '../../clientes/tipos';
import { nomeArquivo, tipoArquivo } from '../servicos/regrasGed';

/** um arquivo da pasta do cliente, aberto direto do servidor do escritório */
export function VisorArquivo({ clienteId, caminho }: { clienteId: string; caminho: string }) {
  const [acesso, definirAcesso] = useState<{ de: string; valor: AcessoAcervo } | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [zoom, definirZoom] = useState(false);
  const [tentativa, definirTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    definirErro(null);
    servicoClientes.obterAcessoAcervo({ tipo: 'cliente', id: clienteId }).then(
      (valor) => vivo && definirAcesso({ de: clienteId, valor }),
      (e) => vivo && definirErro(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo'),
    );
    return () => {
      vivo = false;
    };
  }, [clienteId, tentativa]);
  useEffect(() => definirZoom(false), [caminho]);

  const nome = nomeArquivo(caminho);
  return (
    <div className="ged-visor">
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => definirTentativa((n) => n + 1)} />
      ) : acesso?.de !== clienteId ? (
        <EstadoCarregando />
      ) : (
        <Visualizador
          arquivo={{ caminho, nome, subpasta: '', tamanho: 0, modificado: '', tipo: tipoArquivo(caminho) }}
          url={urlArquivoAcervo(acesso.valor, caminho)}
          chave={`${clienteId}|${caminho}`}
          zoom={zoom}
          aoAlternarZoom={() => definirZoom((z) => !z)}
        />
      )}
    </div>
  );
}
