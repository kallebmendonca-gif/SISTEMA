import { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import {
  EstadoCarregando,
  IniciaisAnimadas,
  ProvedorAviso,
  ProvedorModoEdicao,
} from '../design-system';
import TelaCatalogoDesignSystem from '../design-system/TelaCatalogoDesignSystem';
import { CAMINHO_BAIXAR_APP } from '../modulos/publico/baixar-app/servicoBaixarApp';
import { TelaBaixarApp } from '../modulos/publico/baixar-app/TelaBaixarApp';
import { TelaPainel } from '../modulos/publico/painel/TelaPainel';
import { TelaCadastroExpress } from '../modulos/publico/cadastro-express/telas/TelaCadastroExpress';
import { ProvedorAcessos, useAcessos } from '../nucleo/acessos';
import { CascaAplicacao } from '../nucleo/casca/CascaAplicacao';
import { TelaCriarSenha } from '../nucleo/casca/TelaCriarSenha';
import { TelaInicio } from '../nucleo/casca/TelaInicio';
import { TelaLogin } from '../nucleo/casca/TelaLogin';
import { ProvedorConfiguracao, useConfiguracao } from '../nucleo/configuracao';
import { ProvedorModulos, useModulos } from '../nucleo/modulos/pontos-extensao';

function CarregandoAplicacao() {
  const { tema } = useConfiguracao();
  return (
    <div className="min-h-screen bg-fundo flex items-center justify-center p-6">
      <IniciaisAnimadas sigla={tema.sigla} className="h-20 sm:h-24" />
    </div>
  );
}

function ConteudoAutenticado() {
  const { usuarioAtual, carregando, trocarSenhaObrigatoria } = useAcessos();
  const { rotasAtivas } = useModulos();

  if (carregando) {
    return <CarregandoAplicacao />;
  }

  if (trocarSenhaObrigatoria) {
    return <TelaCriarSenha />;
  }

  if (!usuarioAtual) {
    return <Navigate to="/login" replace />;
  }

  return (
    <CascaAplicacao>
      <Suspense fallback={<EstadoCarregando variante="ficha" />}>
        <Routes>
          <Route path="/" element={<TelaInicio />} />
          <Route path="/design-system" element={<TelaCatalogoDesignSystem />} />
          {rotasAtivas.map((rota) => {
            const Componente = rota.componente;
            return (
              <Route
                key={rota.caminho}
                path={rota.caminho}
                element={<Componente />}
              />
            );
          })}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </CascaAplicacao>
  );
}

function RotaLogin() {
  const { usuarioAtual, carregando, trocarSenhaObrigatoria } = useAcessos();

  if (carregando) {
    return <CarregandoAplicacao />;
  }

  if (trocarSenhaObrigatoria) {
    return <TelaCriarSenha />;
  }

  if (usuarioAtual) {
    return <Navigate to="/" replace />;
  }

  return <TelaLogin />;
}

function AplicacaoPrivada() {
  return (
    <ProvedorAcessos>
      <ProvedorConfiguracao>
        <ProvedorAviso>
          <ProvedorModoEdicao>
            <ProvedorModulos>
              <Routes>
                <Route path="/login" element={<RotaLogin />} />
                <Route path="/*" element={<ConteudoAutenticado />} />
              </Routes>
            </ProvedorModulos>
          </ProvedorModoEdicao>
        </ProvedorAviso>
      </ProvedorConfiguracao>
    </ProvedorAcessos>
  );
}

export function Aplicacao() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/express/:token" element={<TelaCadastroExpress />} />
        <Route path="/express/a/:token" element={<TelaCadastroExpress agregado />} />
        <Route path="/painel/:token" element={<TelaPainel />} />
        <Route path={CAMINHO_BAIXAR_APP} element={<TelaBaixarApp />} />
        <Route path="/*" element={<AplicacaoPrivada />} />
      </Routes>
    </BrowserRouter>
  );
}
