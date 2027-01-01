import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { aplicativo, type PaginaDeVersoes, type VersaoDoAplicativo } from '../api/aplicativo'
import { ApiError, recusouOPedido } from '../api/client'
import { Alerta, AreaDeTexto, CargaDoItem, MensagensDoCampo, Pagina } from '../componentes'
import { RETIRAR_VERSAO_DO_APLICATIVO } from '../confirmacoes'
import { diaDoInstante, megabytes } from '../formatos'
import { MaisDaLista } from '../MaisDaLista'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, EstadoVazio, SeloDeSituacao } from '../ui'
import { falhaDaAcao } from '../useAcaoAberta'
import { useCarregarMais } from '../useCarregarMais'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useDescarte } from '../useDescarte'
import { useErroDaLista } from '../useErroDaLista'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'
import { useTravaDeEnvio } from '../useTravaDeEnvio'

/** O teto da API e do proxy. Aqui, só evita um envio longo que seria recusado no fim. */
const TAMANHO_MAXIMO = 60_000_000
const GRANDE_DEMAIS = 'O arquivo passa de 60 MB.'

function avisoDoArquivo(arquivo: File | null, falha: unknown): string | undefined {
  if (arquivo && arquivo.size > TAMANHO_MAXIMO) return GRANDE_DEMAIS
  // Quem recusa o corpo grande demais é o proxy, sem o formato de erro da API.
  if (falha instanceof ApiError && falha.status === 413) return GRANDE_DEMAIS
  return undefined
}

function CampoDoApk({
  aviso,
  erros,
  aoEscolher,
}: {
  aviso?: string
  erros?: string[]
  aoEscolher: (arquivo: File | null) => void
}) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>Arquivo do aplicativo (.apk), de até 60 MB</label>
      <input
        id={id}
        type="file"
        accept=".apk,application/vnd.android.package-archive"
        aria-invalid={!!aviso || !!erros?.length}
        aria-describedby={`${id}-dica ${id}-erros`}
        onChange={(evento) => aoEscolher(evento.target.files?.[0] ?? null)}
      />
      <p id={`${id}-dica`} className="ajuda">
        A versão e o código são lidos do próprio arquivo.
      </p>
      <MensagensDoCampo id={`${id}-erros`} aviso={aviso} erros={erros} />
    </div>
  )
}

function FormularioDePublicacao({ aoPublicar }: { aoPublicar: (versao: VersaoDoAplicativo) => void }) {
  const [arquivo, definirArquivo] = useState<File | null>(null)
  const [novidades, definirNovidades] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const [faltou, definirFaltou] = useState(false)
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)
  const aviso = faltou && !arquivo ? 'Escolha o arquivo do aplicativo.' : avisoDoArquivo(arquivo, erro)

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    definirErro(null)
    definirFaltou(!arquivo)
    if (!arquivo || arquivo.size > TAMANHO_MAXIMO) return
    void travar(async () => {
      try {
        const publicada = await aplicativo.publicar(chave, arquivo, novidades)
        protecao.terminou()
        aoPublicar(publicada)
      } catch (falha) {
        definirErro(falha)
      }
    })
  }

  return (
    <form aria-label="Publicar versão" onSubmit={enviar} onChange={protecao.aoPreencher}>
      <CampoDoApk
        aviso={aviso}
        erros={campos.arquivo}
        aoEscolher={(escolhido) => {
          definirErro(null)
          definirArquivo(escolhido)
        }}
      />
      <AreaDeTexto
        rotulo="O que mudou"
        value={novidades}
        erros={campos.novidades}
        maxLength={1000}
        aoMudar={definirNovidades}
      />
      <Alerta>{erro && !aviso && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
      <Alerta variante="info">
        {enviando ? 'Enviando e conferindo. Não feche esta página.' : null}
      </Alerta>
      <div className="grupo-botoes">
        <Botao type="submit" variante="primario" disabled={enviando}>
          Publicar versão
        </Botao>
      </div>
    </form>
  )
}

function FormularioDaRetirada({
  versao,
  aoRetirar,
  aoFalhar,
  aoFechar,
}: {
  versao: VersaoDoAplicativo
  aoRetirar: () => void
  /** A falha que não prova que nada mudou: a lista pode estar velha. */
  aoFalhar: () => void
  aoFechar: () => void
}) {
  const [motivo, definirMotivo] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const { enviando, travar } = useTravaDeEnvio()
  const { avisos, antesDeDescartar, terminou, dialogo } = useDescarte()
  const campos = errosPorCampo(erro)
  const nome = `Retirar a versão ${versao.versao}`

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    definirErro(null)
    avisos.aoEnviar(true)
    void travar(async () => {
      try {
        await aplicativo.retirar(versao.id, motivo)
        terminou()
        aoRetirar()
      } catch (falha) {
        definirErro(falhaDaAcao(falha))
        if (!recusouOPedido(falha)) aoFalhar()
      }
    }).finally(() => avisos.aoEnviar(false))
  }

  return (
    <>
      <form aria-label={nome} onSubmit={enviar} onChange={avisos.aoPreencher}>
        <p>{RETIRAR_VERSAO_DO_APLICATIVO(versao.versao)}</p>
        <AreaDeTexto
          rotulo="Motivo"
          value={motivo}
          erros={campos.motivo}
          maxLength={300}
          rows={2}
          aoMudar={definirMotivo}
        />
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <div className="grupo-botoes">
          <Botao type="submit" variante="perigo" disabled={enviando}>
            Retirar versão
          </Botao>
          <Botao disabled={enviando} onClick={() => antesDeDescartar(aoFechar)}>
            Cancelar
          </Botao>
        </div>
      </form>
      {dialogo}
    </>
  )
}

