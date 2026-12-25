import { router } from 'expo-router'
import { useState } from 'react'

import { dataDaApi } from '@/formatos/data'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, CorpoDoRegistro, GrupoDeBotoes, Texto } from '@/ui'

import { useEncerrarSuspensao } from './comandos'
import { ConfirmacaoNoCartao } from './ConfirmacaoNoCartao'
import type { ItemDeSuspensao } from './consultas'
import { textoDaSituacaoDaSuspensao, tomDaSituacaoDaSuspensao } from './rotulos'

// O nome vem do campo `diretor` da API, mas o rótulo do app é neutro (RNF-12). "Encerrar" só aparece
// quando está em `item.acoes` (ADR-026).
export function CartaoDeSuspensao({ item, aoAtualizar }: { item: ItemDeSuspensao; aoAtualizar: () => void }) {
  const conectado = useConectado()
  const encerrar = useEncerrarSuspensao(item.id)
  const [confirmando, definirConfirmando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const situacao = textoDaSituacaoDaSuspensao(item.situacao)
  const periodo = item.fim
    ? TEXTOS.periodoDaSuspensao(dataDaApi(item.inicio), dataDaApi(item.fim))
    : TEXTOS.suspensaoAPartirDe(dataDaApi(item.inicio))
  const qual = `${item.diretor.nome}, ${periodo}`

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
    <Cartao testID={`suspensao-${item.id}`}>
      <CorpoDoRegistro
        titulo={item.diretor.nome}
        detalhes={[[periodo]]}
        selos={[{ texto: situacao, tom: tomDaSituacaoDaSuspensao(item.situacao) }]}
      />
      <Texto>{item.justificativa}</Texto>
      <GrupoDeBotoes>
        {item.acoes.includes('encerrar') && !confirmando && (
          <Botao
            rotulo={TEXTOS.encerrar}
            doItem={qual}
            variante="secundario"
            aoTocar={() => definirConfirmando(true)}
            desabilitado={!conectado}
            testID={`suspensao-encerrar-${item.id}`}
          />
        )}
        <Botao
          rotulo={TEXTOS.historicoTitulo}
          doItem={qual}
          variante="secundario"
          aoTocar={() => router.push({ pathname: '/suspensao/[id]/historico', params: { id: item.id } })}
          testID={`suspensao-historico-${item.id}`}
        />
      </GrupoDeBotoes>

      {confirmando && (
        <ConfirmacaoNoCartao
          aviso={TEXTOS.avisoEncerrarSuspensao}
          ocupado={encerrar.isPending}
          aoConfirmar={() => void confirmar()}
          aoFechar={() => definirConfirmando(false)}
          prefixo={`suspensao-encerrar-${item.id}`}
          doItem={qual}
        />
      )}
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
    </Cartao>
  )
}
