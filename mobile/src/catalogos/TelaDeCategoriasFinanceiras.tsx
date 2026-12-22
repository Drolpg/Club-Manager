import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { CHAVE_DAS_ACOES_DO_FINANCEIRO } from '@/financeiro/acoesGerais'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Selo, Tela, Texto } from '@/ui'

import {
  CHAVES_AO_MUDAR_CATEGORIA_FINANCEIRA,
  useComandosDeCategoriaFinanceira,
  type Natureza,
} from './comandos'
import { useAoRecusarDoModulo, useTodasAsCategoriasFinanceiras } from './consultas'

const MAXIMO_DO_NOME = 80
const NOVA = 'nova'
const NATUREZAS: readonly Natureza[] = ['ENTRADA', 'SAIDA']

/** "Categorias financeiras" (RF-169), sobre as abas, aberta de "Mais": os botões são os que a API traz. */
export function TelaDeCategoriasFinanceiras() {
  const lista = useTodasAsCategoriasFinanceiras()
  const comandos = useComandosDeCategoriaFinanceira()
  const aoRecusar = useAoRecusarDoModulo(CHAVE_DAS_ACOES_DO_FINANCEIRO)
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const { tema } = useMarca()
  const [nome, definirNome] = useState('')
  const [natureza, definirNatureza] = useState<Natureza>('ENTRADA')
  const [editando, definirEditando] = useState<{ id: string; nome: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.financeiras
  const cartao = [estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]
  const errosDoNome = (formulario: string) => (origem === formulario ? errosPorCampo(erro).nome : undefined)

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    void enviar(comando, CHAVES_AO_MUDAR_CATEGORIA_FINANCEIRA)
  }

  const criar = () =>
    executar(NOVA, async () => {
      await comandos.criar(nome, natureza)
      definirNome('')
    })

  const salvar = ({ id, nome: novoNome }: { id: string; nome: string }) =>
    executar(id, async () => {
      await comandos.renomear(id, novoNome)
      definirEditando(null)
    })

  const renomear = (id: string, atual: string) => {
    definirOrigem(null)
    definirEditando({ id, nome: atual })
  }

  const desativar = (id: string, atual: string) =>
    confirmar(textos.desativar, textos.confirmarDesativar(atual), () =>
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
      <TopoComVoltar titulo={textos.titulo} testID="categorias-financeiras-voltar" semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro !== null && (
        <Texto variante="erro" style={estilos.erro} accessibilityRole="alert">
          {mensagemDoErro(erro, { CATEGORIA_JA_EXISTE: textos.repetida })}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <View style={cartao}>
          <Texto variante="titulo" accessibilityRole="header">
            {textos.nova}
          </Texto>
          <Campo
            rotulo={textos.nome}
            valor={nome}
            aoMudar={definirNome}
            maxLength={MAXIMO_DO_NOME}
            erros={errosDoNome(NOVA)}
          />
          <Texto variante="forte">{textos.natureza}</Texto>
          {NATUREZAS.map((opcao) => (
            <ItemDeEscolha
              key={opcao}
              rotulo={textos.naturezas[opcao]}
              escolhido={opcao === natureza}
              aoEscolher={() => definirNatureza(opcao)}
            />
          ))}
          <Botao
            rotulo={textos.criar}
            aoTocar={criar}
            desabilitado={bloqueado}
            testID="categorias-financeiras-criar"
          />
        </View>
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data?.length === 0 && <Texto>{textos.nenhuma}</Texto>}
        {lista.data?.map((categoria) => (
          <View key={categoria.id} testID={`categoria-${categoria.id}`} style={cartao}>
            <Texto variante="forte">{categoria.nome}</Texto>
            <Texto variante="suave">{textos.naturezas[categoria.natureza as Natureza]}</Texto>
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
              categoria.acoes.includes('renomear') && (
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
