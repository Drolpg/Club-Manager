import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Selo, Tela, Texto } from '@/ui'

import { useAoRecusarDePermissoes } from './acoesGerais'
import { chavesAoMudarItem, useComandosDeItem, useItens, type Item, type TipoDeItem } from './cargosESetores'

const MAXIMO_DO_NOME = 60

/** "Cargos" e "Setores" (RF-169), sobre as abas, abertas de "Mais": os botões são os que a API traz. */
export function TelaDeItens({ tipo }: { tipo: TipoDeItem }) {
  const lista = useItens(tipo)
  const comandos = useComandosDeItem(tipo)
  const aoRecusar = useAoRecusarDePermissoes()
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const { tema } = useMarca()
  const [nome, definirNome] = useState('')
  const [editando, definirEditando] = useState<{ id: string; nome: string } | null>(null)
  const textos = TEXTOS.permissoes
  const doTipo = textos.itens[tipo]
  const cartao = [estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (comando: () => Promise<void>) => void enviar(comando, chavesAoMudarItem(tipo))

  const criar = () =>
    executar(async () => {
      await comandos.criar(nome)
      definirNome('')
    })

  const salvar = ({ id, nome: novoNome }: { id: string; nome: string }) =>
    executar(async () => {
      await comandos.renomear(id, novoNome)
      definirEditando(null)
    })

  const alterarSituacao = (item: Item, acao: 'desativar' | 'reativar') => {
    const { rotulo, confirmacao } = textos.situacaoDoItem[acao]
    confirmar(rotulo, confirmacao(doTipo.item, item.nome), () =>
      executar(async () => {
        await comandos[acao](item.id)
      }),
    )
  }

  return (
    <Tela>
      <TopoComVoltar titulo={doTipo.titulo} testID={`${tipo}-voltar`} semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro !== null && (
        <Texto variante="erro" style={estilos.erro} accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <View style={cartao}>
          <Campo rotulo={doTipo.novo} valor={nome} aoMudar={definirNome} maxLength={MAXIMO_DO_NOME} />
          <Botao rotulo={textos.criar} aoTocar={criar} desabilitado={bloqueado} testID={`${tipo}-criar`} />
        </View>
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data?.length === 0 && <Texto>{doTipo.nenhum}</Texto>}
        {lista.data?.map((item) => (
          <View key={item.id} testID={`item-${item.id}`} style={cartao}>
            <Texto variante="forte">{item.nome}</Texto>
            <Selo texto={item.ativo ? textos.ativo : textos.inativo} tom={item.ativo ? 'ok' : 'neutro'} />
            {editando?.id === item.id ? (
              <>
                <Campo
                  rotulo={textos.novoNome}
                  valor={editando.nome}
                  aoMudar={(valor) => definirEditando({ id: item.id, nome: valor })}
                  maxLength={MAXIMO_DO_NOME}
                />
                <Botao rotulo={textos.salvar} aoTocar={() => salvar(editando)} desabilitado={bloqueado} />
                <Botao
                  rotulo={TEXTOS.cancelar}
                  variante="secundario"
                  aoTocar={() => definirEditando(null)}
                />
              </>
            ) : (
              item.acoes.includes('renomear') && (
                <Botao
                  rotulo={textos.renomear}
                  variante="secundario"
                  aoTocar={() => definirEditando({ id: item.id, nome: item.nome })}
                  testID={`item-renomear-${item.id}`}
                />
              )
            )}
            {(['desativar', 'reativar'] as const)
              .filter((acao) => item.acoes.includes(acao))
              .map((acao) => (
                <Botao
                  key={acao}
                  rotulo={textos.situacaoDoItem[acao].rotulo}
                  variante="secundario"
                  aoTocar={() => alterarSituacao(item, acao)}
                  desabilitado={bloqueado}
                  testID={`item-${acao}-${item.id}`}
                />
              ))}
          </View>
        ))}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  erro: { paddingHorizontal: 24, paddingTop: 12 },
  conteudo: { padding: 24, gap: 16 },
  cartao: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
})
