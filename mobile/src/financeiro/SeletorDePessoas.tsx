import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import {
  Campo,
  CampoDeEscolha,
  ErrosDoCampo,
  GrupoDoFormulario,
  ItemDeEscolha,
  MAXIMO_DE_OPCOES_ABERTAS,
  OpcoesEmPartes,
  Texto,
} from '@/ui'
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
  /** Num cartão com título, nos formulários que tomam a tela. */
  emCartao?: boolean
}

interface PropsMultiplo {
  modo: 'multiplo'
  rotulo: string
  consulta: ConsultaDaLista & { data: PessoaEscolha[] | undefined }
  selecionados: string[]
  aoMudar: (ids: string[]) => void
  erros?: string[]
  testIDPrefixo?: string
  /** Num cartão com título, nos formulários que tomam a tela. */
  emCartao?: boolean
}

export type PropsSeletorDePessoas = PropsUnico | PropsMultiplo

export function SeletorDePessoas(props: PropsSeletorDePessoas) {
  const { rotulo, consulta, erros, testIDPrefixo = 'pessoa', emCartao = false } = props
  const pessoas = consulta.data
  const [busca, definirBusca] = useState('')
  const filtradas = (pessoas ?? []).filter((pessoa) => correspondeBusca(pessoa.nome, busca))

  // Num formulário longo, a lista do clube inteiro só abre quando a pessoa a procura. A escolha de várias
  // continua aberta: fechar a cada marca atrapalharia.
  if (emCartao && props.modo === 'unico' && pessoas && pessoas.length > MAXIMO_DE_OPCOES_ABERTAS) {
    return (
      <CampoDeEscolha
        titulo={rotulo}
        opcoes={pessoas}
        escolhido={props.selecionado}
        aoEscolher={props.aoMudar}
        dica={TEXTOS.escolhaUmaPessoa}
        erros={erros}
        prefixo={testIDPrefixo}
        busca={{
          rotulo: TEXTOS.buscarPessoa,
          vazio: TEXTOS.nenhumaPessoaEncontrada,
          testID: `${testIDPrefixo}-busca`,
        }}
        emCartao
      />
    )
  }

  const marcadas = props.modo === 'unico' ? [props.selecionado] : props.selecionados
  function alternar(id: string) {
    if (props.modo === 'unico') return props.aoMudar(id)
    props.aoMudar(
      props.selecionados.includes(id)
        ? props.selecionados.filter((marcada) => marcada !== id)
        : [...props.selecionados, id],
    )
  }

  return (
    <GrupoDoFormulario titulo={rotulo} emCartao={emCartao}>
      {!pessoas ? (
        <EstadoDaLista consulta={consulta} />
      ) : pessoas.length === 0 ? (
        <Texto variante="suave">{TEXTOS.escolhaUmaPessoa}</Texto>
      ) : (
        <>
          <Campo
            rotulo={TEXTOS.buscarPessoa}
            autoCapitalize="none"
            valor={busca}
            aoMudar={definirBusca}
            testID={`${testIDPrefixo}-busca`}
          />
          {filtradas.length === 0 ? (
            <Texto variante="suave">{TEXTOS.nenhumaPessoaEncontrada}</Texto>
          ) : (
            <View style={estilos.lista}>
              <OpcoesEmPartes
                key={busca}
                opcoes={filtradas}
                escolhida={({ id }) => marcadas.includes(id)}
                desenhar={({ id, nome }) => (
                  <ItemDeEscolha
                    key={id}
                    papel={props.modo === 'unico' ? 'radio' : 'checkbox'}
                    rotulo={nome}
                    escolhido={marcadas.includes(id)}
                    aoEscolher={() => alternar(id)}
                    testID={`${testIDPrefixo}-${id}`}
                  />
                )}
              />
            </View>
          )}
        </>
      )}
      <ErrosDoCampo erros={erros} />
    </GrupoDoFormulario>
  )
}

const estilos = StyleSheet.create({ lista: { gap: 2 } })
