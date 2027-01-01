import Ionicons from '@expo/vector-icons/Ionicons'
import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import {
  comMaiuscula,
  deslocarMes,
  diaDaSemanaDe,
  diaDeHoje,
  diaParaApi,
  foraDoLimite,
  mesParaApi,
  semanasDoMes,
  type LimiteDaData,
  type Mes,
} from '@/formatos/calendario'
import { dataDaApi, mesDaApi } from '@/formatos/data'
import { ANO_MAXIMO, ANO_MINIMO, valorCerto } from '@/formatos/mascara'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { FONTES } from '@/marca/tema'
import { TEXTOS } from '@/textos'

import { ALVO_MINIMO, Botao, RAIO_DO_CONTROLE } from './Botao'
import { Quadro } from './Quadro'
import { Texto } from './Texto'

const textos = TEXTOS.calendario
const MESES_POR_LINHA = 3

interface Props {
  titulo: string
  tipo: 'dia' | 'mes'
  /** O texto do campo: "dd/mm/aaaa" ou "mm/aaaa". */
  valor: string
  aoEscolher: (valor: string) => void
  aoFechar: () => void
  limite?: LimiteDaData
  opcional: boolean
  testID: string
}

/**
 * O quadro que escolhe um dia ou um mês. Os dias que a API recusaria ficam desativados, pelo dia do aparelho;
 * quem decide continua sendo ela.
 */
export function Calendario({ titulo, tipo, valor, aoEscolher, aoFechar, limite, opcional, testID }: Props) {
  const [hoje] = useState(() => diaDeHoje())
  const escolhido = valorCerto(tipo, valor)
  const [aberto, definirAberto] = useState<Mes>(() => mesDaApi((escolhido ?? hoje).slice(0, 7)))

  const escolher = (novo: string) => {
    aoEscolher(novo)
    aoFechar()
  }
  const meses = { hoje, escolhido, limite, aberto, aoEscolher: escolher, testID }

  return (
    <Quadro testID={testID} aoFechar={aoFechar}>
      {(primeiro) => (
        <>
          <View ref={primeiro} accessible accessibilityRole="header" accessibilityLabel={titulo}>
            <Texto variante="subtitulo" style={estilos.centro}>
              {titulo}
            </Texto>
          </View>
          {tipo === 'dia' && (
            <Passo
              nome={comMaiuscula(TEXTOS.meses[aberto.mes - 1] ?? '')}
              anterior={TEXTOS.mesAnterior}
              proximo={TEXTOS.proximoMes}
              mes={aberto}
              quanto={1}
              aoMudar={definirAberto}
            />
          )}
          <Passo
            nome={String(aberto.ano)}
            anterior={textos.anoAnterior}
            proximo={textos.proximoAno}
            mes={aberto}
            quanto={12}
            aoMudar={definirAberto}
          />
          {tipo === 'dia' ? <Dias {...meses} /> : <Meses {...meses} />}
          {tipo === 'dia' && (
            <Botao
              rotulo={TEXTOS.hoje}
              variante="secundario"
              aoTocar={() => escolher(dataDaApi(hoje))}
              testID={`${testID}-hoje`}
            />
          )}
          {opcional && valor !== '' && (
            <Botao
              rotulo={textos.limpar}
              variante="secundario"
              aoTocar={() => escolher('')}
              testID={`${testID}-limpar`}
            />
          )}
          <Botao
            rotulo={TEXTOS.fechar}
            variante="secundario"
            aoTocar={aoFechar}
            testID={`${testID}-fechar`}
          />
        </>
      )}
    </Quadro>
  )
}

/** O nome do que está à vista entre as duas setas que o trocam. O leitor de tela diz o nome novo. */
function Passo({
  nome,
  anterior,
  proximo,
  mes,
  quanto,
  aoMudar,
}: {
  nome: string
  anterior: string
  proximo: string
  mes: Mes
  /** Quantos meses cada seta anda. */
  quanto: number
  aoMudar: (novo: Mes) => void
}) {
  const { tema } = useMarca()
  const seta = (rotulo: string, icone: 'chevron-back' | 'chevron-forward', passo: number) => {
    const novo = deslocarMes(mes, passo)
    const desabilitado = novo.ano < ANO_MINIMO || novo.ano > ANO_MAXIMO
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        accessibilityState={{ disabled: desabilitado }}
        disabled={desabilitado}
        onPress={() => aoMudar(novo)}
        style={[estilos.seta, desabilitado && estilos.desativado]}
      >
        <Ionicons name={icone} size={22} color={tema.texto} />
      </Pressable>
    )
  }
  return (
    <View style={estilos.passo}>
      {seta(anterior, 'chevron-back', -quanto)}
      <Texto variante="subtitulo" accessibilityLiveRegion="polite" style={estilos.nome}>
        {nome}
      </Texto>
      {seta(proximo, 'chevron-forward', quanto)}
    </View>
  )
}

