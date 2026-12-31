import { useEffect, useState } from 'react'

import { confirmar, useEnvio } from '@/administracao/envio'
import { EdicaoDaLinha, LinhaDaGestao, ListaDaGestao } from '@/administracao/gestao'
import { useRascunhoDaGestao } from '@/administracao/rascunho'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, Cartao } from '@/ui'

import { useAoRecusarDePermissoes } from './acoesGerais'
import { chavesAoMudarItem, useComandosDeItem, useItens, type Item, type TipoDeItem } from './cargosESetores'

const MAXIMO_DO_NOME = 60
const NOVO = 'novo'
const ICONES = { cargos: 'briefcase-outline', setores: 'business-outline' } as const

/** "Cargos" e "Setores" (RF-169), abertas de "Mais": os botões são os que a API traz. */
export function TelaDeItens({ tipo }: { tipo: TipoDeItem }) {
  const lista = useItens(tipo)
  const comandos = useComandosDeItem(tipo)
  const aoRecusar = useAoRecusarDePermissoes()
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [nome, definirNome] = useState('')
  const [editando, definirEditando] = useState<{ id: string; nome: string; atual: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.permissoes
  const doTipo = textos.itens[tipo]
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
    void enviar(comando, chavesAoMudarItem(tipo))
  }

  const criar = () =>
    executar(NOVO, async () => {
      await comandos.criar(nome)
      definirNome('')
      definirAviso(TEXTOS.itemNaLista)
    })

  const salvar = ({ id, nome: novoNome }: { id: string; nome: string }) =>
    executar(id, async () => {
      await comandos.renomear(id, novoNome)
      definirEditando(null)
      definirAviso(TEXTOS.alteracaoSalva)
    })

  const alterarSituacao = (item: Item, acao: 'desativar' | 'reativar') => {
    const { rotulo, confirmacao } = textos.situacaoDoItem[acao]
    confirmar(rotulo, confirmacao(doTipo.item, item.nome), () =>
      executar(null, async () => {
        await comandos[acao](item.id)
        definirAviso(TEXTOS.alteracaoSalva)
      }),
    )
  }

  return (
    <ListaDaGestao
      titulo={doTipo.titulo}
      testIDDeVoltar={`${tipo}-voltar`}
      erro={erro === null ? null : mensagemDoErro(erro)}
      aviso={aviso}
      consulta={lista}
      chave={(item) => item.id}
      vazio={doTipo.nenhum}
      comCampos
      desenhar={(item) => {
        const aberta = editando?.id === item.id ? editando : null
        return (
          <LinhaDaGestao
            testID={`item-${item.id}`}
            icone={ICONES[tipo]}
            titulo={item.nome}
            selos={[
              { texto: item.ativo ? textos.ativo : textos.inativo, tom: item.ativo ? 'ok' : 'neutro' },
            ]}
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
                    erros={errosDoNome(item.id)}
                  />
                </EdicaoDaLinha>
              )
            }
            acoes={[
              {
                rotulo: textos.renomear,
                visivel: !aberta && item.acoes.includes('renomear'),
                aoTocar: () =>
                  abrirOutra(() => {
                    definirOrigem(null)
                    definirEditando({ id: item.id, nome: item.nome, atual: item.nome })
                  }),
                testID: `item-renomear-${item.id}`,
              },
              ...(['desativar', 'reativar'] as const).map((acao) => ({
                rotulo: textos.situacaoDoItem[acao].rotulo,
                visivel: item.acoes.includes(acao),
                aoTocar: () => alterarSituacao(item, acao),
                perigo: acao === 'desativar',
                desabilitado: bloqueado,
                testID: `item-${acao}-${item.id}`,
              })),
            ]}
          />
        )
      }}
    >
      <Cartao>
        <Campo
          rotulo={doTipo.novo}
          valor={nome}
          aoMudar={definirNome}
          maxLength={MAXIMO_DO_NOME}
          erros={errosDoNome(NOVO)}
        />
        <Botao rotulo={textos.criar} aoTocar={criar} desabilitado={bloqueado} testID={`${tipo}-criar`} />
      </Cartao>
    </ListaDaGestao>
  )
}
