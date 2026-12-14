import { CampoArquivo, Selecao } from '../../../../design-system';
import type { ArquivoEntrada, DocumentoEntrada, TipoIdentificacao } from '../tipos';

/** os documentos do cadastro, enquanto a tela preenche */
export interface DadosDocumentos {
  tipoIdentificacao: TipoIdentificacao | '';
  arquivos: Record<DocumentoEntrada, File | null>;
}

export const DOCUMENTOS_VAZIOS: DadosDocumentos = {
  tipoIdentificacao: '',
  arquivos: { identificacao: null, video_aceite: null, contrato: null, foto: null },
};

const LIMITE_BYTES = 300 * 1024 * 1024;

/** os mesmos documentos do APP, com o formato que o servidor de arquivos aceita */
const DOCUMENTOS: Array<{ id: DocumentoEntrada; rotulo: string; aceita: string; exts: string[] }> = [
  { id: 'identificacao', rotulo: 'Documento de identificação', aceita: '.pdf,application/pdf', exts: ['pdf'] },
  { id: 'contrato', rotulo: 'Contrato assinado', aceita: '.pdf,application/pdf', exts: ['pdf'] },
  { id: 'foto', rotulo: 'Foto 3x4', aceita: '.jpg,.jpeg,.png,image/jpeg,image/png', exts: ['jpg', 'png'] },
  { id: 'video_aceite', rotulo: 'Vídeo de aceite', aceita: '.mp4,video/mp4', exts: ['mp4'] },
];

const extensao = (f: File) => f.name.toLowerCase().split('.').pop()?.replace('jpeg', 'jpg') ?? '';

/** ['jpg', 'png'] → "JPG ou PNG" */
const rotuloFormatos = (exts: string[]) => exts.map((e) => e.toUpperCase()).join(' ou ');

/** `opcionais`: a venda do closer pode seguir sem documentos; o que vier ainda precisa estar no formato */
export function faltasDocumentos(d: DadosDocumentos, opcionais = false): Record<string, string> {
  const f: Record<string, string> = {};
  if (!d.tipoIdentificacao && (!opcionais || d.arquivos.identificacao)) f['documentos.tipo_identificacao'] = 'Escolha o documento.';
  for (const doc of DOCUMENTOS) {
    const arq = d.arquivos[doc.id];
    if (!arq) {
      if (!opcionais) f[`documentos.${doc.id}`] = 'Escolha o arquivo.';
    }
    else if (!doc.exts.includes(extensao(arq))) f[`documentos.${doc.id}`] = `Use um arquivo ${rotuloFormatos(doc.exts)}.`;
    else if (arq.size > LIMITE_BYTES) f[`documentos.${doc.id}`] = 'Passa de 300 MB.';
  }
  return f;
}

export function arquivosDaEntrada(d: DadosDocumentos): ArquivoEntrada[] {
  return DOCUMENTOS.flatMap((doc) => {
    const arquivo = d.arquivos[doc.id];
    if (!arquivo) return [];
    return [
      {
        documento: doc.id,
        arquivo,
        ...(doc.id === 'identificacao' ? { tipoIdentificacao: d.tipoIdentificacao as TipoIdentificacao } : {}),
      },
    ];
  });
}

export interface PropriedadesDocumentosEntrada {
  valor: DadosDocumentos;
  aoMudar: (v: DadosDocumentos) => void;
  erros: Record<string, string>;
  aoLimparErros: (chaves: string[]) => void;
  desabilitado?: boolean;
  opcionais?: boolean;
}

/** Os documentos que sobem para a pasta do cliente no servidor. */
export function DocumentosEntrada({ valor, aoMudar, erros, aoLimparErros, desabilitado, opcionais = false }: PropriedadesDocumentosEntrada) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 md:col-span-2">
        <Selecao
          rotulo="Identificação"
          obrigatorio={!opcionais || !!valor.arquivos.identificacao}
          placeholder="Escolha"
          disabled={desabilitado}
          valor={valor.tipoIdentificacao}
          aoMudar={(v) => {
            aoMudar({ ...valor, tipoIdentificacao: v as TipoIdentificacao | '' });
            aoLimparErros(['documentos.tipo_identificacao']);
          }}
          opcoes={[
            { valor: 'rg', rotulo: 'RG' },
            { valor: 'cin', rotulo: 'CIN' },
            { valor: 'cnh', rotulo: 'CNH' },
          ]}
          erro={erros['documentos.tipo_identificacao']}
        />
        <CampoArquivo
          rotulo="Arquivo (PDF)"
          obrigatorio={!opcionais}
          aceita={DOCUMENTOS[0].aceita}
          maxBytes={LIMITE_BYTES}
          desabilitado={desabilitado}
          valor={valor.arquivos.identificacao}
          aoMudar={(arquivo) => {
            aoMudar({ ...valor, arquivos: { ...valor.arquivos, identificacao: arquivo } });
            aoLimparErros(['documentos.identificacao']);
          }}
          erro={erros['documentos.identificacao']}
        />
      </div>
      {DOCUMENTOS.slice(1).map((doc) => (
        <CampoArquivo
          key={doc.id}
          rotulo={`${doc.rotulo} (${rotuloFormatos(doc.exts)})`}
          obrigatorio={!opcionais}
          aceita={doc.aceita}
          maxBytes={LIMITE_BYTES}
          desabilitado={desabilitado}
          valor={valor.arquivos[doc.id]}
          aoMudar={(arquivo) => {
            aoMudar({ ...valor, arquivos: { ...valor.arquivos, [doc.id]: arquivo } });
            aoLimparErros([`documentos.${doc.id}`]);
          }}
          erro={erros[`documentos.${doc.id}`]}
        />
      ))}
    </div>
  );
}
