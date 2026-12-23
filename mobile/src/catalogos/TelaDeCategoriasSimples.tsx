import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { CHAVE_DAS_ACOES_DA_COMUNICACAO } from '@/documentos/acoesGerais'
import { CHAVE_DAS_ACOES_DE_EVENTOS } from '@/eventos/acoesGerais'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Selo, Tela, Texto } from '@/ui'

import { chavesAoMudarCategoria, useComandosDeCategoria } from './comandos'
import { useAoRecusarDoModulo, useTodasAsCategorias, type TipoDeCategoria } from './consultas'

const MAXIMO_DO_NOME = 60
const NOVA = 'nova'

const DO_TIPO = {
  eventos: { acoes: CHAVE_DAS_ACOES_DE_EVENTOS, testID: 'categorias-de-evento' },
  documentos: { acoes: CHAVE_DAS_ACOES_DA_COMUNICACAO, testID: 'categorias-de-documento' },
} as const

/** "Categorias de evento" e "Categorias de documento" (RF-169): os botões são os que a API traz. */
export function TelaDeCategoriasSimples({ tipo }: { tipo: TipoDeCategoria }) {
  const lista = useTodasAsCategorias(tipo)
  const comandos = useComandosDeCategoria(tipo)
  const aoRecusar = useAoRecusarDoModulo(DO_TIPO[tipo].acoes)
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const { tema } = useMarca()
  const [nome, definirNome] = useState('')
  const [editando, definirEditando] = useState<{ id: string; nome: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.simples
  const doTipo = textos.tipos[tipo]
  const cartao = [estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]
  const errosDoNome = (formulario: string) => (origem === formulario ? errosPorCampo(erro).nome : undefined)

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    void enviar(comando, chavesAoMudarCategoria(tipo))
  }

  const criar = () =>
    executar(NOVA, async () => {
      await comandos.criar(nome)
      definirNome('')
    })

  const salvar = ({ id, nome: novoNome }: { id: string; nome: string }) =>
    executar(id, async () => {
      await comandos.editar(id, novoNome)
      definirEditando(null)
    })

  const renomear = (id: string, atual: string) => {
    definirOrigem(null)
    definirEditando({ id, nome: atual })
  }

  const desativar = (id: string, atual: string) =>
    confirmar(textos.desativar, doTipo.confirmarDesativar(atual), () =>
      executar(null, async () => {
        await comandos.desativar(id)
      }),
    )

  const reativar = (id: string) =>
    executar(null, async () => {
      await comandos.reativar(id)
    })

  return (
    <Tela>
      <TopoComVoltar titulo={doTipo.titulo} testID={`${DO_TIPO[tipo].testID}-voltar`} semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro !== null && (
        <Texto variante="erro" style={estilos.erro} accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <View style={cartao}>
          <Texto variante="titulo" accessibilityRole="header">
            {doTipo.nova}
          </Texto>
          <Campo
            rotulo={textos.novaCategoria}
            valor={nome}
            aoMudar={definirNome}
            maxLength={MAXIMO_DO_NOME}
            erros={errosDoNome(NOVA)}
          />
          <Botao
            rotulo={textos.criar}
            aoTocar={criar}
            desabilitado={bloqueado}
            testID={`${DO_TIPO[tipo].testID}-criar`}
          />
        </View>
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data?.length === 0 && <Texto>{doTipo.nenhuma}</Texto>}
        {lista.data?.map((categoria) => (
          <View key={categoria.id} testID={`categoria-${categoria.id}`} style={cartao}>
            <Texto variante="forte">{categoria.nome}</Texto>
            {!categoria.ativa && <Selo texto={textos.inativa} tom="neutro" />}
            {editando?.id === categoria.id ? (
              <>
                <Campo
                  rotulo={textos.novoNome}
                  valor={editando.nome}
                  aoMudar={(valor) => definirEditando({ id: categoria.id, nome: valor })}
                  maxLength={MAXIMO_DO_NOME}
                  erros={errosDoNome(categoria.id)}
                />
                <Botao rotulo={textos.salvar} aoTocar={() => salvar(editando)} desabilitado={bloqueado} />
                <Botao
                  rotulo={TEXTOS.cancelar}
                  variante="secundario"
                  aoTocar={() => definirEditando(null)}
                />
              </>
            ) : (
              categoria.acoes.includes('editar') && (
                <Botao
                  rotulo={textos.renomear}
                  variante="secundario"
                  aoTocar={() => renomear(categoria.id, categoria.nome)}
                  testID={`categoria-renomear-${categoria.id}`}
                />
              )
            )}
            {categoria.acoes.includes('desativar') && (
              <Botao
                rotulo={textos.desativar}
                variante="secundario"
                aoTocar={() => desativar(categoria.id, categoria.nome)}
                desabilitado={bloqueado}
                testID={`categoria-desativar-${categoria.id}`}
              />
            )}
            {categoria.acoes.includes('reativar') && (
              <Botao
                rotulo={textos.reativar}
                variante="secundario"
                aoTocar={() => reativar(categoria.id)}
                desabilitado={bloqueado}
                testID={`categoria-reativar-${categoria.id}`}
              />
            )}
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
