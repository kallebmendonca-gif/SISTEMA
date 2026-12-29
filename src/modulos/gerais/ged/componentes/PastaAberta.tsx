import type { ReactNode } from 'react';
import { Icone } from '../../../../design-system';
import { formatarCpf } from '../../clientes/servicos/regrasClientes';
import { diasDesde, folhas, textoDias, TEXTO_ESTADO } from '../servicos/regrasGed';
import type { PastaServico, TipoComId } from '../tipos';

const APOIO = { tem: '', ausente: 'Falta', vencido: 'Vencido', desconhecido: '' } as const;

/** a pasta do cliente: cada documento exigido é uma folha; a que falta fica só no contorno */
export function PastaAberta({ pasta, tipos, hoje, acoes }: { pasta: PastaServico; tipos: TipoComId[]; hoje: string; acoes?: ReactNode }) {
  // o que falta vem na frente, sempre à vista
  const lista = folhas(pasta.itens, pasta.falta, tipos).sort((a, b) => Number(a.estado === 'tem') - Number(b.estado === 'tem'));
  const tem = lista.filter((f) => f.estado === 'tem').length;
  const contada = pasta.falta !== null && lista.length > 0;
  return (
    <article className="ged-pasta" aria-label={pasta.nome}>
      <ol>
        {lista.map((f) => (
          <li key={f.nome} data-estado={f.estado}>
            <strong>{f.nome}</strong>
            {APOIO[f.estado] && <em>{APOIO[f.estado]}</em>}
            {f.estado === 'tem' && <Icone nome="check" tamanho={16} />}
          </li>
        ))}
      </ol>
      <div className="bolso">
        <div className="quem">
          <span className="selo">{pasta.titulo}</span>
          <h2>{pasta.nome}</h2>
          <p>
            {formatarCpf(pasta.cpf)} · {pasta.regiao_nome}
          </p>
          <p>{pasta.antes ? `Em preparação ${textoDias(diasDesde(pasta.aberto_em, hoje))}` : 'Requerimento já enviado'}</p>
        </div>
        <div className="quanto">
          {contada && (
            <p className="numero">
              {tem}
              <small> de {lista.length}</small>
            </p>
          )}
          <p>{TEXTO_ESTADO[pasta.pasta]}</p>
          {pasta.liberado && <p>Requerimento liberado</p>}
        </div>
        {acoes && <footer>{acoes}</footer>}
      </div>
    </article>
  );
}
