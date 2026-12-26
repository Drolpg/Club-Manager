import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  financeiro,
  type Categoria,
  type ChavePix,
  type NaturezaCategoria,
  type TipoChavePix,
} from '../api/financeiro'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { DA_CHAVE_PIX, DESATIVAR_NO_CATALOGO } from '../confirmacoes'
import { TIPO_DE_CHAVE_PIX, errosPorCampo, mensagemDoErro, mensagemDosErros } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao, ComInformacao, SeloDeSituacao } from '../ui'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useConfirmacao } from '../useConfirmacao'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'

function LinhaCategoria({
  categoria,
  executar,
}: {
  categoria: Categoria
  executar: (acao: () => Promise<unknown>) => Promise<boolean>
}) {
  const [editando, definirEditando] = useState(false)
  const [nome, definirNome] = useState(categoria.nome)
  const protecao = useProtecao(false, editando)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    if (await executar(() => financeiro.renomearCategoria(categoria.id, nome))) definirEditando(false)
  }

  return (
    <li className="lista-item-linha">
      {editando ? (
        <form onSubmit={(e) => void salvar(e)} onChange={protecao.aoPreencher}>
          <Campo
            rotulo="Novo nome da categoria"
            value={nome}
            aoMudar={definirNome}
            maxLength={80}
          />
          <div className="grupo-opcoes">
            <Botao type="submit" variante="primario" tamanho="pequeno">
              Salvar nome
            </Botao>
            <Botao type="button" tamanho="pequeno" onClick={() => definirEditando(false)}>
              Desistir
            </Botao>
          </div>
        </form>
      ) : (
        <>
          <div className="grupo-opcoes">
            <span>
              {categoria.nome} ({categoria.natureza === 'ENTRADA' ? 'Entrada' : 'Saída'})
            </span>
            {!categoria.ativa && <SeloDeSituacao tom="neutro">Inativa</SeloDeSituacao>}
          </div>
          <div className="grupo-opcoes">
            <Botao
              type="button"
              tamanho="pequeno"
              onClick={() => {
                definirNome(categoria.nome)
                definirEditando(true)
              }}
            >
              Renomear
            </Botao>
            {categoria.ativa ? (
              <Botao
                type="button"
                variante="perigo"
                tamanho="pequeno"
                onClick={() =>
                  pedirConfirmacao({
                    rotulo: 'Desativar',
                    texto: DESATIVAR_NO_CATALOGO.categoriaFinanceira(categoria.nome),
                    perigo: true,
                    acao: () => executar(() => financeiro.desativarCategoria(categoria.id)),
                  })
                }
              >
                Desativar
              </Botao>
            ) : (
              <Botao
                type="button"
                tamanho="pequeno"
                onClick={() => void executar(() => financeiro.reativarCategoria(categoria.id))}
              >
                Reativar
              </Botao>
            )}
          </div>
        </>
      )}
      {dialogo}
    </li>
  )
}

