import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { mudou } from '@/envio/descarte'
import { AprovadorIndicado } from '@/financeiro/AprovadorIndicado'
import { inicioParaApi } from '@/formatos/data'
import { errosPorCampo, TEXTOS } from '@/textos'
import { ALVO_MINIMO, Campo, CampoDeEscolha, Cartao, Dica, Interruptor, Secao, Texto } from '@/ui'

// Os limites do domínio da API: com eles no campo, o erro de tamanho não chega a acontecer.
const LIMITE_DO_TITULO = 120
const LIMITE_DO_LOCAL = 200
const LIMITE_DA_DESCRICAO = 2000
const LIMITE_DA_JUSTIFICATIVA = 1000

interface Pessoa {
  id: string
  nome: string
}

export interface ReferenciasDoEvento {
  categorias: Pessoa[]
  precisa_indicar_aprovador: boolean
  aprovadores_elegiveis: Pessoa[]
}

export interface DadosDoEvento {
  titulo: string
  descricao: string
  data: string
  hora: string
  local: string
  categoriaId: string | null
  envolveCusto: boolean
}

export const EVENTO_VAZIO: DadosDoEvento = {
  titulo: '',
  descricao: '',
  data: '',
  hora: '',
  local: '',
  categoriaId: null,
  envolveCusto: false,
}

/** O corpo da proposta ou da edição, no formato da API; categoria não escolhida fica fora do corpo. */
export function corpoDoEvento(dados: DadosDoEvento) {
  return {
    titulo: dados.titulo,
    descricao: dados.descricao,
    inicio: inicioParaApi(dados.data, dados.hora),
    local: dados.local,
    envolve_custo: dados.envolveCusto,
    ...(dados.categoriaId ? { categoria_id: dados.categoriaId } : {}),
  }
}

export function useEstadoDoEvento(inicial: DadosDoEvento = EVENTO_VAZIO) {
  const [dados, definirDados] = useState(inicial)
  const [aprovadorId, definirAprovadorId] = useState<string | null>(null)
  const [justificativa, definirJustificativa] = useState('')
  const mudar = <K extends keyof DadosDoEvento>(campo: K, valor: DadosDoEvento[K]) =>
    definirDados((atuais) => ({ ...atuais, [campo]: valor }))
  // Os dados de partida entram uma vez: uma consulta nova do evento não muda o que conta como mudança.
  const [iniciais] = useState(inicial)
  const preenchido = mudou(dados, iniciais) || aprovadorId !== null || justificativa !== ''
  return {
    dados,
    mudar,
    aprovadorId,
    definirAprovadorId,
    justificativa,
    definirJustificativa,
    preenchido,
  }
}

// Os campos de propor e de editar um evento (RF-085, RF-089). A data e a hora são texto, montadas sem fuso; a
// exigência do aprovador indicado e a lista vêm da API (RF-035, RNF-16). Na edição não há aprovador: a
// indicação vale para as versões seguintes.
export function CamposDoEvento({
  modo,
  estado,
  referencias,
  categoriaAtual,
  erro,
}: {
  modo: 'propor' | 'editar'
  estado: ReturnType<typeof useEstadoDoEvento>
  referencias: ReferenciasDoEvento
  categoriaAtual?: Pessoa | null
  erro: unknown
}) {
  const campos = errosPorCampo(erro)
  const { dados, mudar } = estado
  // Na edição, a categoria atual desativada depois continua como opção: a API a aceita para o próprio evento.
  const categorias =
    categoriaAtual && !referencias.categorias.some((categoria) => categoria.id === categoriaAtual.id)
      ? [...referencias.categorias, categoriaAtual]
      : referencias.categorias

  return (
    <View style={estilos.grupo}>
      <Secao titulo={TEXTOS.sobreOEvento}>
        <Campo
          rotulo={TEXTOS.campoTituloDoEvento}
          valor={dados.titulo}
          aoMudar={(valor) => mudar('titulo', valor)}
          maxLength={LIMITE_DO_TITULO}
          erros={campos.titulo}
          testID="evento-campo-titulo"
        />
        <Campo
          rotulo={TEXTOS.campoDescricaoOpcional}
          valor={dados.descricao}
          aoMudar={(valor) => mudar('descricao', valor)}
          maxLength={LIMITE_DA_DESCRICAO}
          multiline
          erros={campos.descricao}
          testID="evento-campo-descricao"
        />
        <Campo
          rotulo={TEXTOS.campoDataDoEvento}
          valor={dados.data}
          aoMudar={(valor) => mudar('data', valor)}
          keyboardType="numbers-and-punctuation"
          placeholder={TEXTOS.dicaData}
          testID="evento-campo-data"
        />
        <Campo
          rotulo={TEXTOS.campoHoraDoEvento}
          valor={dados.hora}
          aoMudar={(valor) => mudar('hora', valor)}
          keyboardType="numbers-and-punctuation"
          erros={campos.inicio}
          testID="evento-campo-hora"
        />
        <Campo
          rotulo={TEXTOS.campoLocal}
          valor={dados.local}
          aoMudar={(valor) => mudar('local', valor)}
          maxLength={LIMITE_DO_LOCAL}
          erros={campos.local}
          testID="evento-campo-local"
        />
      </Secao>
      <CampoDeEscolha
        titulo={TEXTOS.campoCategoriaDoEvento}
        opcoes={categorias}
        escolhido={dados.categoriaId}
        aoEscolher={(id) => mudar('categoriaId', id)}
        erros={campos.categoria_id}
        prefixo="evento-categoria"
        emCartao
      />
      <Cartao>
        <View style={estilos.custo}>
          <Texto style={estilos.rotuloDoCusto}>{TEXTOS.campoEnvolveCusto}</Texto>
          <Interruptor
            rotulo={TEXTOS.campoEnvolveCusto}
            dica={TEXTOS.dicaDoCusto}
            ligado={dados.envolveCusto}
            aoMudar={(valor) => mudar('envolveCusto', valor)}
            testID="evento-campo-custo"
          />
        </View>
        <Dica texto={TEXTOS.dicaDoCusto} />
      </Cartao>
      {modo === 'propor' && referencias.precisa_indicar_aprovador && (
        <AprovadorIndicado
          elegiveis={referencias.aprovadores_elegiveis}
          escolhido={estado.aprovadorId}
          aoEscolher={estado.definirAprovadorId}
          prefixo="evento"
          emCartao
        />
      )}
      {modo === 'editar' && (
        <Cartao>
          <Campo
            rotulo={TEXTOS.campoJustificativaSeRecusado}
            valor={estado.justificativa}
            aoMudar={estado.definirJustificativa}
            maxLength={LIMITE_DA_JUSTIFICATIVA}
            erros={campos.justificativa}
            testID="evento-campo-justificativa"
          />
        </Cartao>
      )}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 14 },
  custo: { minHeight: ALVO_MINIMO, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rotuloDoCusto: { flex: 1 },
})
