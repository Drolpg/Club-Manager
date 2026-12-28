import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import {
  MARCA_PADRAO_NEUTRA,
  marcaApi,
  type AvisoDeContraste,
  type MarcaConfiguracao,
  type RegistroHistoricoMarca,
  type SlotDeIcone,
  type TemaDaMarca,
  type TipoDeAtivo,
} from '../api/marca'
import { Alerta, Campo, FalhaComNovaTentativa, Pagina, Selecao } from '../componentes'
import { RESTAURAR_MARCA } from '../confirmacoes'
import { letraSobre } from '../contraste'
import { dataEHora } from '../formatos'
import { useMarca } from '../marca'
import { errosPorCampo, mensagemDoErro } from '../mensagens'
import {
  Botao,
  CabecalhoDaTabela,
  Cartao,
  CartaoMetrica,
  CelulaDaTabela,
  ColunaDaTabela,
  CorpoDaTabela,
  EstadoVazio,
  IconeEscudoPadrao,
  IconeModulo,
  LinhaDaTabela,
  LinkBotao,
  SeloDeSituacao,
  Tabela,
  TabelaDados,
} from '../ui'
import { MaisDaLista } from '../MaisDaLista'
import { useProtecao } from '../saidaProtegida'
import { useCarregarMais } from '../useCarregarMais'
import { useChaveDeEnvio } from '../useChaveDeEnvio'
import { useConfirmacao } from '../useConfirmacao'
import { useOrdemDasRespostas } from '../useOrdemDasRespostas'

interface DefinicaoDeSlot {
  chave: 'escudo' | 'simbolo_secundario' | SlotDeIcone
  tipo: TipoDeAtivo
  rotulo: string
  limite: string
  slotIcone?: SlotDeIcone
}

const SLOTS_DE_MARCA: readonly DefinicaoDeSlot[] = [
  { chave: 'escudo', tipo: 'ESCUDO', rotulo: 'Escudo', limite: 'PNG ou WebP até 2 MB (2048×2048 px)' },
  {
    chave: 'simbolo_secundario',
    tipo: 'SIMBOLO_SECUNDARIO',
    rotulo: 'Símbolo secundário',
    limite: 'PNG ou WebP até 2 MB (2048×2048 px)',
  },
  {
    chave: 'inicio',
    tipo: 'ICONE_INICIO',
    rotulo: 'Ícone Início',
    limite: 'PNG ou WebP até 512 KB (512×512 px)',
    slotIcone: 'inicio',
  },
  {
    chave: 'aprovacoes',
    tipo: 'ICONE_APROVACOES',
    rotulo: 'Ícone Aprovações',
    limite: 'PNG ou WebP até 512 KB (512×512 px)',
    slotIcone: 'aprovacoes',
  },
  {
    chave: 'financeiro',
    tipo: 'ICONE_FINANCEIRO',
    rotulo: 'Ícone Financeiro',
    limite: 'PNG ou WebP até 512 KB (512×512 px)',
    slotIcone: 'financeiro',
  },
  {
    chave: 'eventos',
    tipo: 'ICONE_EVENTOS',
    rotulo: 'Ícone Eventos',
    limite: 'PNG ou WebP até 512 KB (512×512 px)',
    slotIcone: 'eventos',
  },
  {
    chave: 'comunicacao',
    tipo: 'ICONE_COMUNICACAO',
    rotulo: 'Ícone Comunicação',
    limite: 'PNG ou WebP até 512 KB (512×512 px)',
    slotIcone: 'comunicacao',
  },
  {
    chave: 'relatorios',
    tipo: 'ICONE_RELATORIOS',
    rotulo: 'Ícone Relatórios',
    limite: 'PNG ou WebP até 512 KB (512×512 px)',
    slotIcone: 'relatorios',
  },
]

const ROTULOS_TEMA: ReadonlyArray<{ codigo: TemaDaMarca; rotulo: string }> = [
  { codigo: 'claro', rotulo: 'Claro' },
  { codigo: 'escuro', rotulo: 'Escuro' },
  { codigo: 'neutro', rotulo: 'Neutro' },
]