function LinhaChavePix({
  chave,
  executar,
}: {
  chave: ChavePix
  executar: (acao: () => Promise<unknown>) => Promise<boolean>
}) {
  const [editando, definirEditando] = useState(false)
  const [tipo, definirTipo] = useState<TipoChavePix>(chave.tipo)
  const [valor, definirValor] = useState(chave.chave)
  const [recebedor, definirRecebedor] = useState(chave.nome_recebedor)
  const [cidade, definirCidade] = useState(chave.cidade)
  const protecao = useProtecao(false, editando)
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  // Sempre do valor atual: o que se abandonou em "Desistir" não pode ser gravado na edição seguinte.
  function editar() {
    definirTipo(chave.tipo)
    definirValor(chave.chave)
    definirRecebedor(chave.nome_recebedor)
    definirCidade(chave.cidade)
    definirEditando(true)
  }

  async function salvar() {
    const ok = await executar(() =>
      financeiro.editarChavePix(chave.id, { tipo, chave: valor, nome_recebedor: recebedor, cidade }),
    )
    if (ok) definirEditando(false)
  }

  function pedirParaSalvar(evento: FormEvent) {
    evento.preventDefault()
    pedirConfirmacao({ rotulo: 'Salvar', texto: DA_CHAVE_PIX.salvar, acao: salvar })
  }

  return (
    <li className="lista-item-linha">
      {editando ? (
        <form onSubmit={pedirParaSalvar} onChange={protecao.aoPreencher}>
          <Selecao rotulo="Tipo da chave" value={tipo} aoMudar={(v) => definirTipo(v as TipoChavePix)}>
            {Object.entries(TIPO_DE_CHAVE_PIX).map(([codigo, rotulo]) => (
              <option key={codigo} value={codigo}>
                {rotulo}
              </option>
            ))}
          </Selecao>
          <Campo rotulo="Chave" value={valor} aoMudar={definirValor} maxLength={140} />
          <Campo rotulo="Nome do recebedor" value={recebedor} aoMudar={definirRecebedor} maxLength={100} />
          <Campo rotulo="Cidade" value={cidade} aoMudar={definirCidade} maxLength={60} />
          <div className="grupo-opcoes">
            <Botao type="submit" variante="primario" tamanho="pequeno">
              Salvar chave
            </Botao>
            <Botao type="button" tamanho="pequeno" onClick={() => definirEditando(false)}>
              Desistir
            </Botao>
          </div>
        </form>
      ) : (
        <>
          <div className="grupo-opcoes">
            <span>
              {TIPO_DE_CHAVE_PIX[chave.tipo] ?? chave.tipo}: {chave.chave} — {chave.nome_recebedor} (
              {chave.cidade})
            </span>
            {chave.padrao && <SeloDeSituacao tom="marca">Padrão</SeloDeSituacao>}
            {!chave.ativa && <SeloDeSituacao tom="neutro">Inativa</SeloDeSituacao>}
          </div>
          <div className="grupo-opcoes">
            <Botao type="button" tamanho="pequeno" onClick={editar}>
              Editar
            </Botao>
            {!chave.padrao && chave.ativa && (
              <Botao
                type="button"
                tamanho="pequeno"
                onClick={() =>
                  pedirConfirmacao({
                    rotulo: 'Marcar padrão',
                    texto: DA_CHAVE_PIX.marcarPadrao,
                    acao: () => executar(() => financeiro.marcarChavePixPadrao(chave.id)),
                  })
                }
              >
                Marcar padrão
              </Botao>
            )}
            {chave.ativa ? (
              <Botao
                type="button"
                variante="perigo"
                tamanho="pequeno"
                onClick={() =>
                  pedirConfirmacao({
                    rotulo: 'Desativar',
                    texto: chave.padrao ? DA_CHAVE_PIX.desativarPadrao : DA_CHAVE_PIX.desativar,
                    perigo: true,
                    acao: () => executar(() => financeiro.desativarChavePix(chave.id)),
                  })
                }
              >
                Desativar
              </Botao>
            ) : (
              <Botao
                type="button"
                tamanho="pequeno"
                onClick={() =>
                  pedirConfirmacao({
                    rotulo: 'Reativar',
                    texto: DA_CHAVE_PIX.reativar,
                    acao: () => executar(() => financeiro.reativarChavePix(chave.id)),
                  })
                }
              >
                Reativar
              </Botao>
            )}
          </div>
        </>
      )}
      {dialogo}
    </li>
  )
}

