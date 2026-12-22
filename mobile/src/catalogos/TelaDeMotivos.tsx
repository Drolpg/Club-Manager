import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { CHAVE_DAS_ACOES_GERAIS } from '@/aprovacoes/acoesGerais'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Selo, SeletorDeOpcao, Tela, Texto } from '@/ui'

import { CHAVES_AO_MUDAR_MOTIVO, useComandosDeMotivo } from './comandos'
import { useAoRecusarDoModulo, useTiposDeDecisao, useTodosOsMotivos } from './consultas'

const MAXIMO_DO_TEXTO = 200
const NOVO = 'novo'

/** "Motivos de decisão" (RF-169), sobre as abas, aberta de "Mais": os botões são os que a API traz. */
export function TelaDeMotivos() {
  const tipos = useTiposDeDecisao()
  const motivos = useTodosOsMotivos()
  const comandos = useComandosDeMotivo()
  const aoRecusar = useAoRecusarDoModulo(CHAVE_DAS_ACOES_GERAIS)
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const { tema } = useMarca()
  const [tipo, definirTipo] = useState('')
  const [texto, definirTexto] = useState('')
  const [editando, definirEditando] = useState<{ id: string; texto: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.motivos
  const cartao = [estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]
  const errosDoTexto = (formulario: string) =>
    origem === formulario ? errosPorCampo(erro).texto : undefined
  const falha = tipos.error ?? motivos.error

  useEffect(() => aoRecusar(falha), [aoRecusar, falha])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    void enviar(comando, CHAVES_AO_MUDAR_MOTIVO)
  }

  const criar = () =>
    executar(NOVO, async () => {
      await comandos.criar(tipo, texto)
      definirTexto('')
    })

  const salvar = ({ id, texto: novoTexto }: { id: string; texto: string }) =>
    executar(id, async () => {
      await comandos.editar(id, novoTexto)
      definirEditando(null)
    })

  const editar = (id: string, atual: string) => {
    definirOrigem(null)
    definirEditando({ id, texto: atual })
  }

  const desativar = (id: string) =>
    confirmar(textos.desativar, textos.confirmarDesativar, () =>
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
      <TopoComVoltar titulo={textos.titulo} testID="motivos-voltar" semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro !== null && (
        <Texto variante="erro" style={estilos.erro} accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <View style={cartao}>
          <SeletorDeOpcao
            rotulo={textos.tipo}
            semEscolha={textos.escolhaOTipo}
            opcoes={(tipos.data ?? []).map(({ codigo, nome }) => ({ valor: codigo, nome }))}
            valor={tipo}
            aoEscolher={definirTipo}
          />
          <Campo
            rotulo={textos.novo}
            valor={texto}
            aoMudar={definirTexto}
            maxLength={MAXIMO_DO_TEXTO}
            erros={errosDoTexto(NOVO)}
          />
          <Botao
            rotulo={textos.criar}
            aoTocar={criar}
            desabilitado={bloqueado || tipo === ''}
            testID="motivos-criar"
          />
        </View>
        {(tipos.isLoading || motivos.isLoading) && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {falha !== null && (
          <FalhaDaArea
            erro={falha}
            aoTentar={() => {
              void tipos.refetch()
              void motivos.refetch()
            }}
          />
        )}
        {motivos.data &&
          tipos.data?.map(({ codigo, nome }) => {
            const doTipo = motivos.data.filter((motivo) => motivo.tipo_de_decisao === codigo)
            return (
              <View key={codigo} testID={`tipo-${codigo}`} style={estilos.secao}>
                <Texto variante="titulo" accessibilityRole="header">
                  {nome}
                </Texto>
                {doTipo.length === 0 && <Texto>{textos.nenhum}</Texto>}
                {doTipo.map((motivo) => (
                  <View key={motivo.id} testID={`motivo-${motivo.id}`} style={cartao}>
                    <Texto variante="forte">{motivo.texto}</Texto>
                    {!motivo.ativo && <Selo texto={textos.inativo} tom="neutro" />}
                    {editando?.id === motivo.id ? (
                      <>
                        <Campo
                          rotulo={textos.textoDoMotivo}
                          valor={editando.texto}
                          aoMudar={(valor) => definirEditando({ id: motivo.id, texto: valor })}
                          maxLength={MAXIMO_DO_TEXTO}
                          erros={errosDoTexto(motivo.id)}
                        />
                        <Botao
                          rotulo={textos.salvar}
                          aoTocar={() => salvar(editando)}
                          desabilitado={bloqueado}
                        />
                        <Botao
                          rotulo={TEXTOS.cancelar}
                          variante="secundario"
                          aoTocar={() => definirEditando(null)}
                        />
                      </>
                    ) : (
                      motivo.acoes.includes('editar') && (
                        <Botao
                          rotulo={textos.editar}
                          variante="secundario"
                          aoTocar={() => editar(motivo.id, motivo.texto)}
                          testID={`motivo-editar-${motivo.id}`}
                        />
                      )
                    )}
                    {motivo.acoes.includes('desativar') && (
                      <Botao
                        rotulo={textos.desativar}
                        variante="secundario"
                        aoTocar={() => desativar(motivo.id)}
                        desabilitado={bloqueado}
                        testID={`motivo-desativar-${motivo.id}`}
                      />
                    )}
                    {motivo.acoes.includes('reativar') && (
                      <Botao
                        rotulo={textos.reativar}
                        variante="secundario"
                        aoTocar={() => reativar(motivo.id)}
                        desabilitado={bloqueado}
                        testID={`motivo-reativar-${motivo.id}`}
                      />
                    )}
                  </View>
                ))}
              </View>
            )
          })}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({
  erro: { paddingHorizontal: 24, paddingTop: 12 },
  conteudo: { padding: 24, gap: 24 },
  secao: { gap: 12 },
  cartao: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
})
