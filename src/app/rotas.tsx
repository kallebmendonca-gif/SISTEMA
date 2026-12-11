import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import {
  Botao,
  EstadoCarregando,
  EstadoVazio,
  ProvedorAviso,
} from '../design-system';
import { ProvedorAcessos, useAcessos } from '../nucleo/acessos';
import { CascaAplicacao } from '../nucleo/casca/CascaAplicacao';
import { TelaInicio } from '../nucleo/casca/TelaInicio';
import { TelaLoginMock } from '../nucleo/casca/TelaLoginMock';
import { ProvedorConfiguracao } from '../nucleo/configuracao';
import {
  ProvedorModulos,
  useModulos,
} from '../nucleo/modulos/pontos-extensao';
import { MANIFESTOS_MODULOS } from '../nucleo/modulos/registro';
import { useNavegacao } from '../nucleo/navegacao';

const TelaCatalogoDesignSystem = lazy(
  () => import('../design-system/TelaCatalogoDesignSystem'),
);

function TelaRotaIndisponivel() {
  const { irPara } = useNavegacao();
  return (
    <EstadoVazio
      icone="shield"
      titulo="Acesso indisponível"
      acao={
        <Botao variante="secundaria" icone="home" onClick={() => irPara('/')}>
          Início
        </Botao>
      }
    />
  );
}

function ArvoreRotas() {
  const { rotasAtivas } = useModulos();
  const { usuarioAtual, carregando } = useAcessos();

  if (carregando && !usuarioAtual) {
    return (
      <div className="min-h-screen bg-fundo p-8">
        <EstadoCarregando variante="cartoes" quantidade={4} />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<TelaLoginMock />} />

      <Route
        path="/*"
        element={
          !usuarioAtual ? (
            <Navigate to="/login" replace />
          ) : (
            <CascaAplicacao>
              <Routes>
                <Route path="/" element={<TelaInicio />} />
                <Route
                  path="/design-system"
                  element={
                    <Suspense
                      fallback={
                        <EstadoCarregando variante="cartoes" quantidade={4} />
                      }
                    >
                      <TelaCatalogoDesignSystem />
                    </Suspense>
                  }
                />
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
                <Route path="*" element={<TelaRotaIndisponivel />} />
              </Routes>
            </CascaAplicacao>
          )
        }
      />
    </Routes>
  );
}

export function Aplicacao() {
  return (
    <BrowserRouter>
      <ProvedorConfiguracao>
        <ProvedorAcessos>
          <ProvedorModulos manifestos={MANIFESTOS_MODULOS}>
            <ProvedorAviso>
              <ArvoreRotas />
            </ProvedorAviso>
          </ProvedorModulos>
        </ProvedorAcessos>
      </ProvedorConfiguracao>
    </BrowserRouter>
  );
}