/** Cadastro administrativo de categorias financeiras e chaves Pix com aviso de LGPD para CPF. */
export function ConfiguracaoFinanceira() {
  const [categorias, definirCategorias] = useState<Categoria[]>([])
  const [chaves, definirChaves] = useState<ChavePix[]>([])
  const [erro, definirErro] = useState<unknown>(null)
  const [erroDaCarga, definirErroDaCarga] = useState<unknown>(null)

  const [nomeCat, definirNomeCat] = useState('')
  const [naturezaCat, definirNaturezaCat] = useState<NaturezaCategoria>('ENTRADA')

  const [tipoPix, definirTipoPix] = useState<TipoChavePix>('EMAIL')
  const [valorPix, definirValorPix] = useState('')
  const [recebedorPix, definirRecebedorPix] = useState('')
  const [cidadePix, definirCidadePix] = useState('')
  const [padraoPix, definirPadraoPix] = useState(false)
  const daCategoria = useProtecao()
  const daChave = useProtecao()
  const chave = useChaveDeEnvio()
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  const pedir = useOrdemDasRespostas()
  const recarregar = useCallback(() => {
    const ehAtual = pedir()
    Promise.all([financeiro.categorias({ todas: true }), financeiro.chavesPix({ todas: true })])
      .then(([cats, pix]) => {
        if (!ehAtual()) return
        definirCategorias(cats)
        definirChaves(pix)
        definirErroDaCarga(null)
      })
      .catch((falha: unknown) => ehAtual() && definirErroDaCarga(falha))
  }, [pedir])

  useEffect(recarregar, [recarregar])

  function tentarDeNovo() {
    definirErroDaCarga(null)
    recarregar()
  }

  async function executar(acao: () => Promise<unknown>): Promise<boolean> {
    definirErro(null)
    try {
      await acao()
      recarregar()
      return true
    } catch (falha) {
      definirErro(falha)
      // A que já existe pode ter vindo de um envio que ficou sem resposta: a lista na tela ainda não a mostra.
      if (falha instanceof ApiError && falha.code === 'CHAVE_PIX_JA_CADASTRADA') recarregar()
      return false
    }
  }

  // Aceita, a mudança é a última vontade da pessoa: um cadastro sem resposta, se reenviado, é um pedido novo.
  // Com a chave antiga, a API diria que a dele é a padrão, e a cobrança usaria outra.
  async function mudarChavePix(acao: () => Promise<unknown>): Promise<boolean> {
    const ok = await executar(acao)
    if (ok) chave.esquecer()
    return ok
  }

  async function criarCategoria(evento: FormEvent) {
    evento.preventDefault()
    if (!(await executar(() => financeiro.criarCategoria(nomeCat, naturezaCat)))) return
    definirNomeCat('')
    daCategoria.terminou()
  }

  async function criarChavePix() {
    const ok = await executar(() =>
      financeiro.criarChavePix(chave, {
        tipo: tipoPix,
        chave: valorPix,
        nome_recebedor: recebedorPix,
        cidade: cidadePix,
        padrao: padraoPix,
      }),
    )
    if (ok) {
      definirValorPix('')
      definirPadraoPix(false)
      daChave.terminou()
    }
  }

  function pedirParaCadastrar(evento: FormEvent) {
    evento.preventDefault()
    pedirConfirmacao({
      rotulo: 'Cadastrar chave Pix',
      texto: padraoPix ? DA_CHAVE_PIX.cadastrarPadrao : DA_CHAVE_PIX.cadastrar,
      acao: criarChavePix,
    })
  }

  const campos = errosPorCampo(erro)
  return (
    <Pagina titulo="Configuração financeira" voltar={{ para: '/', texto: 'Voltar' }}>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erroDaCarga)}</FalhaComNovaTentativa>
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>

      <Cartao aria-label="Categorias financeiras" titulo="Categorias financeiras">
        <form
          aria-label="Nova categoria"
          onSubmit={(e) => void criarCategoria(e)}
          onChange={daCategoria.aoPreencher}
        >
          <h3>Nova categoria</h3>
          <Campo rotulo="Nome" value={nomeCat} aoMudar={definirNomeCat} erros={campos.nome} maxLength={80} />
          <Selecao
            rotulo="Natureza"
            value={naturezaCat}
            aoMudar={(v) => definirNaturezaCat(v as NaturezaCategoria)}
          >
            <option value="ENTRADA">Entrada</option>
            <option value="SAIDA">Saída</option>
          </Selecao>
          <div>
            <Botao type="submit" variante="primario">
              Criar categoria
            </Botao>
          </div>
        </form>
        <ul className="lista-limpa">
          {categorias.map((c) => (
            <LinhaCategoria key={c.id} categoria={c} executar={executar} />
          ))}
        </ul>
      </Cartao>

      <Cartao aria-label="Chaves Pix" titulo="Chaves Pix">
        <form aria-label="Nova chave Pix" onSubmit={pedirParaCadastrar} onChange={daChave.aoPreencher}>
          <h3>Nova chave Pix</h3>
          <Selecao
            rotulo="Tipo da chave"
            value={tipoPix}
            aoMudar={(v) => definirTipoPix(v as TipoChavePix)}
          >
            {Object.entries(TIPO_DE_CHAVE_PIX).map(([codigo, rotulo]) => (
              <option key={codigo} value={codigo}>
                {rotulo}
              </option>
            ))}
          </Selecao>
          {tipoPix === 'CPF' && (
            <p className="aviso">
              Atenção (LGPD): o CPF cadastrado como chave Pix é um dado pessoal do titular exibido nas
              cobranças para pagamento. Prefira CNPJ do clube, e-mail institucional ou chave aleatória.
            </p>
          )}
          <Campo
            rotulo="Chave"
            value={valorPix}
            aoMudar={definirValorPix}
            erros={campos.chave}
            maxLength={140}
          />
          <Campo
            rotulo="Nome do recebedor"
            value={recebedorPix}
            aoMudar={definirRecebedorPix}
            erros={campos.nome_recebedor}
            maxLength={100}
          />
          <Campo
            rotulo="Cidade"
            value={cidadePix}
            aoMudar={definirCidadePix}
            erros={campos.cidade}
            maxLength={60}
          />
          <ComInformacao sobre="chavePadrao">
            <label className="opcao">
              <input
                type="checkbox"
                checked={padraoPix}
                onChange={(e) => definirPadraoPix(e.target.checked)}
              />
              Definir como chave padrão
            </label>
          </ComInformacao>
          <div>
            <Botao type="submit" variante="primario">
              Cadastrar chave Pix
            </Botao>
          </div>
        </form>
        <ul className="lista-limpa">
          {chaves.map((ch) => (
            <LinhaChavePix key={ch.id} chave={ch} executar={mudarChavePix} />
          ))}
        </ul>
      </Cartao>
      {dialogo}
    </Pagina>
  )
}
