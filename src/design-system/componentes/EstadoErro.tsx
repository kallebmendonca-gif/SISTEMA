import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Icone } from './Icone';

export interface PropriedadesEstadoErro {
  titulo?: string;
  mensagem: string;
  aoTentarNovamente?: () => void;
  className?: string;
}

export function EstadoErro({
  titulo = 'Não foi possível carregar os dados',
  mensagem,
  aoTentarNovamente,
  className,
}: PropriedadesEstadoErro) {
  return (
    <div
      role="alert"
      className={juntarClasses(
        'flex flex-col items-center justify-center rounded-lg border border-perigo/30 bg-perigo-suave/40 px-6 py-10 text-center',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-perigo-suave text-perigo">
        <Icone nome="alert" tamanho={24} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-texto">{titulo}</h3>
      <p className="mt-1.5 max-w-md text-sm text-texto-suave">{mensagem}</p>
      {aoTentarNovamente && (
        <div className="mt-5">
          <Botao
            variante="secundaria"
            icone="refresh"
            onClick={aoTentarNovamente}
          >
            Tentar novamente
          </Botao>
        </div>
      )}
    </div>
  );
}
