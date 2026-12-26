import { StyleSheet, View } from 'react-native'

import { valorParaApi } from '@/formatos/dinheiro'
import { TEXTOS } from '@/textos'
import { Botao, Campo, GrupoDoFormulario, Texto } from '@/ui'

import type { ErrosDosItens } from './errosDoGasto'

export interface ItemDigitado {
  chave: number
  descricao: string
  valor: string
}

const LIMITE_DESCRICAO_DO_ITEM = 160

/** Os itens como a API espera: o valor reconhecido vira texto decimal, e o resto segue como foi digitado. */
export function itensParaApi(itens: ItemDigitado[]): { descricao: string; valor: string }[] {
  return itens.map((item) => ({ descricao: item.descricao, valor: valorParaApi(item.valor) ?? item.valor }))
}

function ErrosDoCampo({ erros }: { erros: string[] | undefined }) {
  return (
    <>
      {(erros ?? []).map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </>
  )
}

// A lista de itens sem total: o total é o que a API calcula (RNF-16). Sempre fica ao menos um item.
export function ItensDoGasto({
  itens,
  aoMudar,
  aoAdicionar,
  erros,
  prefixo,
  emCartao,
}: {
  itens: ItemDigitado[]
  aoMudar: (itens: ItemDigitado[]) => void
  aoAdicionar: () => void
  erros: ErrosDosItens
  prefixo: string
  emCartao?: boolean
}) {
  function atualizar(chave: number, campo: 'descricao' | 'valor', valor: string) {
    aoMudar(itens.map((item) => (item.chave === chave ? { ...item, [campo]: valor } : item)))
  }

  return (
    <GrupoDoFormulario titulo={TEXTOS.itensDoGasto} emCartao={emCartao} testID={`${prefixo}-itens`}>
      <ErrosDoCampo erros={erros.lista} />
      {itens.map((item, posicao) => {
        const numero = posicao + 1
        const doItem = erros.porItem[posicao] ?? {}
        return (
          <View key={item.chave} style={estilos.grupo} testID={`${prefixo}-item-${numero}`}>
            <Campo
              rotulo={TEXTOS.descricaoDoItem(numero)}
              valor={item.descricao}
              aoMudar={(valor) => atualizar(item.chave, 'descricao', valor)}
              maxLength={LIMITE_DESCRICAO_DO_ITEM}
              erros={doItem.descricao}
              testID={`${prefixo}-item-descricao-${numero}`}
            />
            <Campo
              rotulo={TEXTOS.valorDoItem(numero)}
              valor={item.valor}
              aoMudar={(valor) => atualizar(item.chave, 'valor', valor)}
              keyboardType="decimal-pad"
              erros={doItem.valor}
              testID={`${prefixo}-item-valor-${numero}`}
            />
            {itens.length > 1 && (
              <Botao
                rotulo={TEXTOS.removerItem(numero)}
                variante="secundario"
                aoTocar={() => aoMudar(itens.filter((outro) => outro.chave !== item.chave))}
                testID={`${prefixo}-item-remover-${numero}`}
              />
            )}
          </View>
        )
      })}
      <Botao
        rotulo={TEXTOS.adicionarItem}
        variante="secundario"
        aoTocar={aoAdicionar}
        testID={`${prefixo}-item-adicionar`}
      />
    </GrupoDoFormulario>
  )
}

const estilos = StyleSheet.create({ grupo: { gap: 8 } })
