import { useEffect, useRef, type ComponentRef } from 'react'
import { StyleSheet, View, type TextInput } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import type { BaseDoEstilo } from '@/sessao/armazenamento'
import { TEXTOS } from '@/textos'
import { Campo, ErrosDoCampo, ItemDeEscolha, Texto } from '@/ui'

import { useAoRecusarDaMarca } from './acoesGerais'
import { CampoDeCor } from './CampoDeCor'
import { aparenciaDoEstilo, BASES } from './estilos'
import { usePreviaDoEstilo } from './gestao'
import { PreviaDoEstilo } from './PreviaDoEstilo'
import { useMarca } from './ProvedorDeMarca'

const textos = TEXTOS.estilos
const MAXIMO_DO_NOME = 24

export interface RascunhoDoEstilo {
  nome: string
  base: BaseDoEstilo
  cor: string
}

interface Props {
  rascunho: RascunhoDoEstilo
  /** A cor de quando o formulário abriu, na amostra enquanto a digitada está incompleta. */
  corInicial: string
  aoMudar: (rascunho: RascunhoDoEstilo) => void
  erros: Record<string, string[]>
  /** O formulário abriu longe de onde a pessoa tocou: o foco vai para ele. */
  comFoco: boolean
}

/** Nome, fundo e cor de um estilo, com a prévia. Quem valida e calcula as cores é a API (RN-044, RN-045). */
export function FormularioDoEstilo({ rascunho, corInicial, aoMudar, erros, comFoco }: Props) {
  const nome = useRef<ComponentRef<typeof TextInput>>(null)
  useEffect(() => {
    if (comFoco) nome.current?.focus()
  }, [comFoco])

  return (
    <>
      <Campo
        ref={nome}
        rotulo={textos.nome}
        dica={textos.dicaDoNome}
        valor={rascunho.nome}
        aoMudar={(novo) => aoMudar({ ...rascunho, nome: novo })}
        maxLength={MAXIMO_DO_NOME}
        erros={erros.nome}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel={textos.fundo}>
        <Texto variante="forte">{textos.fundo}</Texto>
        {BASES.map((base) => (
          <ItemDeEscolha
            key={base}
            rotulo={TEXTOS.temas[base]}
            escolhido={rascunho.base === base}
            aoEscolher={() => aoMudar({ ...rascunho, base })}
            testID={`estilo-fundo-${base}`}
          />
        ))}
        <ErrosDoCampo erros={erros.base} />
      </View>
      <CampoDeCor
        rotulo={textos.cor}
        dica={textos.dicaDaCor}
        valor={rascunho.cor}
        vigente={corInicial}
        aoMudar={(cor) => aoMudar({ ...rascunho, cor })}
        erros={erros.cor}
        testID="estilo-amostra"
      />
      <AvisosEPrevia base={rascunho.base} cor={rascunho.cor} />
    </>
  )
}

function AvisosEPrevia({ base, cor }: { base: BaseDoEstilo; cor: string }) {
  const { tema } = useMarca()
  const conectado = useConectado()
  const aoRecusar = useAoRecusarDaMarca()
  const { previa, emDia, corIncompleta, erro, tentarDeNovo } = usePreviaDoEstilo(base, cor)
  useEffect(() => aoRecusar(erro), [aoRecusar, erro])
  // Os avisos são da cor escrita no campo: enquanto a resposta dela não chega, não há o que dizer.
  const avisos = emDia ? previa : undefined
  const parecida = textos.parecida[avisos?.sinal_parecido ?? '']

  return (
    <>
      {/* A região existe antes do aviso: é a mudança dentro dela que o leitor de tela fala. */}
      <View accessibilityLiveRegion="polite" style={estilos.avisos}>
        {parecida !== undefined && (
          <Texto variante="forte" style={{ color: tema.aviso }}>
            {parecida}
          </Texto>
        )}
        {Boolean(avisos?.cor_ajustada) && <Texto variante="suave">{textos.corAjustada}</Texto>}
      </View>
      <View>
        <Texto variante="forte">{textos.previa}</Texto>
        <Texto variante="suave">{textos.previaNaoGrava}</Texto>
      </View>
      {corIncompleta ? (
        <Texto>{textos.previaSemCor}</Texto>
      ) : erro ? (
        <FalhaDaArea erro={erro} aoTentar={tentarDeNovo} />
      ) : (
        <>
          {!emDia && (
            <Texto variante="suave">{conectado ? textos.previaAtualizando : textos.previaSemRede}</Texto>
          )}
          {previa && <PreviaDoEstilo aparencia={aparenciaDoEstilo(previa.base, previa)} />}
        </>
      )}
    </>
  )
}

const estilos = StyleSheet.create({ avisos: { gap: 6 } })
