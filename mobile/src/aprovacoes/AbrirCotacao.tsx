import Ionicons from '@expo/vector-icons/Ionicons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { StyleSheet, useWindowDimensions, View } from 'react-native'

import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, SemVisualizador, vezDosAnexos } from '@/arquivos/anexos'
import { nomeLegivelDoAnexo } from '@/arquivos/nomeLegivel'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { aoRecusarAcesso, baixarCotacao } from './consultas'

// Acima disto, "Abrir" espremeria o nome do arquivo: desce para baixo dele (RNF-21).
const FONTE_GRANDE = 1.3

function textoDaFalha(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof ErroDaApi) return mensagemDoErro(erro)
  return TEXTOS.naoAbriuArquivo
}

// A cotação é baixada para o cache privado e aberta pelo visualizador do sistema (ADR-025).
export function AbrirCotacao({ id, nome }: { id: string; nome: string }) {
  const { tema } = useMarca()
  const { fontScale } = useWindowDimensions()
  const api = useApi()
  const cliente = useQueryClient()
  const conectado = useConectado()
  const abrir = useMutation({
    mutationFn: async () => {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixarCotacao(api, id)
      await abrirAnexo(bytes, tipo, vez)
    },
    onError: (erro) => aoRecusarAcesso(cliente, erro),
  })
  const visivel = nomeLegivelDoAnexo(nome)
  return (
    <>
      <View style={estilos.linha}>
        <View
          style={[estilos.icone, { backgroundColor: tema.cartaoSutil }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons name="receipt-outline" size={20} color={tema.textoDestaque} />
        </View>
        <View style={fontScale > FONTE_GRANDE ? estilos.empilhado : estilos.lado}>
          <View style={estilos.nome}>
            <Texto>{visivel || TEXTOS.cotacao}</Texto>
            <Texto variante="suave">{TEXTOS.anexo}</Texto>
          </View>
          <Botao
            rotulo={visivel ? TEXTOS.abrirCotacaoComNome(visivel) : TEXTOS.abrirCotacao}
            visivel={TEXTOS.abrir}
            variante="link"
            aoTocar={() => abrir.mutate()}
            desabilitado={!conectado || abrir.isPending}
            testID="abrir-cotacao"
          />
        </View>
      </View>
      {abrir.isPending && <Texto variante="suave">{TEXTOS.abrindoArquivo}</Texto>}
      {abrir.isError && <Texto variante="erro">{textoDaFalha(abrir.error)}</Texto>}
    </>
  )
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  lado: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  empilhado: { flex: 1 },
  nome: { flexGrow: 1, flexShrink: 1 },
})
