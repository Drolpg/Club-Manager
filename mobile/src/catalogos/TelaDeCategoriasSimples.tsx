import { useEffect, useState } from 'react'

import { confirmar, useEnvio } from '@/administracao/envio'
import {
  EdicaoDaLinha,
  ItensDaGestao,
  LinhaDaGestao,
  TelaDeGestao,
} from '@/administracao/gestao'
import { useRascunhoDaGestao } from '@/administracao/rascunho'
import { CHAVE_DAS_ACOES_DA_COMUNICACAO } from '@/documentos/acoesGerais'
import { CHAVE_DAS_ACOES_DE_EVENTOS } from '@/eventos/acoesGerais'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Secao } from '@/ui'

import { chavesAoMudarCategoria, useComandosDeCategoria } from './comandos'
import { useAoRecusarDoModulo, useTodasAsCategorias, type TipoDeCategoria } from './consultas'

const MAXIMO_DO_NOME = 60
const NOVA = 'nova'

const DO_TIPO = {
  eventos: {
    acoes: CHAVE_DAS_ACOES_DE_EVENTOS,
    testID: 'categorias-de-evento',
    icone: 'calendar-outline',
  },
  documentos: {
    acoes: CHAVE_DAS_ACOES_DA_COMUNICACAO,
    testID: 'categorias-de-documento',
    icone: 'document-outline',
  },
} as const

/** "Categorias de evento" e "Categorias de documento" (RF-169): os botões são os que a API traz. */
export function TelaDeCategoriasSimples({ tipo }: { tipo: TipoDeCategoria }) {
  const lista = useTodasAsCategorias(tipo)
  const comandos = useComandosDeCategoria(tipo)
  const aoRecusar = useAoRecusarDoModulo(DO_TIPO[tipo].acoes)
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [nome, definirNome] = useState('')
  const [editando, definirEditando] = useState<{ id: string; nome: string; atual: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.simples
  const doTipo = textos.tipos[tipo]
  const errosDoNome = (formulario: string) => (origem === formulario ? errosPorCampo(erro).nome : undefined)

  const abrirOutra = useRascunhoDaGestao({
    novo: nome !== '',
    edicao: editando !== null && editando.nome !== editando.atual,
    ocupado,
  })

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    definirAviso(null)
    void enviar(comando, chavesAoMudarCategoria(tipo))
  }

  const criar = () =>
    executar(NOVA, async () => {
      await comandos.criar(nome)
      definirNome('')
      definirAviso(TEXTOS.itemNaLista)
    })

  const salvar = ({ id, nome: novoNome }: { id: string; nome: string }) =>
    executar(id, async () => {
      await comandos.editar(id, novoNome)
      definirEditando(null)
      definirAviso(TEXTOS.alteracaoSalva)
    })

  const renomear = (id: string, atual: string) =>
    abrirOutra(() => {
      definirOrigem(null)
      definirEditando({ id, nome: atual, atual })
    })

  const desativar = (id: string, atual: string) =>
    confirmar(textos.desativar, doTipo.confirmarDesativar(atual), () =>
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
      titulo={doTipo.titulo}
      testIDDeVoltar={`${DO_TIPO[tipo].testID}-voltar`}
      erro={erro === null ? null : mensagemDoErro(erro)}
      aviso={aviso}
    >
      <Secao titulo={doTipo.nova}>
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
      </Secao>
      <ItensDaGestao
        consulta={lista}
        vazio={doTipo.nenhuma}
        desenhar={(categoria) => {
          const aberta = editando?.id === categoria.id ? editando : null
          return (
            <LinhaDaGestao
              key={categoria.id}
              testID={`categoria-${categoria.id}`}
              icone={DO_TIPO[tipo].icone}
              titulo={categoria.nome}
              selos={categoria.ativa ? [] : [{ texto: textos.inativa, tom: 'neutro' }]}
              edicao={
                aberta && (
                  <EdicaoDaLinha
                    rotulo={textos.salvar}
                    aoSalvar={() => salvar(aberta)}
                    aoCancelar={() => definirEditando(null)}
                    desabilitado={bloqueado}
                  >
                    <Campo
                      rotulo={textos.novoNome}
                      valor={aberta.nome}
                      aoMudar={(valor) => definirEditando({ ...aberta, nome: valor })}
                      maxLength={MAXIMO_DO_NOME}
                      erros={errosDoNome(categoria.id)}
                    />
                  </EdicaoDaLinha>
                )
              }
              acoes={[
                {
                  rotulo: textos.renomear,
                  visivel: !aberta && categoria.acoes.includes('editar'),
                  aoTocar: () => renomear(categoria.id, categoria.nome),
                  testID: `categoria-renomear-${categoria.id}`,
                },
                {
                  rotulo: textos.desativar,
                  visivel: categoria.acoes.includes('desativar'),
                  aoTocar: () => desativar(categoria.id, categoria.nome),
                  perigo: true,
                  desabilitado: bloqueado,
                  testID: `categoria-desativar-${categoria.id}`,
                },
                {
                  rotulo: textos.reativar,
                  visivel: categoria.acoes.includes('reativar'),
                  aoTocar: () => reativar(categoria.id),
                  desabilitado: bloqueado,
                  testID: `categoria-reativar-${categoria.id}`,
                },
              ]}
            />
          )
        }}
      />
    </TelaDeGestao>
  )
}