interface PropsDaGrade {
  aberto: Mes
  hoje: string
  escolhido: string | null
  limite: LimiteDaData | undefined
  aoEscolher: (valor: string) => void
  testID: string
}

function Dias({ aberto, hoje, escolhido, limite, aoEscolher, testID }: PropsDaGrade) {
  return (
    <View>
      {/* Cada dia já é dito com o dia da semana. */}
      <View
        style={estilos.linha}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {TEXTOS.diasDaSemana.map((nome) => (
          <Texto key={nome} variante="suave" style={estilos.semana}>
            {nome.slice(0, 1)}
          </Texto>
        ))}
      </View>
      {semanasDoMes(aberto).map((semana, indice) => (
        <View key={indice} style={estilos.linha}>
          {semana.map((dia, coluna) => {
            if (dia === null) {
              return <View key={coluna} style={estilos.vazia} testID={`${testID}-casa-vazia`} />
            }
            const valor = diaParaApi(aberto, dia)
            return (
              <Casa
                key={coluna}
                rotulo={textos.diaPorExtenso(
                  textos.diasDaSemana[diaDaSemanaDe(valor)] ?? '',
                  dia,
                  TEXTOS.nomeDoMes(TEXTOS.meses[aberto.mes - 1] ?? '', aberto.ano),
                )}
                escolhida={valor === escolhido}
                atual={valor === hoje ? textos.hoje : null}
                desativada={foraDoLimite(valor, hoje, limite)}
                aoTocar={() => aoEscolher(dataDaApi(valor))}
              >
                {dia}
              </Casa>
            )
          })}
        </View>
      ))}
    </View>
  )
}

function Meses({ aberto: { ano }, hoje, escolhido, limite, aoEscolher }: PropsDaGrade) {
  const linhas = Array.from({ length: 12 / MESES_POR_LINHA }, (_, linha) =>
    TEXTOS.meses.slice(linha * MESES_POR_LINHA, (linha + 1) * MESES_POR_LINHA),
  )
  return (
    <View>
      {linhas.map((nomes, linha) => (
        <View key={linha} style={estilos.linha}>
          {nomes.map((nome, coluna) => {
            const mes = linha * MESES_POR_LINHA + coluna + 1
            const valor = mesParaApi({ ano, mes })
            return (
              <Casa
                key={nome}
                rotulo={TEXTOS.nomeDoMes(nome, ano)}
                escolhida={valor === escolhido}
                atual={valor === hoje.slice(0, 7) ? textos.mesAtual : null}
                desativada={foraDoLimite(valor, hoje, limite)}
                aoTocar={() => aoEscolher(`${valor.slice(5)}/${ano}`)}
              >
                {nome.slice(0, 3)}
              </Casa>
            )
          })}
        </View>
      ))}
    </View>
  )
}

function Casa({
  rotulo,
  escolhida,
  atual,
  desativada,
  aoTocar,
  children,
}: {
  rotulo: string
  escolhida: boolean
  /** O que dizer do dia ou do mês de hoje; nulo nos outros. */
  atual: string | null
  desativada: boolean
  aoTocar: () => void
  children: ReactNode
}) {
  const { tema } = useMarca()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[rotulo, escolhida && textos.escolhido, atual].filter(Boolean).join(', ')}
      accessibilityState={{ disabled: desativada }}
      disabled={desativada}
      onPress={aoTocar}
      style={[
        estilos.casa,
        {
          backgroundColor: escolhida ? tema.marcaAcento : 'transparent',
          borderColor: atual ? tema.texto : 'transparent',
        },
        desativada && estilos.desativado,
      ]}
    >
      <Texto
        style={{
          color: escolhida ? tema.textoSobreAcento : tema.texto,
          fontFamily: escolhida || atual ? FONTES.textoForte : FONTES.texto,
        }}
      >
        {children}
      </Texto>
    </Pressable>
  )
}

const estilos = StyleSheet.create({
  centro: { textAlign: 'center' },
  passo: { flexDirection: 'row', alignItems: 'center' },
  seta: { minHeight: ALVO_MINIMO, minWidth: ALVO_MINIMO, alignItems: 'center', justifyContent: 'center' },
  nome: { flex: 1, textAlign: 'center' },
  linha: { flexDirection: 'row' },
  semana: { flex: 1, textAlign: 'center' },
  casa: {
    flex: 1,
    minHeight: ALVO_MINIMO,
    borderWidth: 2,
    borderRadius: RAIO_DO_CONTROLE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sem a moldura dos dias, para não parecer um deles.
  vazia: { flex: 1, minHeight: ALVO_MINIMO },
  desativado: { opacity: 0.35 },
})
