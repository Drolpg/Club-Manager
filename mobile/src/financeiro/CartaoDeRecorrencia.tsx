import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { reais } from '@/formatos/dinheiro'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Selo, Texto } from '@/ui'

import { useDesativarRecorrencia } from './comandos'
import { ConfirmacaoNoCartao } from './ConfirmacaoNoCartao'
import type { ItemDeRecorrencia } from './consultas'
import { textoDaPeriodicidade } from './rotulos'

// Os botões seguem só `item.acoes`, calculadas na API (ADR-026); "Histórico" vale para quem vê a lista.
export function CartaoDeRecorrencia({
  item,
  aoAtualizar,
}: {
  item: ItemDeRecorrencia
  aoAtualizar: () => void
}) {
  const { tema } = useMarca()
  const conectado = useConectado()
  const desativar = useDesativarRecorrencia(item.id)
  const [confirmando, definirConfirmando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const situacao = item.ativa ? TEXTOS.seloAtiva : TEXTOS.seloInativa

  async function confirmar() {
    definirErro(null)
    try {
      await desativar.mutateAsync()
      definirConfirmando(false)
      aoAtualizar()
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <View
      testID={`recorrencia-${item.id}`}
      style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}
    >
      <Texto variante="forte">{item.descricao}</Texto>
      <Texto>{item.devedor.nome}</Texto>
      <Texto variante="suave">{item.categoria_nome}</Texto>
      <Texto>{reais(item.valor)}</Texto>
      <Texto variante="suave">{textoDaPeriodicidade(item.periodicidade)}</Texto>
      <Texto variante="suave">{TEXTOS.diaDoVencimento(item.dia_vencimento)}</Texto>
      {item.mes_vencimento !== null && (
        <Texto variante="suave">{TEXTOS.mesDoVencimento(item.mes_vencimento)}</Texto>
      )}
      <Selo texto={situacao} tom={item.ativa ? 'ok' : 'neutro'} rotulo={TEXTOS.seloDeSituacao(situacao)} />

      <View style={estilos.botoes}>
        {item.acoes.includes('editar') && (
          <Botao
            rotulo={TEXTOS.editar}
            variante="secundario"
            aoTocar={() =>
              router.push({ pathname: '/recorrencia/[id]/editar', params: { id: item.id } })
            }
            desabilitado={!conectado}
            testID={`recorrencia-editar-${item.id}`}
          />
        )}
        {item.acoes.includes('desativar') && !confirmando && (
          <Botao
            rotulo={TEXTOS.desativar}
            variante="secundario"
            aoTocar={() => definirConfirmando(true)}
            desabilitado={!conectado}
            testID={`recorrencia-desativar-${item.id}`}
          />
        )}
        <Botao
          rotulo={TEXTOS.historicoTitulo}
          variante="secundario"
          aoTocar={() =>
            router.push({ pathname: '/recorrencia/[id]/historico', params: { id: item.id } })
          }
          testID={`recorrencia-historico-${item.id}`}
        />
      </View>

      {confirmando && (
        <ConfirmacaoNoCartao
          aviso={TEXTOS.avisoDesativarRecorrencia}
          ocupado={desativar.isPending}
          aoConfirmar={() => void confirmar()}
          aoFechar={() => definirConfirmando(false)}
          prefixo={`recorrencia-desativar-${item.id}`}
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
