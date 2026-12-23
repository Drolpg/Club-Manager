import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { ALVO_MINIMO, Campo, ItemDeEscolha, Texto } from '@/ui'
import { correspondeBusca } from '@/ui/normalizarBusca'

import type { PessoaEscolha } from './consultas'
import { EstadoDaLista, type ConsultaDaLista } from './EstadoDaLista'

interface PropsUnico {
  modo: 'unico'
  rotulo: string
  consulta: ConsultaDaLista & { data: PessoaEscolha[] | undefined }
  selecionado: string | null
  aoMudar: (id: string) => void
  erros?: string[]
  testIDPrefixo?: string
}

interface PropsMultiplo {
  modo: 'multiplo'
  rotulo: string
  consulta: ConsultaDaLista & { data: PessoaEscolha[] | undefined }
  selecionados: string[]
  aoMudar: (ids: string[]) => void
  erros?: string[]
  testIDPrefixo?: string
}

export type PropsSeletorDePessoas = PropsUnico | PropsMultiplo

export function SeletorDePessoas(props: PropsSeletorDePessoas) {
  const { tema } = useMarca()
  const { rotulo, consulta, erros = [], testIDPrefixo = 'pessoa' } = props
  const pessoas = consulta.data
  const [busca, definirBusca] = useState('')
  const filtradas = (pessoas ?? []).filter((pessoa) => correspondeBusca(pessoa.nome, busca))

  return (
    <View style={estilos.grupo}>
      <Texto variante="forte">{rotulo}</Texto>
      {!pessoas ? (
        <EstadoDaLista consulta={consulta} />
      ) : pessoas.length === 0 ? (
        <Texto variante="suave">{TEXTOS.escolhaUmaPessoa}</Texto>
      ) : (
        <>
          <Campo
            rotulo={TEXTOS.buscarPessoa}
            valor={busca}
            aoMudar={definirBusca}
            testID={`${testIDPrefixo}-busca`}
          />
          {filtradas.length === 0 ? (
            <Texto variante="suave">{TEXTOS.nenhumaPessoaEncontrada}</Texto>
          ) : props.modo === 'unico' ? (
            <View style={estilos.lista}>
              {filtradas.map((pessoa) => (
                <ItemDeEscolha
                  key={pessoa.id}
                  rotulo={pessoa.nome}
                  escolhido={props.selecionado === pessoa.id}
                  aoEscolher={() => props.aoMudar(pessoa.id)}
                  testID={`${testIDPrefixo}-${pessoa.id}`}
                />
              ))}
            </View>
          ) : (
            <View style={estilos.lista}>
              {filtradas.map((pessoa) => {
                const marcado = props.selecionados.includes(pessoa.id)
                return (
                  <Pressable
                    key={pessoa.id}
                    testID={`${testIDPrefixo}-${pessoa.id}`}
                    accessibilityRole="checkbox"
                    accessibilityLabel={pessoa.nome}
                    accessibilityState={{ checked: marcado }}
                    onPress={() => {
                      const proximos = marcado
                        ? props.selecionados.filter((item) => item !== pessoa.id)
                        : [...props.selecionados, pessoa.id]
                      props.aoMudar(proximos)
                    }}
                    style={estilos.checkbox}
                  >
                    <View
                      style={[
                        estilos.caixa,
                        {
                          borderColor: marcado ? tema.marcaAcento : tema.bordaCampo,
                          backgroundColor: marcado ? tema.marcaAcento : 'transparent',
                        },
                      ]}
                    />
                    <Texto>{pessoa.nome}</Texto>
                  </Pressable>
                )
              })}
            </View>
          )}
        </>
      )}
      {erros.map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </View>
  )
}

const estilos = StyleSheet.create({
  grupo: { gap: 6 },
  lista: { gap: 2 },
  checkbox: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  caixa: { width: 20, height: 20, borderRadius: 4, borderWidth: 2 },
})
