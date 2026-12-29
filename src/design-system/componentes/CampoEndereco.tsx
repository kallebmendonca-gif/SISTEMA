import { useEffect, useRef, useState } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { consultarCep } from '../utilitarios/consultarCep';
import type { ResultadoCep } from '../utilitarios/consultarCep';
import { soDigitos } from '../utilitarios/regrasCampo';
import { sugerirBairros, sugerirCeps, sugerirRuas } from '../utilitarios/lugares';
import { mascararCep } from '../utilitarios/mascaras';
import { useEnderecosDoMunicipio } from '../utilitarios/useLugares';
import { Campo } from './Campo';
import { CampoSugestoes } from './CampoSugestoes';
import { SelecaoUf } from './SelecaoUf';

export interface ValorEndereco {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export const ENDERECO_VAZIO: ValorEndereco = {
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

export type ErrosEndereco = Partial<Record<keyof ValorEndereco, string>>;

export interface PropriedadesCampoEndereco {
  valor: ValorEndereco;
  aoMudar: (valor: ValorEndereco) => void;
  erros?: ErrosEndereco;
  desabilitado?: boolean;
  /** o lugar do cadastro: sem bairro conhecido, as sugestões são as dele */
  localidade?: string;
  aoConsultarCep?: (cep: string) => Promise<ResultadoCep | null>;
  className?: string;
}

export function formatarEnderecoResumo(
  endereco?: Partial<ValorEndereco> | null,
): string {
  if (!endereco) return '';
  const linhaPrincipal = [
    endereco.logradouro?.trim(),
    endereco.numero?.trim(),
    endereco.complemento?.trim(),
  ]
    .filter(Boolean)
    .join(', ');
  const cidadeUf = [endereco.cidade?.trim(), endereco.uf?.trim()]
    .filter(Boolean)
    .join('/');
  const partes = [
    linhaPrincipal,
    endereco.bairro?.trim(),
    cidadeUf,
    endereco.cep?.trim(),
  ].filter(Boolean);
  return partes.join(' — ');
}

export function CampoEndereco({
  valor,
  aoMudar,
  erros,
  desabilitado = false,
  localidade,
  aoConsultarCep = consultarCep,
  className,
}: PropriedadesCampoEndereco) {
  const [buscandoCep, definirBuscandoCep] = useState(false);
  const conhecidos = useEnderecosDoMunicipio(valor.cidade, valor.uf);
  const digitosCep = soDigitos(valor.cep);
  const ceps = conhecidos && digitosCep.length < 8 ? sugerirCeps(conhecidos, valor.bairro, localidade).filter((c) => c.startsWith(digitosCep)).map(mascararCep) : [];
  const valorAtualRef = useRef<ValorEndereco>(valor);
  const ultimoCepConsultadoRef = useRef<string>('');
  const sequenciaConsultaRef = useRef<number>(0);

  useEffect(() => {
    valorAtualRef.current = valor;
  }, [valor]);

  function atualizarCampo<K extends keyof ValorEndereco>(
    campo: K,
    novoValor: ValorEndereco[K],
  ) {
    const proximo: ValorEndereco = { ...valorAtualRef.current, [campo]: novoValor };
    valorAtualRef.current = proximo;
    aoMudar(proximo);
  }

  async function dispararConsultaCep(cepBruto: string) {
    const digitos = soDigitos(cepBruto);
    if (digitos.length !== 8) return;
    if (digitos === ultimoCepConsultadoRef.current) return;

    ultimoCepConsultadoRef.current = digitos;
    const sequencia = sequenciaConsultaRef.current + 1;
    sequenciaConsultaRef.current = sequencia;
    definirBuscandoCep(true);

    try {
      const resultado = await aoConsultarCep(digitos);
      if (sequencia !== sequenciaConsultaRef.current) return;
      if (!resultado) return;

      const base = valorAtualRef.current;
      const atualizado: ValorEndereco = {
        ...base,
        cep: resultado.cep || base.cep,
        logradouro: resultado.logradouro || base.logradouro,
        bairro: resultado.bairro || base.bairro,
        cidade: resultado.cidade || base.cidade,
        uf: resultado.uf || base.uf,
      };
      valorAtualRef.current = atualizado;
      aoMudar(atualizado);
    } finally {
      if (sequencia === sequenciaConsultaRef.current) {
        definirBuscandoCep(false);
      }
    }
  }

  function lidarMudancaCep(novoCep: string) {
    const digitos = soDigitos(novoCep);
    if (digitos.length < 8) {
      ultimoCepConsultadoRef.current = '';
    }
    atualizarCampo('cep', novoCep);
    if (digitos.length === 8) {
      void dispararConsultaCep(novoCep);
    }
  }

  return (
    <div className={juntarClasses('grid grid-cols-1 md:grid-cols-6 gap-4', className)}>
      <CampoSugestoes
        rotulo="CEP"
        sugestoes={ceps}
        aoEscolher={(c) => atualizarCampo('cep', c)}
        tipo="cep"
        valor={valor.cep}
        aoMudar={lidarMudancaCep}
        onBlur={(e) => {
          void dispararConsultaCep(e.target.value);
        }}
        erro={erros?.cep}
        ajuda={buscandoCep ? 'Consultando CEP...' : undefined}
        disabled={desabilitado}
        className="md:col-span-2"
      />
      <CampoSugestoes
        rotulo="Logradouro"
        sugestoes={conhecidos ? sugerirRuas(conhecidos, valor.logradouro, valor.bairro, localidade) : []}
        tipo="texto"
        valor={valor.logradouro}
        aoMudar={(v) => atualizarCampo('logradouro', v)}
        erro={erros?.logradouro}
        disabled={desabilitado}
        className="md:col-span-4"
      />
      <Campo
        rotulo="Número"
        tipo="texto"
        valor={valor.numero}
        aoMudar={(v) => atualizarCampo('numero', v)}
        erro={erros?.numero}
        disabled={desabilitado}
        className="md:col-span-2"
      />
      <Campo
        rotulo="Complemento"
        tipo="texto"
        valor={valor.complemento}
        aoMudar={(v) => atualizarCampo('complemento', v)}
        erro={erros?.complemento}
        disabled={desabilitado}
        className="md:col-span-2"
      />
      <CampoSugestoes
        rotulo="Bairro"
        sugestoes={conhecidos ? sugerirBairros(conhecidos, valor.bairro, localidade) : []}
        tipo="texto"
        valor={valor.bairro}
        aoMudar={(v) => atualizarCampo('bairro', v)}
        erro={erros?.bairro}
        disabled={desabilitado}
        className="md:col-span-2"
      />
      <Campo
        rotulo="Cidade"
        tipo="texto"
        valor={valor.cidade}
        aoMudar={(v) => atualizarCampo('cidade', v)}
        erro={erros?.cidade}
        disabled={desabilitado}
        className="md:col-span-4"
      />
      <SelecaoUf
        rotulo="UF"
        valor={valor.uf}
        aoMudar={(v) => atualizarCampo('uf', v)}
        erro={erros?.uf}
        disabled={desabilitado}
        className="md:col-span-2"
      />
    </div>
  );
}