const ROTULO_ACAO_MARCA: Record<string, string> = {
  MARCA_ATUALIZADA: 'Marca atualizada',
  ATIVO_DE_MARCA_ENVIADO: 'Ativo enviado',
  MARCA_RESTAURADA: 'Marca restaurada',
  ESTILO_CRIADO: 'Estilo criado',
  ESTILO_ALTERADO: 'Estilo alterado',
  ESTILO_DESATIVADO: 'Estilo desativado',
  ESTILO_REATIVADO: 'Estilo reativado',
}

const CAMPOS_DO_ESTILO = [
  ['nome', 'Nome'],
  ['base', 'Fundo'],
  ['cor', 'Cor'],
] as const

/** O que mudou num estilo, a partir dos valores de antes e de depois que a auditoria guarda. */
function mudancasDoEstilo(dados: Record<string, unknown>): string {
  return CAMPOS_DO_ESTILO.filter(
    ([campo]) => `${campo}_anterior` in dados && dados[`${campo}_anterior`] !== dados[campo],
  )
    .map(([campo, rotulo]) => `${rotulo}: de ${dados[`${campo}_anterior`]} para ${dados[campo]}.`)
    .join(' ')
}

/** A ação e, num estilo, de qual foi e o que mudou. */
function AcaoDoHistorico({ registro }: { registro: RegistroHistoricoMarca }) {
  const acao = ROTULO_ACAO_MARCA[registro.acao] ?? registro.acao
  if (registro.item_tipo !== 'marca.estilo') return acao
  const mudancas = mudancasDoEstilo(registro.dados)
  return (
    <>
      {acao}: {String(registro.dados.nome)}
      {mudancas && <span className="ds-linha-detalhe ds-linha-parte">{mudancas}</span>}
    </>
  )
}

function corValidaParaSeletor(valor: string, padrao: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(valor.trim()) ? valor.trim() : padrao
}

function mensagemDeErroDetalhada(falha: unknown): string {
  const campos = errosPorCampo(falha)
  const primeiraLista = Object.values(campos)[0]
  if (primeiraLista?.length) return primeiraLista[0]
  return mensagemDoErro(falha)
}

function urlAtualDoSlot(marca: MarcaConfiguracao, chave: DefinicaoDeSlot['chave']): string | null {
  if (chave === 'escudo') return marca.escudo_url
  if (chave === 'simbolo_secundario') return marca.simbolo_secundario_url
  return marca.icones[chave]
}

/** A imagem escolhida, como endereço que a própria página mostra. */
function lerImagem(arquivo: File): Promise<string> {
  return new Promise((resolver, recusar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(leitor.result as string)
    leitor.onerror = () => recusar(leitor.error)
    leitor.readAsDataURL(arquivo)
  })
}

interface CampoDeCorProps {
  rotulo: string
  valor: string
  padrao: string
  erros?: string[]
  aoMudar: (valor: string) => void
}

function CampoDeCor({ rotulo, valor, padrao, erros, aoMudar }: CampoDeCorProps) {
  return (
    <div className="campo">
      <label>{rotulo}</label>
      <div className="marca-cor-par">
        <input
          type="color"
          aria-label={`Seletor de ${rotulo}`}
          value={corValidaParaSeletor(valor, padrao)}
          onChange={(evento) => aoMudar(evento.target.value.toUpperCase())}
        />
        <input
          type="text"
          aria-label={`Código hexadecimal da ${rotulo}`}
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          maxLength={7}
          placeholder="#1D4ED8"
        />
      </div>
      {erros?.map((e) => (
        <p key={e} className="erro-de-campo">
          {e}
        </p>
      ))}
    </div>
  )
}

