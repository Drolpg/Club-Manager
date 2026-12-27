import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Confirmacao, Linha, Texto } from '@/ui'

import { guardarTelefone, trocarTelefone, usePerfil } from './telefone'

// O telefone na seção "Conta" de "Mais". O app mostra o número como a API devolve e não confere o formato:
// quem decide é a API (RF-143).
export function TelefoneDaConta() {
  const api = useApi()
  const cliente = useQueryClient()
  const perfil = usePerfil()
  const conectado = useConectado()
  // O número devolvido pela troca vale também quando a leitura do perfil falhou.
  const [numeroSalvo, definirNumeroSalvo] = useState<string | null>(null)
  const [editando, definirEditando] = useState(false)
  const [digitado, definirDigitado] = useState('')
  // Vazio apaga o número: só vale para quem viu o que estava gravado ao abrir a edição.
  const [podeApagar, definirPodeApagar] = useState(false)
  const [enviando, definirEnviando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const [atualizado, definirAtualizado] = useState(false)

  const numero = numeroSalvo ?? perfil.data?.dados.telefone ?? null
  const falhou = numero === null && perfil.isError

  function abrirEdicao() {
    definirDigitado(numero ?? '')
    definirPodeApagar(numero !== null)
    definirErro(null)
    definirAtualizado(false)
    definirEditando(true)
  }

  function cancelar() {
    definirErro(null)
    definirEditando(false)
  }

  async function salvar() {
    definirErro(null)
    definirEnviando(true)
    try {
      const devolvido = await trocarTelefone(api, digitado)
      guardarTelefone(cliente, devolvido)
      definirNumeroSalvo(devolvido)
      definirEditando(false)
      definirAtualizado(true)
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirEnviando(false)
    }
  }

  if (editando) {
    return (
      <View style={estilos.bloco}>
        <Campo
          rotulo={TEXTOS.campoTelefone}
          valor={digitado}
          aoMudar={definirDigitado}
          autoComplete="tel"
          keyboardType="phone-pad"
          dica={TEXTOS.dicaDoTelefone}
          erros={errosPorCampo(erro).telefone}
          testID="mais-telefone-campo"
        />
        {erro !== null && (
          <Texto variante="erro" accessibilityRole="alert" testID="mais-telefone-erro">
            {mensagemDoErro(erro)}
          </Texto>
        )}
        <Botao
          rotulo={TEXTOS.salvarTelefone}
          aoTocar={() => void salvar()}
          desabilitado={enviando || !conectado || (!podeApagar && !digitado.trim())}
          testID="mais-telefone-salvar"
        />
        <Botao
          rotulo={TEXTOS.cancelar}
          variante="secundario"
          aoTocar={cancelar}
          testID="mais-telefone-cancelar"
        />
      </View>
    )
  }

  return (
    <View style={estilos.bloco}>
      {falhou ? (
        <>
          <Texto variante="erro">{TEXTOS.algoDeuErrado}</Texto>
          <Botao
            rotulo={TEXTOS.tentarDeNovo}
            variante="secundario"
            aoTocar={() => void perfil.refetch()}
            desabilitado={!conectado}
            testID="mais-telefone-tentar-de-novo"
          />
        </>
      ) : (
        // Nulo é o perfil que ainda não chegou; vazio é quem não informou.
        <Linha
          rotulo={TEXTOS.campoTelefone}
          valor={numero === '' ? TEXTOS.telefoneNaoInformado : (numero ?? '')}
        />
      )}
      {atualizado && <Confirmacao texto={TEXTOS.telefoneAtualizado} accessibilityRole="alert" />}
      <Botao
        rotulo={TEXTOS.trocarTelefone}
        variante="secundario"
        aoTocar={abrirEdicao}
        testID="mais-telefone-trocar"
      />
    </View>
  )
}

const estilos = StyleSheet.create({ bloco: { gap: 12 } })
