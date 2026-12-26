import { useState, type FormEvent } from 'react'
import { aprovacoes, type Motivo } from '../api/aprovacoes'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { DESATIVAR_NO_CATALOGO } from '../confirmacoes'
import { errosPorCampo, mensagemDoErro, mensagemDosErros } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, EstadoVazio, SeloDeSituacao } from '../ui'
import { useConfirmacao } from '../useConfirmacao'
import { useLista } from '../useLista'
import { useOpcoes } from '../useOpcoes'

type Executar = (acao: () => Promise<unknown>) => Promise<boolean>

function LinhaDoMotivo({ motivo, executar }: { motivo: Motivo; executar: Executar }) {
  const [editando, definirEditando] = useState(false)
  const [texto, definirTexto] = useState(motivo.texto)
  const protecao = useProtecao(false, editando)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    if (await executar(() => aprovacoes.editarMotivo(motivo.id, texto))) definirEditando(false)
  }

  if (editando) {
    return (
      <li className="lista-item-linha">
        <form
          aria-label={`Editar ${motivo.texto}`}
          onSubmit={(evento) => void salvar(evento)}
          onChange={protecao.aoPreencher}
        >
          <Campo rotulo="Texto do motivo" value={texto} aoMudar={definirTexto} maxLength={200} />
          <div className="grupo-opcoes">
            <Botao type="submit" variante="primario" tamanho="pequeno">
              Salvar
            </Botao>
            <Botao type="button" tamanho="pequeno" onClick={() => definirEditando(false)}>
              Desistir
            </Botao>
          </div>
        </form>
      </li>
    )
  }
  return (
    <li className="lista-item-linha">
      <div className="grupo-opcoes">
        <span>{motivo.texto}</span>
        {!motivo.ativo && <SeloDeSituacao tom="neutro">Inativo</SeloDeSituacao>}
      </div>
      <div className="grupo-opcoes">
        <Botao
          type="button"
          tamanho="pequeno"
          onClick={() => {
            definirTexto(motivo.texto)
            definirEditando(true)
          }}
        >
          Editar
        </Botao>
        {motivo.ativo ? (
          <Botao
            type="button"
            variante="perigo"
            tamanho="pequeno"
            onClick={() =>
              pedirConfirmacao({
                rotulo: 'Desativar',
                texto: DESATIVAR_NO_CATALOGO.motivo,
                perigo: true,
                acao: () => executar(() => aprovacoes.desativarMotivo(motivo.id)),
              })
            }
          >
            Desativar
          </Botao>
        ) : (
          <Botao
            type="button"
            tamanho="pequeno"
            onClick={() => void executar(() => aprovacoes.reativarMotivo(motivo.id))}
          >
            Reativar
          </Botao>
        )}
      </div>
      {dialogo}
    </li>
  )
}

/**
 * Os motivos de decisão, por tipo de decisão. Só o admin chega aqui; a API confere de novo.
 * Um motivo desativado some das opções, mas continua nas decisões antigas, que guardam o texto delas.
 */
export function MotivosDeDecisao() {
  const osTipos = useOpcoes(aprovacoes.tiposDeDecisao)
  const tipos = osTipos.dados ?? []
  const [tipoNovo, definirTipoNovo] = useState('')
  const [textoNovo, definirTextoNovo] = useState('')
  const protecao = useProtecao()
  const {
    itens: motivos,
    pronta,
    erro,
    definirErro,
    recarregar,
    erroDaCarga,
    tentarDeNovo: tentarOsMotivos,
  } = useLista<Motivo>(aprovacoes.todosOsMotivos)

  // Os motivos aparecem por tipo: sem os tipos, também não há lista.
  function tentarDeNovo() {
    if (osTipos.falha) osTipos.tentarDeNovo()
    if (erroDaCarga) tentarOsMotivos()
  }

  async function executar(acao: () => Promise<unknown>): Promise<boolean> {
    definirErro(null)
    try {
      await acao()
      recarregar()
      return true
    } catch (falha) {
      definirErro(falha)
      return false
    }
  }

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    if (!(await executar(() => aprovacoes.criarMotivo(tipoNovo, textoNovo)))) return
    definirTextoNovo('')
    protecao.terminou()
  }

  const campos = errosPorCampo(erro)
  return (
    <Pagina titulo="Motivos de decisão">
      <Cartao titulo="Cadastrar motivo">
        <form
          aria-label="Cadastrar motivo"
          onSubmit={(evento) => void criar(evento)}
          onChange={protecao.aoPreencher}
        >
          <Selecao rotulo="Tipo de decisão" value={tipoNovo} aoMudar={definirTipoNovo}>
            <option value="">Escolha o tipo</option>
            {tipos.map((tipo) => (
              <option key={tipo.codigo} value={tipo.codigo}>
                {tipo.nome}
              </option>
            ))}
          </Selecao>
          <Campo
            rotulo="Novo motivo"
            value={textoNovo}
            aoMudar={definirTextoNovo}
            maxLength={200}
            erros={campos.texto ?? campos.tipo_de_decisao}
          />
          <div>
            <Botao type="submit" variante="primario">
              Criar
            </Botao>
          </div>
        </form>
      </Cartao>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>
        {mensagemDosErros(osTipos.falha, erroDaCarga)}
      </FalhaComNovaTentativa>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {tipos.map((tipo) => {
        const doTipo = motivos.filter((m) => m.tipo_de_decisao === tipo.codigo)
        return (
          <Cartao key={tipo.codigo} aria-label={tipo.nome} titulo={tipo.nome}>
            {pronta && doTipo.length === 0 && <EstadoVazio>Nenhum motivo cadastrado.</EstadoVazio>}
            {doTipo.length > 0 && (
              <ul className="lista-limpa">
                {doTipo.map((motivo) => (
                  <LinhaDoMotivo key={`${motivo.id}-${motivo.texto}`} motivo={motivo} executar={executar} />
                ))}
              </ul>
            )}
          </Cartao>
        )
      })}
    </Pagina>
  )
}
