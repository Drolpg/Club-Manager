import { useEffect, useState } from 'react'

import { confirmar, useEnvio } from '@/administracao/envio'
import {
  EdicaoDaLinha,
  ItensDaGestao,
  LinhaDaGestao,
  TelaDeGestao,
} from '@/administracao/gestao'
import { useRascunhoDaGestao } from '@/administracao/rascunho'
import type { components } from '@/api/esquema'
import { CHAVE_DAS_ACOES_DO_FINANCEIRO } from '@/financeiro/acoesGerais'
import { mudou } from '@/envio/descarte'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, ComInformacao, ItemDeEscolha, Secao } from '@/ui'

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

/** "Chaves Pix" (RF-169), aberta de "Mais": os botões são os que a API traz. */
export function TelaDeChavesPix() {
  const lista = useTodasAsChavesPix()
  const comandos = useComandosDeChavePix()
  const aoRecusar = useAoRecusarDoModulo(CHAVE_DAS_ACOES_DO_FINANCEIRO)
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [nova, definirNova] = useState<DadosDaChavePix>(EM_BRANCO)
  // O recebedor e a cidade que ficam da chave anterior não são nada a perder.
  const [partida, definirPartida] = useState<DadosDaChavePix>(EM_BRANCO)
  const [padrao, definirPadrao] = useState(false)
  const [editando, definirEditando] = useState<{
    id: string
    dados: DadosDaChavePix
    atuais: DadosDaChavePix
  } | null>(null)
  // De qual formulário saiu o último pedido: é nele que o erro do campo aparece.
  const [origem, definirOrigem] = useState<string | null>(null)
  const textos = TEXTOS.catalogos.pix
  const errosDe = (formulario: string) => (origem === formulario ? errosPorCampo(erro) : {})

  const abrirOutra = useRascunhoDaGestao({
    novo: padrao || mudou(nova, partida),
    edicao: editando !== null && mudou(editando.dados, editando.atuais),
    ocupado,
  })

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (formulario: string | null, comando: () => Promise<void>) => {
    definirOrigem(formulario)
    definirAviso(null)
    void enviar(comando, CHAVES_AO_MUDAR_CHAVE_PIX)
  }

  const enviarCadastro = () =>
    executar(NOVA, async () => {
      await comandos.cadastrar(nova, padrao)
      // Como no site: o recebedor e a cidade ficam para a próxima chave.
      definirNova((atual) => ({ ...atual, chave: '' }))
      definirPartida({ ...nova, chave: '' })
      definirPadrao(false)
      definirAviso(TEXTOS.itemNaLista)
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
        definirAviso(TEXTOS.alteracaoSalva)
      }),
    )

  const editar = ({ id, tipo, chave, nome_recebedor, cidade }: ChavePix) =>
    abrirOutra(() => {
      const dados = { tipo: tipo as TipoDeChavePix, chave, nome_recebedor, cidade }
      definirOrigem(null)
      definirEditando({ id, dados, atuais: dados })
    })

  const confirmarEExecutar = (titulo: string, texto: string, comando: () => Promise<unknown>) =>
    confirmar(titulo, texto, () =>
      executar(null, async () => {
        await comando()
        definirAviso(TEXTOS.alteracaoSalva)
      }),
    )

  const selosDe = ({ padrao: ehPadrao, ativa }: ChavePix) => [
    ...(ehPadrao ? [{ texto: textos.padrao, tom: 'ok' } as const] : []),
    ...(ativa ? [] : [{ texto: textos.inativa, tom: 'neutro' } as const]),
  ]

  return (
    <TelaDeGestao
      titulo={textos.titulo}
      testIDDeVoltar="chaves-pix-voltar"
      erro={erro === null ? null : mensagemDoErro(erro)}
      aviso={aviso}
    >
      <Secao titulo={textos.nova}>
        <CamposDeChavePix dados={nova} aoMudar={definirNova} erros={errosDe(NOVA)} />
        <ComInformacao informacao={TEXTOS.explicacoes.campos.chavePadrao} linhaInteira>
          <ItemDeEscolha
            papel="checkbox"
            rotulo={textos.definirPadrao}
            escolhido={padrao}
            aoEscolher={() => definirPadrao(!padrao)}
          />
        </ComInformacao>
        <Botao
          rotulo={textos.cadastrar}
          aoTocar={cadastrar}
          desabilitado={bloqueado}
          testID="chaves-pix-cadastrar"
        />
      </Secao>
      <ItensDaGestao
        consulta={lista}
        vazio={textos.nenhuma}
        desenhar={(chave) => {
          const aberta = editando?.id === chave.id ? editando : null
          const { tipo, nome_recebedor: recebedor, cidade } = chave
          return (
            <LinhaDaGestao
              key={chave.id}
              testID={`chave-pix-${chave.id}`}
              icone="key-outline"
              titulo={textos.linha(textos.tipos[tipo] ?? tipo, chave.chave, recebedor, cidade)}
              selos={selosDe(chave)}
              edicao={
                aberta && (
                  <EdicaoDaLinha
                    rotulo={textos.salvar}
                    aoSalvar={() => salvar(aberta)}
                    aoCancelar={() => definirEditando(null)}
                    desabilitado={bloqueado}
                  >
                    <CamposDeChavePix
                      dados={aberta.dados}
                      aoMudar={(dados) => definirEditando({ ...aberta, dados })}
                      erros={errosDe(chave.id)}
                    />
                  </EdicaoDaLinha>
                )
              }
              acoes={[
                {
                  rotulo: textos.editar,
                  visivel: !aberta && chave.acoes.includes('editar'),
                  aoTocar: () => editar(chave),
                  testID: `chave-pix-editar-${chave.id}`,
                },
                {
                  rotulo: textos.marcarPadrao,
                  visivel: chave.acoes.includes('marcar_padrao'),
                  aoTocar: () =>
                    confirmarEExecutar(textos.marcarPadrao, textos.confirmarMarcarPadrao, () =>
                      comandos.marcarPadrao(chave.id),
                    ),
                  desabilitado: bloqueado,
                  testID: `chave-pix-marcar-padrao-${chave.id}`,
                },
                {
                  rotulo: textos.desativar,
                  visivel: chave.acoes.includes('desativar'),
                  aoTocar: () =>
                    confirmarEExecutar(
                      textos.desativar,
                      chave.padrao ? textos.confirmarDesativarPadrao : textos.confirmarDesativar,
                      () => comandos.desativar(chave.id),
                    ),
                  perigo: true,
                  desabilitado: bloqueado,
                  testID: `chave-pix-desativar-${chave.id}`,
                },
                {
                  rotulo: textos.reativar,
                  visivel: chave.acoes.includes('reativar'),
                  aoTocar: () =>
                    confirmarEExecutar(textos.reativar, textos.confirmarReativar, () =>
                      comandos.reativar(chave.id),
                    ),
                  desabilitado: bloqueado,
                  testID: `chave-pix-reativar-${chave.id}`,
                },
              ]}
            />
          )
        }}
      />
    </TelaDeGestao>
  )
}
