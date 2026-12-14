import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { DOCUMENTOS_VAZIOS, faltasDocumentos } from './DocumentosEntrada';

const arquivo = (nome: string) => new File([new Uint8Array(4)], nome);
const com = (foto: File) => ({
  tipoIdentificacao: 'rg' as const,
  arquivos: { ...DOCUMENTOS_VAZIOS.arquivos, identificacao: arquivo('rg.pdf'), contrato: arquivo('c.pdf'), video_aceite: arquivo('v.mp4'), foto },
});

describe('DocumentosEntrada — formato da foto', () => {
  it('aceita JPG, JPEG e PNG', () => {
    for (const nome of ['foto.jpg', 'FOTO.JPEG', 'foto.png']) assert.deepEqual(faltasDocumentos(com(arquivo(nome))), {});
  });
  it('recusa outro formato dizendo os aceitos', () => {
    assert.deepEqual(faltasDocumentos(com(arquivo('foto.webp'))), { 'documentos.foto': 'Use um arquivo JPG ou PNG.' });
  });
});
