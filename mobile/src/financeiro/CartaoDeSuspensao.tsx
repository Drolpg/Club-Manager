import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { dataDaApi } from '@/formatos/data'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Selo, Texto } from '@/ui'

import { useEncerrarSuspensao } from './comandos'
import { ConfirmacaoNoCartao } from './ConfirmacaoNoCartao'
import type { ItemDeSuspensao } from './consultas'
import { textoDaSituacaoDaSuspensao, tomDaSituacaoDaSuspensao } from './rotulos'

// O nome vem do campo `diretor` da API, mas o rótulo do app é neutro (RNF-12). "Encerrar" só aparece
// quando está em `item.acoes` (ADR-026).
export function CartaoDeSuspensao({ item, aoAtualizar }: { item: ItemDeSuspensao; aoAtualizar: () => void }) {
  const { tema } = useMarca()
  const conectado = useConectado()
  const encerrar = useEncerrarSuspensao(item.id)
  const [confirmando, definirConfirmando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const situacao = textoDaSituacaoDaSuspensao(item.situacao)
  const periodo = item.fim
    ? TEXTOS.periodoDaSuspensao(dataDaApi(item.inicio), dataDaApi(item.fim))
    : TEXTOS.suspensaoAPartirDe(dataDaApi(item.inicio))

  async function confirmar() {
    definirErro(null)
    try {
      await encerrar.mutateAsync()
      definirConfirmando(false)
      aoAtualizar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <View
      testID={`suspensao-${item.id}`}
      style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{item.diretor.nome}</Texto>
      <Texto variante="suave">{periodo}</Texto>
      <Texto>{item.justificativa}</Texto>
      <Selo
        texto={situacao}
        tom={tomDaSituacaoDaSuspensao(item.situacao)}
        rotulo={TEXTOS.seloDeSituacao(situacao)}
      />

      <View style={estilos.botoes}>
        {item.acoes.includes('encerrar') && !confirmando && (
          <Botao
            rotulo={TEXTOS.encerrar}
            variante="secundario"
            aoTocar={() => definirConfirmando(true)}
            desabilitado={!conectado}
            testID={`suspensao-encerrar-${item.id}`}
          />
        )}
        <Botao
          rotulo={TEXTOS.historicoTitulo}
          variante="secundario"
          aoTocar={() => router.push({ pathname: '/suspensao/[id]/historico', params: { id: item.id } })}
          testID={`suspensao-historico-${item.id}`}
        />
      </View>

      {confirmando && (
        <ConfirmacaoNoCartao
          aviso={TEXTOS.avisoEncerrarSuspensao}
          ocupado={encerrar.isPending}
          aoConfirmar={() => void confirmar()}
          aoFechar={() => definirConfirmando(false)}
          prefixo={`suspensao-encerrar-${item.id}`}
        />
      )}
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
    </View>
  )
}

const estilos = StyleSheet.create({
  cartao: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  botoes: { gap: 8, marginTop: 8 },
})
