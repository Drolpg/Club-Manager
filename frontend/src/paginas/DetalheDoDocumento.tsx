import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { comunicacao, enderecoDoArquivo, type DetalheDoDocumento } from '../api/comunicacao'
import { Alerta, Campo, CargaDoItem, Pagina } from '../componentes'
import { dataCurta, dataEHora } from '../formatos'
import {
  SITUACAO_DA_VERSAO,
  SITUACAO_DO_DOCUMENTO,
  TIPO_DE_DOCUMENTO,
  errosPorCampo,
  mensagemDoErro,
} from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, Destaque, Medida, SeloDeSituacao } from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { useErroDaLista } from '../useErroDaLista'
import { TextoLivre } from './apoioFeed'

function NovaVersao({ id, aoConcluir }: { id: string; aoConcluir: (novo: DetalheDoDocumento) => void }) {
  const arquivoId = useId()
  const [motivo, definirMotivo] = useState('')
  const [arquivo, definirArquivo] = useState<File | null>(null)
  // O navegador guarda o nome do arquivo no campo: só um campo novo o esvazia depois do envio.
  const [campoDeArquivo, definirCampoDeArquivo] = useState(0)
  const [enviada, definirEnviada] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const chave = useChaveDeEnvio()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const campos = errosPorCampo(erro)

  async function criar() {
    definirErro(null)
    definirEnviada(false)
    try {
      aoConcluir(await comunicacao.novaVersao(chave, id, { motivo, arquivo }))
      definirMotivo('')
      definirArquivo(null)
      definirCampoDeArquivo((atual) => atual + 1)
      definirEnviada(true)
      protecao.terminou()
    } catch (e) {
      definirErro(e)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(criar)
  }

  return (
    <Cartao>
      <form aria-label="Nova versão" onSubmit={enviar} onChange={protecao.aoPreencher}>
        <h2 className="ds-cartao-titulo">Nova versão</h2>
        <Campo rotulo="Motivo" value={motivo} erros={campos.motivo} aoMudar={definirMotivo} />
        <div className="campo">
          <label htmlFor={arquivoId}>Arquivo</label>
          <input
            key={campoDeArquivo}
            id={arquivoId}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(evento) => definirArquivo(evento.target.files?.[0] ?? null)}
            aria-invalid={!!campos.arquivo?.length}
          />
          {campos.arquivo?.map((mensagem) => (
            <p key={mensagem} className="erro-de-campo">
              {mensagem}
            </p>
          ))}
        </div>
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <Alerta variante="ok">{enviada ? 'Nova versão enviada.' : null}</Alerta>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            Enviar nova versão
          </Botao>
        </div>
      </form>
    </Cartao>
  )
}

const VOLTAR = { para: '/documentos', texto: 'Voltar aos documentos' }

/** Dados, versões (baixar cada uma), comunicados que o indexam e as ações de `acoes`. */
export function DetalheDoDocumento() {
  const { id = '' } = useParams()
  const [documento, definirDocumento] = useState<DetalheDoDocumento | null>(null)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    let vivo = true
    comunicacao
      .detalheDoDocumento(id)
      .then((dados) => vivo && definirDocumento(dados))
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
    }
  }, [id, tentativa, definirErro])

  if (!documento) {
    return (
      <Pagina titulo="Documento" voltar={VOLTAR}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  const pode = (acao: string) => documento.acoes.includes(acao as never)
  const origem = documento.categoria
    ? documento.categoria.nome
    : `reunião de ${dataCurta(documento.data_da_reuniao)}`

  async function executar(acao: () => Promise<DetalheDoDocumento>) {
    definirErro(null)
    try {
      definirDocumento(await acao())
    } catch (e) {
      definirErro(e)
    }
  }

  return (
    <Pagina
      titulo={documento.titulo}
      voltar={VOLTAR}
      acoes={
        <a className="ds-botao ds-botao--primario" href={enderecoDoArquivo(documento.id)}>
          Baixar a versão vigente
        </a>
      }
    >
      <Destaque
        rotulo={TIPO_DE_DOCUMENTO[documento.tipo] ?? documento.tipo}
        selos={
          <SeloDeSituacao tom={documento.situacao === 'VIGENTE' ? 'ok' : 'neutro'}>
            {SITUACAO_DO_DOCUMENTO[documento.situacao]}
          </SeloDeSituacao>
        }
      >
        <dl className="ds-destaque-medidas">
          <Medida rotulo={documento.categoria ? 'Categoria' : 'Origem'} valor={origem} />
          <Medida rotulo="Enviado por" valor={documento.enviado_por.nome} />
        </dl>
        {documento.descricao && <TextoLivre texto={documento.descricao} />}
        {(pode('arquivar') || pode('desarquivar')) && (
          <div className="grupo-opcoes">
            {pode('arquivar') && (
              <Botao
                type="button"
                variante="perigo"
                onClick={() => void executar(() => comunicacao.arquivar(id))}
              >
                Arquivar
              </Botao>
            )}
            {pode('desarquivar') && (
              <Botao
                type="button"
                variante="secundario"
                onClick={() => void executar(() => comunicacao.desarquivar(id))}
              >
                Desarquivar
              </Botao>
            )}
          </div>
        )}
      </Destaque>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      <Cartao aria-label="Versões" titulo="Versões">
        <ul className="lista-limpa">
          {documento.versoes.map((versao) => (
            <li key={versao.numero} className="lista-item-linha">
              <span>
                Versão {versao.numero}&nbsp;· {SITUACAO_DA_VERSAO[versao.situacao]}&nbsp;·{' '}
                {versao.nome}&nbsp;·{' '}
                {versao.enviada_por.nome}&nbsp;· {dataEHora.format(new Date(versao.enviada_em))}
                {versao.motivo ? ` — ${versao.motivo}` : ''}
              </span>
              <a href={enderecoDoArquivo(documento.id, versao.numero)}>Baixar</a>
            </li>
          ))}
        </ul>
      </Cartao>

      {documento.comunicados.length > 0 && (
        <Cartao aria-label="Comunicados com este documento" titulo="Comunicados com este documento">
          <ul className="lista-limpa">
            {documento.comunicados.map((comunicado) => (
              <li key={comunicado.id} className="lista-item-linha">
                <Link to={`/feed/${comunicado.id}`}>{comunicado.titulo}</Link>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {pode('nova_versao') && <NovaVersao id={id} aoConcluir={definirDocumento} />}
    </Pagina>
  )
}
