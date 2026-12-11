import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Alternador } from './Alternador';
import { Icone } from './Icone';
import { Selo } from './Selo';
import type { TomSemantico } from './Selo';

export type EstadoVinculoVisual = 'ativo' | 'pendente' | 'desativado';

export interface PropriedadesQuadroVinculo {
  titulo: string;
  descricao?: string;
  icone: string;
  estado: EstadoVinculoVisual;
  aoAlternar?: (ligar: boolean) => void;
  podeAlterar?: boolean;
  carregando?: boolean;
  children?: ReactNode;
  className?: string;
}

const CONFIG_ESTADO: Record<
  EstadoVinculoVisual,
  { rotulo: string; tom: TomSemantico; icone: string }
> = {
  ativo: { rotulo: 'Ativo', tom: 'sucesso', icone: 'check-circle' },
  pendente: { rotulo: 'Pendente', tom: 'alerta', icone: 'clock' },
  desativado: { rotulo: 'Desativado', tom: 'neutro', icone: 'x-circle' },
};

export function QuadroVinculo({
  titulo,
  descricao,
  icone,
  estado,
  aoAlternar,
  podeAlterar = false,
  carregando = false,
  children,
  className,
}: PropriedadesQuadroVinculo) {
  const infoEstado = CONFIG_ESTADO[estado];
  const ligado = estado === 'ativo' || estado === 'pendente';

  return (
    <section
      aria-label={`Vínculo ${titulo}`}
      className={juntarClasses(
        'rounded-lg border bg-superficie transition-colors duration-150',
        estado === 'ativo'
          ? 'border-borda-forte'
          : 'border-borda',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-borda px-5 py-4">
        <div className="flex flex-1 items-start gap-3 min-w-0">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-padrao bg-superficie-elevada text-texto">
            <Icone nome={icone} tamanho={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-texto">{titulo}</h3>
              <Selo tom={infoEstado.tom} icone={infoEstado.icone}>
                {infoEstado.rotulo}
              </Selo>
            </div>
            {descricao && (
              <p className="mt-0.5 text-sm text-texto-suave">{descricao}</p>
            )}
          </div>
        </div>

        {aoAlternar && (
          <Alternador
            ligado={ligado}
            desabilitado={!podeAlterar || carregando}
            aoMudar={aoAlternar}
            ariaLabel={`${ligado ? 'Desligar' : 'Ligar'} vínculo ${titulo}`}
          />
        )}
      </div>

      {estado !== 'desativado' && <div className="p-5">{children}</div>}
    </section>
  );
}
