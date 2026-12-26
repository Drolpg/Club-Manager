import { router } from 'expo-router'
import { useState } from 'react'

import { reais } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, CorpoDoRegistro, GrupoDeBotoes, Texto } from '@/ui'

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
  const conectado = useConectado()
  const desativar = useDesativarRecorrencia(item.id)
  const [confirmando, definirConfirmando] = useState(false)
  const [erro, definirErro] = useState<unknown>(null)
  const situacao = item.ativa ? TEXTOS.seloAtiva : TEXTOS.seloInativa
  const qual = `${item.descricao}, ${item.devedor.nome}`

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
    <Cartao testID={`recorrencia-${item.id}`}>
      <CorpoDoRegistro
        titulo={item.descricao}
        detalhes={[
          [item.devedor.nome],
          [item.categoria_nome, ' · ', textoDaPeriodicidade(item.periodicidade)],
          [
            TEXTOS.diaDoVencimento(item.dia_vencimento),
            ...(item.mes_vencimento === null ? [] : [' · ', TEXTOS.mesDoVencimento(item.mes_vencimento)]),
          ],
        ]}
        valor={reais(item.valor)}
        selos={[{ texto: situacao, tom: item.ativa ? 'ok' : 'neutro' }]}
      />
      <GrupoDeBotoes>
        {item.acoes.includes('editar') && (
          <Botao
            rotulo={TEXTOS.editar}
            doItem={qual}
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
            doItem={qual}
            variante="secundario"
            aoTocar={() => definirConfirmando(true)}
            desabilitado={!conectado}
            testID={`recorrencia-desativar-${item.id}`}
          />
        )}
        <Botao
          rotulo={TEXTOS.historicoTitulo}
          doItem={qual}
          variante="secundario"
          aoTocar={() =>
            router.push({ pathname: '/recorrencia/[id]/historico', params: { id: item.id } })
          }
          testID={`recorrencia-historico-${item.id}`}
        />
      </GrupoDeBotoes>

      {confirmando && (
        <ConfirmacaoNoCartao
          aviso={TEXTOS.avisoDesativarRecorrencia}
          ocupado={desativar.isPending}
          aoConfirmar={() => void confirmar()}
          aoFechar={() => definirConfirmando(false)}
          prefixo={`recorrencia-desativar-${item.id}`}
          doItem={qual}
        />
      )}
      {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
    </Cartao>
  )
}