function ItemDaVersao({
  versao,
  aoRetirar,
  aoFalhar,
}: {
  versao: VersaoDoAplicativo
  aoRetirar: () => void
  aoFalhar: () => void
}) {
  const [retirando, definirRetirando] = useState(false)
  return (
    <li aria-label={`Versão ${versao.versao}`} className="versao-do-aplicativo">
      <div className="versao-do-aplicativo-topo">
        <strong>{`Versão ${versao.versao}`}</strong>
        {versao.atual && <SeloDeSituacao tom="ok">Oferecida agora</SeloDeSituacao>}
        {versao.retirada_em && <SeloDeSituacao tom="erro">Retirada</SeloDeSituacao>}
      </div>
      <p className="ajuda">
        {`Código ${versao.codigo}\u00a0· ${megabytes(versao.tamanho)}\u00a0· ` +
          `publicada por ${versao.publicada_por} em ${diaDoInstante(versao.publicada_em)}`}
      </p>
      <p className="texto-livre">{versao.novidades}</p>
      {versao.retirada_em && (
        <p>
          {`Retirada por ${versao.retirada_por ?? 'alguém'} em ${diaDoInstante(versao.retirada_em)}: ` +
            versao.motivo_da_retirada}
        </p>
      )}
      {!versao.retirada_em && !versao.arquivo_no_servidor && (
        <Alerta variante="aviso">O arquivo não está no servidor. Envie o mesmo arquivo de novo.</Alerta>
      )}
      {!versao.retirada_em &&
        (retirando ? (
          <FormularioDaRetirada
            versao={versao}
            aoRetirar={() => {
              definirRetirando(false)
              aoRetirar()
            }}
            aoFalhar={aoFalhar}
            aoFechar={() => definirRetirando(false)}
          />
        ) : (
          <div className="grupo-botoes">
            <Botao
              variante="perigo"
              tamanho="pequeno"
              aria-label={`Retirar a versão ${versao.versao}`}
              onClick={() => definirRetirando(true)}
            >
              Retirar
            </Botao>
          </div>
        ))}
    </li>
  )
}

/** O administrador publica o APK, que o servidor confere, e retira a versão com defeito (RF-196 a RF-198). */
export function VersoesDoAplicativo() {
  const [pagina, definirPagina] = useState<PaginaDeVersoes | null>(null)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const [mensagem, definirMensagem] = useState<string | null>(null)
  // Muda a cada publicação: o formulário seguinte nasce vazio, inclusive o campo do arquivo.
  const [publicadas, definirPublicadas] = useState(0)
  const [leitura, definirLeitura] = useState(0)
  const pedir = useOrdemDasRespostas()
  const mais = useCarregarMais(String(leitura))
  const mensagemRef = useRef<HTMLDivElement>(null)

  const ler = useCallback(() => {
    const ehAtual = pedir()
    return aplicativo.versoes().then((resposta) => {
      if (!ehAtual()) return
      definirPagina(resposta)
      definirLeitura((atual) => atual + 1)
    })
  }, [pedir])

  useEffect(() => {
    ler().catch(definirErro)
  }, [ler, tentativa, definirErro])

  /** Qual é a oferecida agora quem diz é a API: a lista vem de novo. */
  function relerDepoisDe(texto: string) {
    definirMensagem(texto)
    mensagemRef.current?.focus()
    ler().catch(definirErro)
  }

  function carregarMais() {
    const ultima = pagina?.itens.at(-1)
    if (!ultima) return
    mais.carregarMais(
      () => aplicativo.versoes(ultima.codigo),
      (seguinte) =>
        definirPagina((atual) =>
          atual && { itens: [...atual.itens, ...seguinte.itens], tem_mais: seguinte.tem_mais },
        ),
    )
  }

  return (
    <Pagina
      titulo="Versões do aplicativo"
      subtitulo="O servidor confere a assinatura do arquivo antes de oferecê-lo a quem entrou no site."
    >
      <div ref={mensagemRef} tabIndex={-1}>
        <Alerta variante="ok">{mensagem}</Alerta>
      </div>
      <Cartao titulo="Publicar uma versão">
        <FormularioDePublicacao
          key={publicadas}
          aoPublicar={(versao) => {
            definirPublicadas((atual) => atual + 1)
            relerDepoisDe(
              `Versão ${versao.versao} (código ${versao.codigo}) publicada. Quem tem uma versão anterior ` +
                'com o aviso vai vê-lo ao abrir o aplicativo.',
            )
          }}
        />
      </Cartao>
      <Cartao titulo="Versões publicadas">
        {!pagina ? (
          <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
        ) : (
          <>
            <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
            {pagina.itens.length === 0 ? (
              <EstadoVazio>Nenhuma versão publicada ainda.</EstadoVazio>
            ) : (
              <ul className="lista-limpa">
                {pagina.itens.map((versao) => (
                  <ItemDaVersao
                    key={versao.id}
                    versao={versao}
                    aoRetirar={() => relerDepoisDe(`Versão ${versao.versao} retirada.`)}
                    aoFalhar={() => void ler().catch(() => undefined)}
                  />
                ))}
              </ul>
            )}
            <MaisDaLista
              temMais={pagina.tem_mais}
              carregando={mais.carregando}
              falha={mais.falha}
              aoCarregar={carregarMais}
            />
          </>
        )}
      </Cartao>
    </Pagina>
  )
}
