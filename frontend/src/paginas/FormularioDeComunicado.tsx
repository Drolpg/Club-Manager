import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { comunicacao, type Documento } from '../api/comunicacao'
import { CampoDeBusca } from '../CampoDeBusca'
import {
  Alerta,
  AreaDeTexto,
  Campo,
  CargaDoItem,
  FalhaComNovaTentativa,
  Pagina,
  Selecao,
} from '../componentes'
import { TIPO_DE_COMUNICADO, errosPorCampo, mensagemDoErro } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao } from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useCarregarMais } from '../useCarregarMais'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useTravaDeEnvio } from '../useTravaDeEnvio'
import { useSairDoFormulario } from '../useVoltar'
import { useErroDaLista } from '../useErroDaLista'

interface Opcao {
  id: string
  titulo: string
  arquivado: boolean
}

/** Publicação (`/feed/novo`) e edição (`/feed/:id/editar`). Os documentos são os vigentes da aba, mais os que
 * o comunicado já indexa (um arquivado continua ligado, e some se for desmarcado). */
export function FormularioDeComunicado() {
  const { id } = useParams()
  const editando = id !== undefined
  const sair = useSairDoFormulario()
  const [tipo, definirTipo] = useState('COMUNICADO')
  const [titulo, definirTitulo] = useState('')
  const [texto, definirTexto] = useState('')
  const [escolhidos, definirEscolhidos] = useState<string[]>([])
  // Os que o comunicado já tinha e os escolhidos agora: ficam à vista mesmo fora da busca.
  const [guardados, definirGuardados] = useState<Opcao[]>([])
  const [busca, definirBusca] = useState('')
  const [vigentes, definirVigentes] = useState<Documento[]>([])
  const [temMaisDocumentos, definirTemMaisDocumentos] = useState(false)
  const [documentosLidos, definirDocumentosLidos] = useState(false)
  const [falhaDosDocumentos, definirFalhaDosDocumentos] = useState<unknown>(null)
  const [tentativaDosDocumentos, tentarOsDocumentos] = useState(0)
  const [carregado, definirCarregado] = useState(!editando)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const { enviando, travar } = useTravaDeEnvio()
  const protecao = useProtecao(enviando)
  const chave = useChaveDeEnvio()
  const campos = errosPorCampo(erro)

  useEffect(() => {
    let vivo = true
    comunicacao
      .documentos({ titulo: busca })
      .then((pagina) => {
        if (!vivo) return
        definirVigentes(pagina.itens)
        definirTemMaisDocumentos(pagina.tem_mais)
        definirDocumentosLidos(true)
      })
      .catch((e: unknown) => vivo && definirFalhaDosDocumentos(e))
    return () => {
      vivo = false
      definirTemMaisDocumentos(false)
      definirDocumentosLidos(false)
      definirFalhaDosDocumentos(null)
    }
  }, [busca, tentativaDosDocumentos])

  useEffect(() => {
    if (!id) return
    comunicacao
      .detalhe(id)
      .then((comunicado) => {
        definirTipo(comunicado.tipo)
        definirTitulo(comunicado.titulo)
        definirTexto(comunicado.texto)
        definirGuardados(
          comunicado.documentos.map((documento) => ({
            id: documento.id,
            titulo: documento.titulo,
            arquivado: documento.situacao === 'ARQUIVADO',
          })),
        )
        definirEscolhidos(comunicado.documentos.map((documento) => documento.id))
        definirCarregado(true)
      })
      .catch((e: unknown) => definirErro(e))
  }, [id, tentativa, definirErro])

  const { carregando, falha, carregarMais } = useCarregarMais(busca)

  function maisDocumentos() {
    const ultimo = vigentes.at(-1)
    if (!ultimo) return
    carregarMais(
      () => comunicacao.documentos({ titulo: busca, antes: ultimo.id }),
      (pagina) => {
        definirVigentes((atuais) => [...atuais, ...pagina.itens])
        definirTemMaisDocumentos(pagina.tem_mais)
      },
    )
  }

  const opcoes: Opcao[] = [
    ...guardados.filter((guardado) => !vigentes.some((documento) => documento.id === guardado.id)),
    ...vigentes.map((documento) => ({ id: documento.id, titulo: documento.titulo, arquivado: false })),
  ]

  function alternar(opcao: Opcao, marcado: boolean) {
    definirEscolhidos(marcado ? [...escolhidos, opcao.id] : escolhidos.filter((outro) => outro !== opcao.id))
    if (!guardados.some((guardado) => guardado.id === opcao.id)) definirGuardados([...guardados, opcao])
  }

  async function salvar() {
    definirErro(null)
    try {
      const dados = { titulo, texto, documentos_ids: escolhidos }
      const salvo = editando
        ? await comunicacao.editar(chave, id, dados)
        : await comunicacao.publicar(chave, { tipo, ...dados })
      protecao.terminou()
      sair(`/feed/${salvo.id}`, editando)
    } catch (e) {
      definirErro(e)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void travar(salvar)
  }

  const nome = editando ? 'Editar comunicado' : 'Publicar comunicado'
  if (!carregado) {
    return (
      <Pagina titulo={nome}>
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      </Pagina>
    )
  }

  return (
    <Pagina titulo={nome}>
      <form
        aria-label={nome}
        className="formulario-em-partes"
        onSubmit={enviar}
        onChange={protecao.aoPreencher}
      >
        <Cartao tag="div" titulo="O comunicado">
          {!editando && (
            <Selecao rotulo="Tipo" value={tipo} aoMudar={definirTipo}>
              {Object.entries(TIPO_DE_COMUNICADO).map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </Selecao>
          )}
          {campos.tipo?.map((mensagem) => (
            <p key={mensagem} className="erro-de-campo">
              {mensagem}
            </p>
          ))}
          <Campo rotulo="Título" value={titulo} erros={campos.titulo} aoMudar={definirTitulo} />
          <AreaDeTexto rotulo="Texto" value={texto} erros={campos.texto} aoMudar={definirTexto} />
        </Cartao>
        <Cartao tag="div">
          <fieldset>
            <legend>Documentos já enviados</legend>
            <CampoDeBusca
              rotulo="Buscar documento pelo título"
              valor={busca}
              maxLength={120}
              aoBuscar={definirBusca}
            />
            {documentosLidos && busca && vigentes.length === 0 && (
              <p className="ajuda">Nenhum documento vigente com esse título.</p>
            )}
            {documentosLidos && !busca && opcoes.length === 0 && (
              <p className="ajuda">Nenhum documento vigente na aba.</p>
            )}
            {opcoes.map((opcao) => (
              <label key={opcao.id} className="opcao">
                <input
                  type="checkbox"
                  checked={escolhidos.includes(opcao.id)}
                  onChange={(evento) => alternar(opcao, evento.target.checked)}
                />
                {opcao.arquivado ? `${opcao.titulo} (arquivado)` : opcao.titulo}
              </label>
            ))}
            <MaisDaLista
              temMais={temMaisDocumentos}
              carregando={carregando}
              falha={falha}
              aoCarregar={maisDocumentos}
              rotulo="Mais documentos"
              pequeno
            />
            {falhaDosDocumentos ? (
              <FalhaComNovaTentativa aoTentar={() => tentarOsDocumentos((atual) => atual + 1)}>
                {mensagemDoErro(falhaDosDocumentos)}
              </FalhaComNovaTentativa>
            ) : null}
            {campos.documentos_ids?.map((mensagem) => (
              <p key={mensagem} className="erro-de-campo">
                {mensagem}
              </p>
            ))}
          </fieldset>
        </Cartao>
        <Alerta>{erro && !Object.keys(campos).length ? mensagemDoErro(erro) : null}</Alerta>
        <div>
          <Botao type="submit" variante="primario" disabled={enviando}>
            {editando ? 'Salvar edição' : 'Publicar'}
          </Botao>
        </div>
      </form>
    </Pagina>
  )
}
