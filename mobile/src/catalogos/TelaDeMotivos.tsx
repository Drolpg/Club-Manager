import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import {
  EdicaoDaLinha,
  GrupoDaGestao,
  LinhaDaGestao,
  TelaDeGestao,
} from '@/administracao/gestao'
import { useRascunhoDaGestao } from '@/administracao/rascunho'
import { CHAVE_DAS_ACOES_GERAIS } from '@/aprovacoes/acoesGerais'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Cartao, ErrosDoCampo, FalhaDaLista, ListaCarregando, SeletorDeOpcao } from '@/ui'

import { CHAVES_AO_MUDAR_MOTIVO, useComandosDeMotivo } from './comandos'
import { useAoRecusarDoModulo, useTiposDeDecisao, useTodosOsMotivos } from './consultas'

const MAXIMO_DO_TEXTO = 200
const NOVO = 'novo'

/** "Motivos de decisão" (RF-169), aberta de "Mais": os botões são os que a API traz. */
export function TelaDeMotivos() {
  const tipos = useTiposDeDecisao()
  const motivos = useTodosOsMotivos()
  const comandos = useComandosDeMotivo()
  const aoRecusar = useAoRecusarDoModulo(CHAVE_DAS_ACOES_GERAIS)
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [tipo, definirTipo] = useState('')
  const [texto, definirTexto] = useState('')
  const [editando, definirEditando] = useState<{ id: string; texto: string; atual: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.motivos
  const errosDoTexto = (formulario: string) =>
    origem === formulario ? errosPorCampo(erro).texto : undefined
  const errosDoTipo = origem === NOVO ? errosPorCampo(erro).tipo_de_decisao : undefined
  const falha = tipos.error ?? motivos.error

  const abrirOutra = useRascunhoDaGestao({
    novo: texto !== '',
    edicao: editando !== null && editando.texto !== editando.atual,
    ocupado,
  })

  useEffect(() => aoRecusar(falha), [aoRecusar, falha])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    definirAviso(null)
    void enviar(comando, CHAVES_AO_MUDAR_MOTIVO)
  }

  const criar = () =>
    executar(NOVO, async () => {
      await comandos.criar(tipo, texto)
      definirTexto('')
      definirAviso(TEXTOS.itemNaLista)
    })

  const salvar = ({ id, texto: novoTexto }: { id: string; texto: string }) =>
    executar(id, async () => {
      await comandos.editar(id, novoTexto)
      definirEditando(null)
      definirAviso(TEXTOS.alteracaoSalva)
    })

  const editar = (id: string, atual: string) =>
    abrirOutra(() => {
      definirOrigem(null)
      definirEditando({ id, texto: atual, atual })
    })

  const desativar = (id: string) =>
    confirmar(textos.desativar, textos.confirmarDesativar, () =>
      executar(null, async () => {
        await comandos.desativar(id)
        definirAviso(TEXTOS.alteracaoSalva)
      }),
    )

  const reativar = (id: string) =>
    executar(null, async () => {
      await comandos.reativar(id)
      definirAviso(TEXTOS.alteracaoSalva)
    })

  return (
    <TelaDeGestao
      titulo={textos.titulo}
      testIDDeVoltar="motivos-voltar"
      erro={erro === null ? null : mensagemDoErro(erro)}
      aviso={aviso}
    >
      <Cartao>
        <SeletorDeOpcao
          rotulo={textos.tipo}
          semEscolha={textos.escolhaOTipo}
          opcoes={(tipos.data ?? []).map(({ codigo, nome }) => ({ valor: codigo, nome }))}
          valor={tipo}
          aoEscolher={definirTipo}
          comErro={Boolean(errosDoTipo?.length)}
        />
        <ErrosDoCampo erros={errosDoTipo} />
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
          desabilitado={bloqueado}
          testID="motivos-criar"
        />
      </Cartao>
      {falha === null && !(tipos.data && motivos.data) && <ListaCarregando />}
      {falha !== null && (
        <FalhaDaLista
          mensagem={mensagemDoErro(falha)}
          aoTentar={() => {
            void tipos.refetch()
            void motivos.refetch()
          }}
        />
      )}
      {motivos.data &&
        tipos.data?.map(({ codigo, nome }) => (
          <View key={codigo} testID={`tipo-${codigo}`}>
            <GrupoDaGestao
              titulo={nome}
              itens={motivos.data.filter((motivo) => motivo.tipo_de_decisao === codigo)}
              vazio={textos.nenhum}
              desenhar={(motivo) => {
                const aberta = editando?.id === motivo.id ? editando : null
                return (
                  <LinhaDaGestao
                    key={motivo.id}
                    testID={`motivo-${motivo.id}`}
                    icone="chatbubble-outline"
                    titulo={motivo.texto}
                    selos={motivo.ativo ? [] : [{ texto: textos.inativo, tom: 'neutro' }]}
                    edicao={
                      aberta && (
                        <EdicaoDaLinha
                          rotulo={textos.salvar}
                          aoSalvar={() => salvar(aberta)}
                          aoCancelar={() => definirEditando(null)}
                          desabilitado={bloqueado}
                        >
                          <Campo
                            rotulo={textos.textoDoMotivo}
                            valor={aberta.texto}
                            aoMudar={(valor) => definirEditando({ ...aberta, texto: valor })}
                            maxLength={MAXIMO_DO_TEXTO}
                            erros={errosDoTexto(motivo.id)}
                          />
                        </EdicaoDaLinha>
                      )
                    }
                    acoes={[
                      {
                        rotulo: textos.editar,
                        visivel: !aberta && motivo.acoes.includes('editar'),
                        aoTocar: () => editar(motivo.id, motivo.texto),
                        testID: `motivo-editar-${motivo.id}`,
                      },
                      {
                        rotulo: textos.desativar,
                        visivel: motivo.acoes.includes('desativar'),
                        aoTocar: () => desativar(motivo.id),
                        perigo: true,
                        desabilitado: bloqueado,
                        testID: `motivo-desativar-${motivo.id}`,
                      },
                      {
                        rotulo: textos.reativar,
                        visivel: motivo.acoes.includes('reativar'),
                        aoTocar: () => reativar(motivo.id),
                        desabilitado: bloqueado,
                        testID: `motivo-reativar-${motivo.id}`,
                      },
                    ]}
                  />
                )
              }}
            />
          </View>
        ))}
    </TelaDeGestao>
  )
}
