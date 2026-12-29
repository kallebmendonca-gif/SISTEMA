import { useCallback, useEffect, useState } from 'react';
import { AreaTexto, Botao, Icone, Modal, useAviso } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { folhas, TEXTO_ESTADO } from '../servicos/regrasGed';
import { servicoGed } from '../servicos/servicoGedApi';
import type { PastaDoServicoApi } from '../tipos';

/** a pasta do cliente para este serviço: o que falta antes do requerimento e, para quem pode, a liberação */
export function PastaDoServico({ servicoId, situacao }: { servicoId: string; situacao?: string }) {
  const { config } = useConfiguracao();
  const ligados = config.escritorio.modulosAtivos;
  const ligado = !ligados.length || ligados.includes('ged');
  const { notificar } = useAviso();
  const [dados, definirDados] = useState<PastaDoServicoApi | null>(null);
  const [liberando, definirLiberando] = useState(false);
  const [motivo, definirMotivo] = useState('');
  const [erro, definirErro] = useState<string | undefined>();
  const [enviando, definirEnviando] = useState(false);

  const carregar = useCallback(() => {
    let vivo = true;
    if (ligado)
      servicoGed.doServico(servicoId).then(
        (d) => vivo && definirDados(d),
        // sem o GED o serviço segue como está
        () => vivo && definirDados(null),
      );
    return () => {
      vivo = false;
    };
  }, [ligado, servicoId]);
  // a etapa mudou: a pasta pode deixar de importar
  useEffect(() => carregar(), [carregar, situacao]);

  if (!ligado || !dados || dados.pasta === 'sem_exigencia' || (!dados.antes && !dados.liberacao)) return null;

  const lista = folhas(dados.itens, dados.falta, dados.tipos_documento);
  const faltam = lista.filter((f) => f.estado === 'ausente' || f.estado === 'vencido');
  const bloqueado = dados.bloqueia && !dados.liberacao && dados.pasta !== 'completa';

  async function liberar() {
    definirEnviando(true);
    definirErro(undefined);
    try {
      await servicoGed.liberar(servicoId, motivo);
      definirLiberando(false);
      definirMotivo('');
      notificar({ tom: 'sucesso', titulo: 'Requerimento liberado' });
      carregar();
    } catch (e) {
      definirErro((e instanceof ErroApi && e.campos?.motivo) || (e instanceof Error ? e.message : 'Não foi possível liberar'));
    } finally {
      definirEnviando(false);
    }
  }

  return (
    <section className="ged-tira" data-estado={dados.pasta} data-bloqueado={bloqueado || undefined} aria-label="Pasta do cliente">
      <div className="mini" aria-hidden="true">
        {lista.map((f) => (
          <i key={f.nome} data-estado={f.estado} />
        ))}
        <span>
          <Icone nome={bloqueado ? 'lock' : dados.pasta === 'completa' ? 'check' : 'folder'} tamanho={16} />
        </span>
      </div>
      <div className="texto">
        <strong>{bloqueado ? 'Requerimento bloqueado' : TEXTO_ESTADO[dados.pasta]}</strong>
        {bloqueado && dados.pasta !== 'incompleta' && <p>{dados.aviso ?? TEXTO_ESTADO[dados.pasta]}</p>}
        {!bloqueado && dados.pasta === 'nao_conferida' && <p>{dados.aviso}</p>}
        {faltam.length > 0 && (
          <ul aria-label="Falta na pasta">
            {faltam.map((f) => (
              <li key={f.nome} data-estado={f.estado}>
                {f.nome}
                {f.estado === 'vencido' && ' (VENCIDO)'}
              </li>
            ))}
          </ul>
        )}
        {dados.liberacao && (
          <p>
            Liberado por {dados.liberacao.autor ?? '—'} em {formatarDataHoraBr(dados.liberacao.em)}: {dados.liberacao.motivo}
          </p>
        )}
      </div>
      {dados.pode_liberar && (
        <Botao variante="secundaria" icone="key" onClick={() => definirLiberando(true)}>
          Liberar
        </Botao>
      )}
      <Modal
        aberto={liberando}
        aoFechar={() => !enviando && definirLiberando(false)}
        titulo="Liberar requerimento"
        rodape={
          <Botao carregando={enviando} disabled={motivo.trim().length < 5} onClick={() => void liberar()}>
            Liberar
          </Botao>
        }
      >
        <div className="space-y-4">
          <div className="ged-tira">
            <div className="texto">
              <strong>{faltam.length ? 'Falta na pasta' : TEXTO_ESTADO[dados.pasta]}</strong>
              {faltam.length > 0 && (
                <ul>
                  {faltam.map((f) => (
                    <li key={f.nome} data-estado={f.estado}>
                      {f.nome}
                      {f.estado === 'vencido' && ' (VENCIDO)'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <AreaTexto rotulo="Motivo" obrigatorio caixa="livre" linhas={3} maxCaracteres={500} disabled={enviando} valor={motivo} aoMudar={(v) => { definirMotivo(v); definirErro(undefined); }} erro={erro} />
        </div>
      </Modal>
    </section>
  );
}
