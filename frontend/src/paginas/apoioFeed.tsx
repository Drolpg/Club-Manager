import { useState } from 'react'
import { Link } from 'react-router'
import {
  comunicacao,
  enderecoDoArquivo,
  type Comunicado,
  TIPOS_DE_REACAO,
  type DocumentoDoComunicado,
  type TipoDeReacao,
} from '../api/comunicacao'
import { Alerta } from '../componentes'
import { ROTULO_DA_REACAO, mensagemDoErro } from '../mensagens'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { SeloDeSituacao } from '../ui'

// Só http e https: outro esquema, como `javascript:`, continua texto. A pontuação do fim é da frase.
const ENDERECO = /(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]])/

/**
 * Texto de comunicado ou comentário: sempre como texto do React, com as quebras de linha (R9, CA-31). Os
 * endereços viram links.
 */
export function TextoLivre({ texto }: { texto: string }) {
  return (
    <p className="texto-livre">
      {texto.split(ENDERECO).map((parte, posicao) =>
        // Com um grupo na expressão, o `split` alterna texto e endereço.
        posicao % 2 === 1 ? (
          // oxlint-disable-next-line react/no-array-index-key
          <a key={posicao} href={parte} target="_blank" rel="noopener noreferrer">
            {parte}
          </a>
        ) : (
          parte
        ),
      )}
    </p>
  )
}

export function DocumentosLigados({ documentos }: { documentos: DocumentoDoComunicado[] }) {
  if (documentos.length === 0) return null
  return (
    <ul className="lista" aria-label="Documentos">
      {documentos.map((documento) => (
        <li key={documento.id}>
          <a href={enderecoDoArquivo(documento.id)}>{documento.titulo}</a>{' '}
          {documento.situacao === 'ARQUIVADO' && <SeloDeSituacao>Arquivado</SeloDeSituacao>}
        </li>
      ))}
    </ul>
  )
}

/**
 * A contagem por tipo e, para quem pode (`acoes` traz `reagir`), os botões. Escolher de novo o tipo marcado
 * retira a reação: a API decide, e o site mostra o resultado.
 */
export function Reacoes({
  comunicado,
  aoMudar,
}: {
  comunicado: Comunicado
  aoMudar: (novo: Comunicado) => void
}) {
  const [erro, definirErro] = useState<unknown>(null)
  const chave = useChaveDeEnvio()
  // Sem a trava, o segundo clique retira a reação que o primeiro marcou.
  const { enviando, travar } = useTravaDeEnvio()
  const { contagem, minha } = comunicado.reacoes
  const podeReagir = comunicado.acoes.includes('reagir')

  async function reagir(tipo: TipoDeReacao) {
    definirErro(null)
    try {
      const reacoes = await comunicacao.reagir(chave, comunicado.id, tipo, minha)
      aoMudar({ ...comunicado, reacoes })
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <div className="reacoes">
      {TIPOS_DE_REACAO.map((tipo) =>
        podeReagir ? (
          <button
            key={tipo}
            type="button"
            className={minha === tipo ? 'marcado' : undefined}
            aria-pressed={minha === tipo}
            disabled={enviando}
            onClick={() => void travar(() => reagir(tipo))}
          >
            {ROTULO_DA_REACAO[tipo]} <span className="contagem">{contagem[tipo]}</span>
          </button>
        ) : (
          <span key={tipo} className="contagem-de-reacao">
            {ROTULO_DA_REACAO[tipo]} {contagem[tipo]}
          </span>
        ),
      )}
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
    </div>
  )
}

export function Rodape({ comunicado }: { comunicado: Comunicado }) {
  const total = comunicado.total_de_comentarios
  return (
    <Link to={`/feed/${comunicado.id}`}>
      {total === 1 ? '1 comentário' : `${total} comentários`}
    </Link>
  )
}
