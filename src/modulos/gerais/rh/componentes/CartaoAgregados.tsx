import { useEffect, useState } from 'react';
import {
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  Selo,
  mascararTelefone,
} from '../../../../design-system';
import {
  servicoAgregadosApi,
  type Agregado,
} from '../../equipe/servicos/servicoAgregadosApi';

/** os indicadores que a pessoa cadastrou (sem acesso; ela os paga) */
export function CartaoAgregados({ pessoaId }: { pessoaId: string }) {
  const [agregados, definirAgregados] = useState<Agregado[] | null>(null);

  useEffect(() => {
    let vivo = true;
    servicoAgregadosApi
      .listarDaPessoa(pessoaId)
      .then((l) => vivo && definirAgregados(l))
      .catch(() => vivo && definirAgregados([]));
    return () => {
      vivo = false;
    };
  }, [pessoaId]);

  return (
    <Cartao>
      <CabecalhoCartao titulo="Indicadores agregados" />
      <CorpoCartao>
        {agregados === null ? (
          <EstadoCarregando variante="linhas" quantidade={2} />
        ) : agregados.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum indicador</p>
        ) : (
          <ul className="divide-y divide-borda">
            {agregados.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
                <span className="min-w-0 flex-1 font-medium text-texto">{a.nome}</span>
                <span className="text-xs tabular-nums text-texto-suave">
                  {a.telefone ? mascararTelefone(a.telefone) : '—'}
                </span>
                <span className="text-xs tabular-nums text-texto-suave">
                  {a.reservas} {a.reservas === 1 ? 'reserva' : 'reservas'} · {a.clientes} {a.clientes === 1 ? 'cliente' : 'clientes'}
                </span>
                <Selo tom={a.ativo ? 'sucesso' : 'neutro'}>
                  {a.ativo ? 'Ativo' : 'Inativo'}
                </Selo>
              </li>
            ))}
          </ul>
        )}
      </CorpoCartao>
    </Cartao>
  );
}