function PreviaDosTemas({
  marcaBase,
  nome,
  corPrimaria,
  corSecundaria,
  corAcento,
  escudoUrl,
  avisos,
}: {
  marcaBase: MarcaConfiguracao
  nome: string
  corPrimaria: string
  corSecundaria: string
  corAcento: string
  escudoUrl: string | null
  avisos: AvisoDeContraste[]
}) {
  const [temaPrevia, definirTemaPrevia] = useState<TemaDaMarca>(marcaBase.tema_padrao)
  const tokens = { ...MARCA_PADRAO_NEUTRA.temas[temaPrevia], ...marcaBase.temas[temaPrevia] }
  // O exemplo mostra a cor digitada, e não a que a API ajusta ao salvar: a letra é calculada sobre ela.
  const sobre = (cor: string, papel: 'primaria' | 'secundaria' | 'acento') => {
    const fundo = corValidaParaSeletor(cor, tokens[`--marca-${papel}`])
    return { background: fundo, color: letraSobre(fundo) }
  }
  const daPrimaria = sobre(corPrimaria, 'primaria')
  const estiloPrevia: CSSProperties = {
    ...(tokens as CSSProperties),
    background: tokens['--tela-fundo'],
    color: tokens['--texto'],
    borderColor: tokens['--cartao-borda'],
  }

  return (
    <Cartao
      titulo="Pré-visualização nos três temas"
      subtitulo="Confira a aparência dos componentes e os ajustes de cor feitos para o texto ficar legível."
    >
      <div
        className="seletor-tema"
        role="group"
        aria-label="Pré-visualização de tema"
        style={{ maxWidth: '18rem' }}
      >
        {ROTULOS_TEMA.map((item) => (
          <button
            key={item.codigo}
            type="button"
            aria-pressed={temaPrevia === item.codigo}
            className={temaPrevia === item.codigo ? 'ativo' : undefined}
            onClick={() => definirTemaPrevia(item.codigo)}
          >
            {item.rotulo}
          </button>
        ))}
      </div>

      <div className="marca-previa-caixa" style={estiloPrevia} data-tema-previa={temaPrevia}>
        <div className="marca-identidade">
          {escudoUrl ? (
            <img src={escudoUrl} alt="" className="marca-escudo" />
          ) : (
            <IconeEscudoPadrao className="marca-escudo-svg" />
          )}
          <span className="marca-nome">{nome || 'Club Manager'}</span>
        </div>
        <div className="marca-acoes-barra">
          <Botao
            variante="primario"
            style={{ ...daPrimaria, borderColor: daPrimaria.background }}
          >
            Ação principal
          </Botao>
          <SeloDeSituacao tom="marca" style={sobre(corSecundaria, 'secundaria')}>
            Secundária
          </SeloDeSituacao>
          <SeloDeSituacao style={sobre(corAcento, 'acento')}>Acento</SeloDeSituacao>
        </div>
        <CartaoMetrica rotulo="Saldo de exemplo" valor="R$ 1.250,00" destaque="ok" />
      </div>

      {avisos.length > 0 && (
        <div className="aviso" aria-label="Avisos de contraste">
          <p>
            <strong>Cores ajustadas para o texto ficar legível:</strong>
          </p>
          <ul className="lista">
            {avisos.map((aviso) => (
              <li key={`${aviso.tema}-${aviso.papel}`}>
                Tema {aviso.tema} ({aviso.papel}): {aviso.cor_original} ajustado para{' '}
                {aviso.cor_ajustada} (contraste {aviso.contraste}:1).
              </li>
            ))}
          </ul>
        </div>
      )}
    </Cartao>
  )
}

interface RascunhoDaMarca {
  nome?: string
  corPrimaria?: string
  corSecundaria?: string
  corAcento?: string
  temaPadrao?: TemaDaMarca
}

/** Sem a identidade do clube, o formulário traria a neutra, e salvar a gravaria por cima da atual. */
export function Marca() {
  const { lida, falhaDaLeitura, lerDeNovo } = useMarca()
  if (lida) return <EdicaoDaMarca />
  return (
    <Pagina titulo="Personalização da marca">
      {falhaDaLeitura ? (
        <FalhaComNovaTentativa aoTentar={lerDeNovo}>{mensagemDoErro(falhaDaLeitura)}</FalhaComNovaTentativa>
      ) : (
        <p>Carregando…</p>
      )}
    </Pagina>
  )
}

