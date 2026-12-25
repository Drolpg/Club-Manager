import { useEffect, useState } from 'react'

import { confirmar, useEnvio } from '@/administracao/envio'
import {
  EdicaoDaLinha,
  ItensDaGestao,
  LinhaDaGestao,
  TelaDeGestao,
} from '@/administracao/gestao'
import { CHAVE_DAS_ACOES_DO_FINANCEIRO } from '@/financeiro/acoesGerais'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Secao, Texto } from '@/ui'

import {
  CHAVES_AO_MUDAR_CATEGORIA_FINANCEIRA,
  useComandosDeCategoriaFinanceira,
  type Natureza,
} from './comandos'
import { useAoRecusarDoModulo, useTodasAsCategoriasFinanceiras } from './consultas'

const MAXIMO_DO_NOME = 80
const NOVA = 'nova'
const NATUREZAS: readonly Natureza[] = ['ENTRADA', 'SAIDA']

/** "Categorias financeiras" (RF-169), aberta de "Mais": os botões são os que a API traz. */
export function TelaDeCategoriasFinanceiras() {
  const lista = useTodasAsCategoriasFinanceiras()
  const comandos = useComandosDeCategoriaFinanceira()
  const aoRecusar = useAoRecusarDoModulo(CHAVE_DAS_ACOES_DO_FINANCEIRO)
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const [cadastrou, definirCadastrou] = useState(false)
  const [nome, definirNome] = useState('')
  const [natureza, definirNatureza] = useState<Natureza>('ENTRADA')
  const [editando, definirEditando] = useState<{ id: string; nome: string } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.financeiras
  const errosDoNome = (formulario: string) => (origem === formulario ? errosPorCampo(erro).nome : undefined)

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    definirCadastrou(false)
    void enviar(comando, CHAVES_AO_MUDAR_CATEGORIA_FINANCEIRA)
  }

  const criar = () =>
    executar(NOVA, async () => {
      await comandos.criar(nome, natureza)
      definirNome('')
      definirCadastrou(true)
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
    <TelaDeGestao
      titulo={textos.titulo}
      testIDDeVoltar="categorias-financeiras-voltar"
      erro={erro === null ? null : mensagemDoErro(erro, { CATEGORIA_JA_EXISTE: textos.repetida })}
      aviso={cadastrou ? TEXTOS.itemNaLista : null}
    >
      <Secao titulo={textos.nova}>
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
      </Secao>
      <ItensDaGestao
        consulta={lista}
        vazio={textos.nenhuma}
        desenhar={(categoria) => {
          const aberta = editando?.id === categoria.id ? editando : null
          return (
            <LinhaDaGestao
              key={categoria.id}
              testID={`categoria-${categoria.id}`}
              icone="pricetag-outline"
              titulo={categoria.nome}
              detalhes={[textos.naturezas[categoria.natureza as Natureza]]}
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
                      aoMudar={(valor) => definirEditando({ id: categoria.id, nome: valor })}
                      maxLength={MAXIMO_DO_NOME}
                      erros={errosDoNome(categoria.id)}
                    />
                  </EdicaoDaLinha>
                )
              }
              acoes={[
                {
                  rotulo: textos.renomear,
                  visivel: !aberta && categoria.acoes.includes('renomear'),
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
