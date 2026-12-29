import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  BotaoPilula,
  Campo,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Mensagem,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { servicoRegrasApi, type ResumoVersao, type VersaoRegras } from '../servicos/servicoRegrasApi';

type Rascunho = { chave: string; titulo: string; texto: string };

let novas = 0;
const emBranco = (): Rascunho => ({ chave: `nova-${++novas}`, titulo: '', texto: '' });

/** as regras em vigor, numa das partes do Início; o gestor escreve ali mesmo a próxima versão */
export default function RegrasInicio() {
  const podeEditar = usePermissao('regras:regulamento:editar');
  const { notificar } = useAviso();
  const [atual, definirAtual] = useState<VersaoRegras | null>(null);
  const [versoes, definirVersoes] = useState<ResumoVersao[]>([]);
  const [vista, definirVista] = useState<VersaoRegras | null>(null);
  const [carregado, definirCarregado] = useState(false);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErroCarga(null);
    try {
      const r = await servicoRegrasApi.obter();
      definirAtual(r.versao);
      definirVersoes(r.versoes);
      definirVista(r.versao);
      definirCarregado(true);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const salvas = useMemo<Rascunho[]>(
    () => (atual?.itens ?? []).map((i, n) => ({ chave: `${atual!.numero}-${n}`, titulo: i.titulo ?? '', texto: i.texto })),
    [atual],
  );
  const ed = useModoEdicao(salvas);

  async function verVersao(numero: number) {
    if (numero === atual?.numero) return definirVista(atual);
    try {
      definirVista(await servicoRegrasApi.obterVersao(numero));
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao carregar' });
    }
  }

  async function publicar() {
    const deuCerto = await ed.executarSalvamento(async (itens) => {
      const numero = await servicoRegrasApi.publicar(itens.map(({ titulo, texto }) => ({ titulo, texto })));
      notificar({ tom: 'sucesso', titulo: `Versão ${numero} publicada` });
    });
    if (deuCerto) await carregar();
  }

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!carregado) return <EstadoCarregando variante="cartoes" quantidade={2} />;

  // a edição parte sempre da versão em vigor
  const editar = () => {
    definirVista(atual);
    ed.editar();
  };

  if (!vista && !ed.editando) {
    return (
      <EstadoVazio
        icone="book-open"
        titulo="Nenhuma regra publicada"
        acao={
          podeEditar && (
            <Botao
              icone="plus"
              onClick={() => {
                ed.editar();
                ed.atualizar([emBranco()]);
              }}
            >
              Escrever regras
            </Botao>
          )
        }
      />
    );
  }

  return (
    <section className="nova-painel nova-regulamento" aria-label="Regras">
      <header>
        {ed.editando || !vista ? (
          <>
            <strong>{(atual?.numero ?? 0) + 1}</strong>
            <p>Próxima versão</p>
          </>
        ) : (
          <>
            <strong>{vista.numero}</strong>
            <p>
              {vista.numero === atual?.numero ? 'Versão em vigor' : 'Versão anterior'}
              <small>{[formatarDataHoraBr(vista.publicadoEm), vista.publicadoPor].filter(Boolean).join(' · ')}</small>
            </p>
            {versoes.length > 1 && (
              <ul aria-label="Versões">
                {versoes.map((v) => (
                  <li key={v.numero}>
                    <button type="button" aria-pressed={v.numero === vista.numero} onClick={() => void verVersao(v.numero)}>
                      Versão {v.numero}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {podeEditar && vista.numero === atual?.numero && (
              <BotaoPilula tom="vidro" icone="edit" onClick={editar}>
                Editar
              </BotaoPilula>
            )}
          </>
        )}
      </header>
      {ed.editando ? <Edicao ed={ed} aoPublicar={() => void publicar()} /> : vista && <Leitura versao={vista} />}
    </section>
  );
}

function Leitura({ versao }: { versao: VersaoRegras }) {
  return (
    <div key={versao.numero} className="regras">
      <ol>
        {versao.itens.map((r, i) => (
          <li key={i}>
            <b aria-hidden="true">{i + 1}</b>
            <div>
              {r.titulo && <h3>{r.titulo}</h3>}
              <p>{r.texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Edicao({ ed, aoPublicar }: { ed: ReturnType<typeof useModoEdicao<Rascunho[]>>; aoPublicar: () => void }) {
  const itens = ed.rascunho;
  const trocar = (lista: Rascunho[]) => {
    ed.atualizar(lista);
    // os erros vêm pela posição: mudou a ordem, não valem mais
    ed.definirErros({});
  };
  const mudar = (i: number, campo: 'titulo' | 'texto', valor: string) => {
    ed.atualizar(itens.map((r, n) => (n === i ? { ...r, [campo]: valor } : r)));
    ed.limparErro(`itens.${i}.${campo}`);
  };
  const mover = (i: number, d: -1 | 1) => {
    const lista = [...itens];
    [lista[i], lista[i + d]] = [lista[i + d], lista[i]];
    trocar(lista);
  };
  return (
    <form
      className="escrita"
      onSubmit={(e) => {
        e.preventDefault();
        aoPublicar();
      }}
    >
      <ol>
        {itens.map((r, i) => (
          <li key={r.chave}>
            <b aria-hidden="true">{i + 1}</b>
            <Campo rotulo="Título" caixa="livre" maxCaracteres={120} disabled={ed.salvando} valor={r.titulo} aoMudar={(v) => mudar(i, 'titulo', v)} erro={ed.erros[`itens.${i}.titulo`]} />
            <AreaTexto rotulo="Regra" obrigatorio caixa="livre" linhas={2} maxCaracteres={3000} disabled={ed.salvando} valor={r.texto} aoMudar={(v) => mudar(i, 'texto', v)} erro={ed.erros[`itens.${i}.texto`]} />
            <div>
              <Botao variante="fantasma" tamanho="sm" apenasIcone icone="chevron-up" aria-label={`Subir a regra ${i + 1}`} disabled={ed.salvando || i === 0} onClick={() => mover(i, -1)} />
              <Botao variante="fantasma" tamanho="sm" apenasIcone icone="chevron-down" aria-label={`Descer a regra ${i + 1}`} disabled={ed.salvando || i === itens.length - 1} onClick={() => mover(i, 1)} />
              <Botao variante="fantasma" tamanho="sm" apenasIcone icone="trash" aria-label={`Remover a regra ${i + 1}`} disabled={ed.salvando} onClick={() => trocar(itens.filter((_, n) => n !== i))} />
            </div>
          </li>
        ))}
      </ol>
      {ed.erroGeral && <Mensagem tom="perigo">{ed.erroGeral}</Mensagem>}
      <footer>
        <Botao type="button" variante="secundaria" icone="plus" disabled={ed.salvando} onClick={() => ed.atualizar([...itens, emBranco()])}>
          Regra
        </Botao>
        <Botao type="button" variante="secundaria" className="ml-auto" disabled={ed.salvando} onClick={ed.cancelar}>
          Cancelar
        </Botao>
        <Botao type="submit" icone="check" carregando={ed.salvando} disabled={ed.salvando || !ed.mudou || itens.length === 0}>
          Publicar
        </Botao>
      </footer>
    </form>
  );
}
