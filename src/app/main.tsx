import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { Aplicacao } from './rotas';

import { demonstracaoLigada } from '../demonstracao/ativacao';

function iniciar() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Aplicacao />
    </StrictMode>,
  );
}

// modo demonstração (só em desenvolvimento): dados inventados no lugar da API
if (import.meta.env.DEV && demonstracaoLigada()) {
  void import('../demonstracao').then((m) => {
    m.instalarDemonstracao();
    iniciar();
  });
} else {
  iniciar();
}
