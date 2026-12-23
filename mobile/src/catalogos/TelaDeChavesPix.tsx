import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import type { components } from '@/api/esquema'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { CHAVE_DAS_ACOES_DO_FINANCEIRO } from '@/financeiro/acoesGerais'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, ItemDeEscolha, Selo, Tela, Texto } from '@/ui'

import { CamposDeChavePix } from './CamposDeChavePix'
import {
  CHAVES_AO_MUDAR_CHAVE_PIX,
  useComandosDeChavePix,
  type DadosDaChavePix,
  type TipoDeChavePix,
} from './comandos'
import { useAoRecusarDoModulo, useTodasAsChavesPix } from './consultas'

const NOVA = 'nova'
const EM_BRANCO: DadosDaChavePix = { tipo: 'EMAIL', chave: '', nome_recebedor: '', cidade: '' }

type ChavePix = components['schemas']['ChavePix']

/** "Chaves Pix" (RF-169), sobre as abas, aberta de "Mais": os botões são os que a API traz. */
export function TelaDeChavesPix() {
  const lista = useTodasAsChavesPix()
  const comandos = useComandosDeChavePix()
  const aoRecusar = useAoRecusarDoModulo(CHAVE_DAS_ACOES_DO_FINANCEIRO)
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const { tema } = useMarca()
  const [nova, definirNova] = useState<DadosDaChavePix>(EM_BRANCO)
  const [padrao, definirPadrao] = useState(false)
  const [editando, definirEditando] = useState<{ id: string; dados: DadosDaChavePix } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.pix
  const cartao = [estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.borda }]
  const errosDe = (formulario: string) => (origem === formulario ? errosPorCampo(erro) : {})

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    void enviar(comando, CHAVES_AO_MUDAR_CHAVE_PIX)
  }

  const enviarCadastro = () =>
    executar(NOVA, async () => {
      await comandos.cadastrar(nova, padrao)
      // Como no site: o recebedor e a cidade ficam para a próxima chave.
      definirNova((atual) => ({ ...atual, chave: '' }))
      definirPadrao(false)
    })

  // Muda para onde vai o dinheiro das próximas cobranças: todo cadastro, porque a chave pode ser escolhida
  // depois numa cobrança ou recorrência, e toda edição e reativação (ADR-027).
  const cadastrar = () =>
    confirmar(
      textos.cadastrar,
      padrao ? textos.confirmarCadastrarPadrao : textos.confirmarCadastrar,
      enviarCadastro,
    )

  const salvar = ({ id, dados }: { id: string; dados: DadosDaChavePix }) =>
    confirmar(textos.tituloAoSalvar, textos.confirmarSalvar, () =>
      executar(id, async () => {
        await comandos.editar(id, dados)
        definirEditando(null)
      }),
    )

  const editar = ({ id, tipo, chave, nome_recebedor, cidade }: ChavePix) => {
    definirOrigem(null)
    definirEditando({ id, dados: { tipo: tipo as TipoDeChavePix, chave, nome_recebedor, cidade } })
  }

  const confirmarEExecutar = (titulo: string, texto: string, comando: () => Promise<unknown>) =>
    confirmar(titulo, texto, () =>
      executar(null, async () => {
        await comando()
      }),
    )

  return (
    <Tela>
      <TopoComVoltar titulo={textos.titulo} testID="chaves-pix-voltar" semHistorico="/mais" />
      {/* Fora da rolagem: a recusa de uma ação no fim da lista continua à vista. */}
      {erro !== null && (
        <Texto variante="erro" style={estilos.erro} accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <View style={cartao}>
          <Texto variante="titulo" accessibilityRole="header">
            {textos.nova}
          </Texto>
          <CamposDeChavePix dados={nova} aoMudar={definirNova} erros={errosDe(NOVA)} />
          <ItemDeEscolha
            papel="checkbox"
            rotulo={textos.definirPadrao}
            escolhido={padrao}
            aoEscolher={() => definirPadrao(!padrao)}
          />
          <Botao
            rotulo={textos.cadastrar}
            aoTocar={cadastrar}
            desabilitado={bloqueado}
            testID="chaves-pix-cadastrar"
          />
        </View>
        {lista.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
        {lista.isError && <FalhaDaArea erro={lista.error} aoTentar={() => void lista.refetch()} />}
        {lista.data?.length === 0 && <Texto>{textos.nenhuma}</Texto>}
        {lista.data?.map((chave) => (
          <View key={chave.id} testID={`chave-pix-${chave.id}`} style={cartao}>
            <Texto variante="forte">
              {textos.linha(
                textos.tipos[chave.tipo] ?? chave.tipo,
                chave.chave,
                chave.nome_recebedor,
                chave.cidade,
              )}
            </Texto>
            {chave.padrao && <Selo texto={textos.padrao} tom="ok" />}
            {!chave.ativa && <Selo texto={textos.inativa} tom="neutro" />}
            {editando?.id === chave.id ? (
              <>
                <CamposDeChavePix
                  dados={editando.dados}
                  aoMudar={(dados) => definirEditando({ id: chave.id, dados })}
                  erros={errosDe(chave.id)}
                />
                <Botao rotulo={textos.salvar} aoTocar={() => salvar(editando)} desabilitado={bloqueado} />
                <Botao
                  rotulo={TEXTOS.cancelar}
                  variante="secundario"
                  aoTocar={() => definirEditando(null)}
                />
              </>
            ) : (
              chave.acoes.includes('editar') && (
                <Botao
                  rotulo={textos.editar}
                  variante="secundario"
                  aoTocar={() => editar(chave)}
                  testID={`chave-pix-editar-${chave.id}`}
                />
              )
            )}
            {chave.acoes.includes('marcar_padrao') && (
              <Botao
                rotulo={textos.marcarPadrao}
                variante="secundario"
                aoTocar={() =>
                  confirmarEExecutar(textos.marcarPadrao, textos.confirmarMarcarPadrao, () =>
                    comandos.marcarPadrao(chave.id),
                  )
                }
                desabilitado={bloqueado}
                testID={`chave-pix-marcar-padrao-${chave.id}`}
              />
            )}
            {chave.acoes.includes('desativar') && (
              <Botao
                rotulo={textos.desativar}
                variante="secundario"
                aoTocar={() =>
                  confirmarEExecutar(
                    textos.desativar,
                    chave.padrao ? textos.confirmarDesativarPadrao : textos.confirmarDesativar,
                    () => comandos.desativar(chave.id),
                  )
                }
                desabilitado={bloqueado}
                testID={`chave-pix-desativar-${chave.id}`}
              />
            )}
            {chave.acoes.includes('reativar') && (
              <Botao
                rotulo={textos.reativar}
                variante="secundario"
                aoTocar={() =>
                  confirmarEExecutar(textos.reativar, textos.confirmarReativar, () =>
                    comandos.reativar(chave.id),
                  )
                }
                desabilitado={bloqueado}
                testID={`chave-pix-reativar-${chave.id}`}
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