function EdicaoDaMarca() {
  const { marca, recarregarMarca } = useMarca()
  const [rascunho, definirRascunho] = useState<RascunhoDaMarca>({})
  const [ativosPendentes, definirAtivosPendentes] = useState<Record<string, string | null>>({})
  const [previasLocais, definirPreviasLocais] = useState<Record<string, string | null>>({})
  const [justificativa, definirJustificativa] = useState('')
  const protecao = useProtecao()
  const [historico, definirHistorico] = useState<RegistroHistoricoMarca[] | null>(null)
  const [temMaisHistorico, definirTemMaisHistorico] = useState(false)
  const [cargaDoHistorico, definirCargaDoHistorico] = useState(0)
  const [falhaDoHistorico, definirFalhaDoHistorico] = useState<unknown>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const [mensagem, definirMensagem] = useState<string | null>(null)
  const [ocupado, definirOcupado] = useState(false)
  const chave = useChaveDeEnvio()
  const { pedirConfirmacao, dialogo } = useConfirmacao()

  const nome = rascunho.nome ?? marca.nome_do_clube
  const corPrimaria = rascunho.corPrimaria ?? marca.cor_primaria
  const corSecundaria = rascunho.corSecundaria ?? marca.cor_secundaria
  const corAcento = rascunho.corAcento ?? marca.cor_acento
  const temaPadrao = rascunho.temaPadrao ?? marca.tema_padrao

  const atualizarRascunho = (parcial: RascunhoDaMarca) =>
    definirRascunho((atual) => ({ ...atual, ...parcial }))

  const pedirHistorico = useOrdemDasRespostas()
  const carregarHistorico = useCallback((): Promise<void> => {
    const ehAtual = pedirHistorico()
    return marcaApi
      .historico()
      .then((pagina) => {
        if (!ehAtual()) return
        definirHistorico(pagina.itens)
        definirTemMaisHistorico(pagina.tem_mais)
        definirCargaDoHistorico((atual) => atual + 1)
        definirFalhaDoHistorico(null)
      })
      .catch((falha: unknown) => {
        if (ehAtual()) definirFalhaDoHistorico(falha)
      })
  }, [pedirHistorico])

  useEffect(() => {
    void carregarHistorico()
  }, [carregarHistorico])

  // Cada escrita recomeça a lista: a página pedida antes disso continuaria a anterior.
  const maisHistorico = useCarregarMais(String(cargaDoHistorico))
  function carregarMaisHistorico() {
    const ultimo = historico?.at(-1)
    if (!ultimo) return
    maisHistorico.carregarMais(
      () => marcaApi.historico(ultimo.id),
      (pagina) => {
        definirHistorico((atuais) => [...(atuais ?? []), ...pagina.itens])
        definirTemMaisHistorico(pagina.tem_mais)
      },
    )
  }

  async function enviarArquivo(slot: DefinicaoDeSlot, arquivo: File | undefined) {
    if (!arquivo) return
    definirErro(null)
    definirMensagem(null)
    definirOcupado(true)
    try {
      const enviado = await marcaApi.enviarAtivo(chave, slot.tipo, arquivo)
      // A API só entrega a imagem em uso. Pedida antes de salvar, ela responderia 404, e o navegador não
      // tentaria de novo depois, porque o endereço continua o mesmo.
      const previa = await lerImagem(arquivo)
      definirAtivosPendentes((atual) => ({ ...atual, [slot.chave]: enviado.id }))
      definirPreviasLocais((atual) => ({ ...atual, [slot.chave]: previa }))
      definirMensagem(`${slot.rotulo} enviado. Clique em "Salvar identidade" para vincular.`)
      await carregarHistorico()
    } catch (falha) {
      // O campo já esvaziou: tentar de novo é escolher outra vez, e esse seria outro envio.
      const semResposta = falha instanceof ApiError && falha.code === 'ENVIO_SEM_RESPOSTA'
      definirErro(semResposta ? new ApiError(0, 'IMAGEM_SEM_RESPOSTA', falha.message) : falha)
    } finally {
      definirOcupado(false)
    }
  }

  function desvincularSlot(slot: DefinicaoDeSlot) {
    protecao.mexeu()
    definirAtivosPendentes((atual) => ({ ...atual, [slot.chave]: null }))
    definirPreviasLocais((atual) => ({ ...atual, [slot.chave]: null }))
    definirMensagem(`${slot.rotulo} marcado para remoção ao salvar.`)
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    definirErro(null)
    definirMensagem(null)
    definirOcupado(true)

    const iconesAlterados: Partial<Record<SlotDeIcone, string | null>> = {}
    for (const slot of SLOTS_DE_MARCA) {
      if (slot.slotIcone && slot.chave in ativosPendentes) {
        iconesAlterados[slot.slotIcone] = ativosPendentes[slot.chave]
      }
    }

    try {
      const atualizada = await marcaApi.atualizar({
        nome_do_clube: nome,
        cor_primaria: corPrimaria,
        cor_secundaria: corSecundaria,
        cor_acento: corAcento,
        tema_padrao: temaPadrao,
        ...('escudo' in ativosPendentes ? { escudo_id: ativosPendentes.escudo } : {}),
        ...('simbolo_secundario' in ativosPendentes
          ? { simbolo_secundario_id: ativosPendentes.simbolo_secundario }
          : {}),
        ...(Object.keys(iconesAlterados).length > 0 ? { icones: iconesAlterados } : {}),
      })
      await recarregarMarca(atualizada)
      definirRascunho({})
      definirAtivosPendentes({})
      definirPreviasLocais({})
      definirMensagem('Identidade salva com sucesso.')
      protecao.terminou()
      await carregarHistorico()
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirOcupado(false)
    }
  }

  async function restaurarPadrao() {
    definirErro(null)
    definirMensagem(null)
    definirOcupado(true)
    try {
      const restaurada = await marcaApi.restaurar(justificativa)
      await recarregarMarca(restaurada)
      definirRascunho({})
      definirAtivosPendentes({})
      definirPreviasLocais({})
      definirJustificativa('')
      definirMensagem('Identidade restaurada para o padrão neutro.')
      protecao.terminou()
      await carregarHistorico()
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirOcupado(false)
    }
  }

  const campos = errosPorCampo(erro)
  const escudoPrevia =
    'escudo' in previasLocais ? previasLocais.escudo : marca.escudo_url

  return (
    <Pagina titulo="Personalização da marca">
      <Alerta>{erro ? mensagemDeErroDetalhada(erro) : null}</Alerta>
      <Alerta variante="ok">{mensagem || null}</Alerta>

      <Cartao
        titulo="Identidade e cores"
        subtitulo="Configure o nome do clube, a paleta base e o tema padrão."
      >
        <form onSubmit={(evento) => void salvar(evento)} onChange={protecao.aoPreencher}>
          <Campo
            rotulo="Nome do clube"
            value={nome}
            aoMudar={(valor) => atualizarRascunho({ nome: valor })}
            erros={campos.nome_do_clube}
            maxLength={80}
            required
          />
          <div className="marca-grade-cores">
            <CampoDeCor
              rotulo="Cor primária"
              valor={corPrimaria}
              padrao="#1D4ED8"
              erros={campos.cor_primaria}
              aoMudar={(valor) => atualizarRascunho({ corPrimaria: valor })}
            />
            <CampoDeCor
              rotulo="Cor secundária"
              valor={corSecundaria}
              padrao="#334155"
              erros={campos.cor_secundaria}
              aoMudar={(valor) => atualizarRascunho({ corSecundaria: valor })}
            />
            <CampoDeCor
              rotulo="Cor acento"
              valor={corAcento}
              padrao="#0369A1"
              erros={campos.cor_acento}
              aoMudar={(valor) => atualizarRascunho({ corAcento: valor })}
            />
          </div>
          <Selecao
            rotulo="Tema padrão"
            value={temaPadrao}
            aoMudar={(valor) => atualizarRascunho({ temaPadrao: valor as TemaDaMarca })}
          >
            {ROTULOS_TEMA.map((item) => (
              <option key={item.codigo} value={item.codigo}>
                {item.rotulo}
              </option>
            ))}
          </Selecao>
          <div className="marca-acoes-barra">
            <Botao type="submit" variante="primario" disabled={ocupado}>
              Salvar identidade
            </Botao>
          </div>
        </form>
      </Cartao>

      <Cartao
        titulo="Estilos do clube"
        subtitulo="Até dois estilos com a cor que o clube quiser, ao lado de Claro, Escuro e Neutro."
      >
        <div>
          <LinkBotao to="/admin/marca/estilos">Abrir os estilos do clube</LinkBotao>
        </div>
      </Cartao>

      <Cartao
        titulo="Escudo, símbolo e ícones dos módulos"
        subtitulo={
          'Aceita apenas PNG ou WebP validados no servidor; ' +
          'arquivos substituídos continuam preservados na auditoria.'
        }
      >
        <div className="marca-slots" onChange={protecao.aoPreencher}>
          {SLOTS_DE_MARCA.map((slot) => {
            const urlAtual =
              slot.chave in previasLocais ? previasLocais[slot.chave] : urlAtualDoSlot(marca, slot.chave)
            return (
              <div key={slot.chave} className="marca-slot">
                <strong>{slot.rotulo}</strong>
                <span className="ajuda">{slot.limite}</span>
                {urlAtual ? (
                  <img src={urlAtual} alt="" className="marca-slot-previa" />
                ) : slot.slotIcone ? (
                  <IconeModulo slot={slot.slotIcone} soPadrao />
                ) : (
                  <IconeEscudoPadrao className="marca-escudo-svg" />
                )}
                <input
                  type="file"
                  accept="image/png,image/webp"
                  aria-label={`Enviar ${slot.rotulo}`}
                  disabled={ocupado}
                  onChange={(evento) => {
                    const arquivo = evento.target.files?.[0]
                    void enviarArquivo(slot, arquivo)
                    evento.target.value = ''
                  }}
                />
                {urlAtual && (
                  <Botao tamanho="pequeno" onClick={() => desvincularSlot(slot)}>
                    Remover {slot.rotulo}
                  </Botao>
                )}
              </div>
            )
          })}
        </div>
      </Cartao>

      <PreviaDosTemas
        marcaBase={marca}
        nome={nome}
        corPrimaria={corPrimaria}
        corSecundaria={corSecundaria}
        corAcento={corAcento}
        escudoUrl={escudoPrevia}
        avisos={marca.avisos_contraste}
      />

      <Cartao
        titulo="Restaurar padrão neutro"
        subtitulo="Volta nome, cores e tema padrão ao neutro e desvincula os ativos sem apagar registros."
      >
        <div onChange={protecao.aoPreencher}>
          <Campo
            rotulo="Justificativa da restauração (opcional)"
            value={justificativa}
            aoMudar={definirJustificativa}
            maxLength={500}
          />
        </div>
        <div className="marca-acoes-barra">
          <Botao
            variante="perigo"
            disabled={ocupado}
            onClick={() =>
              pedirConfirmacao({
                rotulo: 'Restaurar padrão',
                texto: RESTAURAR_MARCA,
                perigo: true,
                acao: restaurarPadrao,
              })
            }
          >
            Restaurar padrão
          </Botao>
        </div>
      </Cartao>

      <Cartao titulo="Histórico da marca">
        {falhaDoHistorico ? (
          <FalhaComNovaTentativa aoTentar={() => void carregarHistorico()}>
            {mensagemDoErro(falhaDoHistorico)}
          </FalhaComNovaTentativa>
        ) : null}
        {historico?.length === 0 && <EstadoVazio>Nenhuma alteração registrada ainda.</EstadoVazio>}
        {!!historico?.length && (
          <Tabela>
            <TabelaDados aria-label="Histórico da marca">
              <CabecalhoDaTabela>
                <LinhaDaTabela>
                  <ColunaDaTabela>Ação</ColunaDaTabela>
                  <ColunaDaTabela>Quem</ColunaDaTabela>
                  <ColunaDaTabela>Justificativa</ColunaDaTabela>
                  <ColunaDaTabela className="col-data">Quando</ColunaDaTabela>
                </LinhaDaTabela>
              </CabecalhoDaTabela>
              <CorpoDaTabela>
                {historico.map((registro) => (
                  <LinhaDaTabela key={registro.id}>
                    <CelulaDaTabela rotulo="Ação" principal>
                      <AcaoDoHistorico registro={registro} />
                    </CelulaDaTabela>
                    <CelulaDaTabela rotulo="Quem">{registro.ator?.nome ?? 'Sistema'}</CelulaDaTabela>
                    <CelulaDaTabela rotulo="Justificativa">
                      {registro.justificativa || '—'}
                    </CelulaDaTabela>
                    <CelulaDaTabela rotulo="Quando" className="col-data">
                      {dataEHora.format(new Date(registro.criado_em))}
                    </CelulaDaTabela>
                  </LinhaDaTabela>
                ))}
              </CorpoDaTabela>
            </TabelaDados>
          </Tabela>
        )}
        <MaisDaLista
          temMais={temMaisHistorico}
          carregando={maisHistorico.carregando}
          falha={maisHistorico.falha}
          aoCarregar={carregarMaisHistorico}
        />
      </Cartao>
      {dialogo}
    </Pagina>
  )
}
