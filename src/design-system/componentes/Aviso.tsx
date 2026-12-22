import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';

export interface ItemAviso {
  id: string;
  titulo: string;
  descricao?: string;
  tom: Extract<TomSemantico, 'sucesso' | 'perigo' | 'alerta' | 'info'>;
}

interface ValorContextoAviso {
  notificar: (aviso: Omit<ItemAviso, 'id'>) => void;
}

const ContextoAviso = createContext<ValorContextoAviso | null>(null);

const CLASSE_BORDA_TOM: Record<ItemAviso['tom'], string> = {
  sucesso: 'border-sucesso/40 bg-superficie text-texto',
  perigo: 'border-perigo/40 bg-superficie text-texto',
  alerta: 'border-alerta/40 bg-superficie text-texto',
  info: 'border-info/40 bg-superficie text-texto',
};

const CLASSE_ICONE_TOM: Record<ItemAviso['tom'], string> = {
  sucesso: 'text-sucesso',
  perigo: 'text-perigo',
  alerta: 'text-alerta',
  info: 'text-info',
};

const ICONE_TOM: Record<ItemAviso['tom'], string> = {
  sucesso: 'check-circle',
  perigo: 'x-circle',
  alerta: 'alerta',
  info: 'info',
};

export function ProvedorAviso({ children }: { children: ReactNode }) {
  const [avisos, definirAvisos] = useState<ItemAviso[]>([]);

  const remover = useCallback((id: string) => {
    definirAvisos((atuais) => atuais.filter((item) => item.id !== id));
  }, []);

  const notificar = useCallback(
    (aviso: Omit<ItemAviso, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      definirAvisos((atuais) => [...atuais, { ...aviso, id }]);
      const duracao = aviso.tom === 'perigo' ? 5000 : 3500;
      window.setTimeout(() => remover(id), duracao);
    },
    [remover],
  );

  return (
    <ContextoAviso.Provider value={{ notificar }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notificações"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 pointer-events-none"
      >
        {avisos.map((aviso) => (
          <div
            key={aviso.id}
            role="status"
            className={juntarClasses(
              'pointer-events-auto flex items-start gap-3 rounded-lg border p-4 shadow-flutuante',
              CLASSE_BORDA_TOM[aviso.tom],
            )}
          >
            <span className={juntarClasses('mt-0.5 shrink-0', CLASSE_ICONE_TOM[aviso.tom])}>
              <Icone nome={ICONE_TOM[aviso.tom]} tamanho={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-texto">{aviso.titulo}</p>
              {aviso.descricao && (
                <p className="mt-0.5 text-xs text-texto-suave">
                  {aviso.descricao}
                </p>
              )}
            </div>
            <Botao
              variante="fantasma"
              tamanho="sm"
              apenasIcone
              icone="x"
              aria-label="Fechar aviso"
              onClick={() => remover(aviso.id)}
            />
          </div>
        ))}
      </div>
    </ContextoAviso.Provider>
  );
}

export function useAviso(): ValorContextoAviso {
  const contexto = useContext(ContextoAviso);
  if (!contexto) {
    throw new Error('useAviso precisa ser usado dentro de ProvedorAviso');
  }
  return contexto;
}
