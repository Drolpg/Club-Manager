import { useEffect, useRef, useState, type ComponentRef } from 'react'
import type { ScrollView } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { ItensDaGestao, LinhaDaGestao, TelaDeGestao } from '@/administracao/gestao'
import { useRascunhoDaGestao } from '@/administracao/rascunho'
import { mudou } from '@/envio/descarte'
import { useAoRecusarDaMarca } from '@/marca/acoesGerais'
import { FormularioDoEstilo, type RascunhoDoEstilo } from '@/marca/FormularioDoEstilo'
import {
  CHAVES_AO_MUDAR_ESTILO,
  useComandosDaMarca,
  useEstilosDaGestao,
  type EstiloDaGestao,
} from '@/marca/gestao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { AmostraDeCor, Botao, GrupoDeBotoes, Secao, Texto } from '@/ui'

const textos = TEXTOS.estilos
const MAXIMO_EM_USO = 2
const NOVO: RascunhoDoEstilo = { nome: '', base: 'escuro', cor: '#6D28D9' }

interface Edicao {
  id: string
  atual: RascunhoDoEstilo
  rascunho: RascunhoDoEstilo
}

/** "Estilos do clube" (RF-187 a RF-189), aberta de "Marca". Um formulário só, no alto, cria e edita. */
export default function EstilosDoClube() {
  const lista = useEstilosDaGestao()
  const comandos = useComandosDaMarca()
  const aoRecusar = useAoRecusarDaMarca()
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const [aviso, definirAviso] = useState<string | null>(null)
  const [novo, definirNovo] = useState(NOVO)
  const [edicao, definirEdicao] = useState<Edicao | null>(null)
  // Só o erro do que saiu do formulário aparece nos campos dele.
  const [doFormulario, definirDoFormulario] = useState(false)

  const emUso = lista.data?.filter((estilo) => estilo.ativo).length ?? 0
  const cheio = emUso >= MAXIMO_EM_USO

  const abrirOutra = useRascunhoDaGestao({
    novo: !cheio && mudou(novo, NOVO),
    edicao: edicao !== null && mudou(edicao.rascunho, edicao.atual),
    ocupado,
  })

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const executar = (comando: () => Promise<unknown>, pronto: string, noFormulario = false) => {
    definirDoFormulario(noFormulario)
    definirAviso(null)
    void enviar(async () => {
      await comando()
      definirAviso(pronto)
    }, CHAVES_AO_MUDAR_ESTILO)
  }

  const criar = () =>
    executar(
      async () => {
        await comandos.criarEstilo(novo)
        definirNovo(NOVO)
      },
      textos.salvo,
      true,
    )

  const salvar = ({ id, rascunho }: Edicao) =>
    executar(
      async () => {
        await comandos.editarEstilo(id, rascunho)
        definirEdicao(null)
      },
      TEXTOS.alteracaoSalva,
      true,
    )

  const editar = ({ id, nome, base, cor }: EstiloDaGestao) =>
    abrirOutra(() => {
      const atual = { nome, base, cor }
      definirDoFormulario(false)
      definirEdicao({ id, atual, rascunho: atual })
      rolagem.current?.scrollTo({ y: 0, animated: false })
    })

  const desativar = ({ id, nome, base }: EstiloDaGestao) =>
    confirmar(textos.desativar, textos.confirmarDesativar(nome, TEXTOS.temas[base]), () =>
      executar(() => comandos.desativarEstilo(id), textos.desativadoNaLista),
    )

  const reativar = ({ id }: EstiloDaGestao) =>
    executar(() => comandos.reativarEstilo(id), textos.reativado)

  const erros = doFormulario ? errosPorCampo(erro) : {}

  return (
    <TelaDeGestao
      titulo={textos.titulo}
      testIDDeVoltar="estilos-voltar"
      erro={erro === null ? null : mensagemDoErro(erro)}
      aviso={aviso}
      rolagem={rolagem}
    >
      {lista.data && <Texto variante="suave">{textos.emUso(emUso, MAXIMO_EM_USO)}</Texto>}
      {cheio && <Texto>{textos.limite}</Texto>}
      {edicao ? (
        <Secao titulo={textos.editarTitulo}>
          <FormularioDoEstilo
            key={edicao.id}
            rascunho={edicao.rascunho}
            corInicial={edicao.atual.cor}
            aoMudar={(rascunho) => definirEdicao({ ...edicao, rascunho })}
            erros={erros}
            comFoco
          />
          <GrupoDeBotoes>
            <Botao
              rotulo={textos.salvarAlteracao}
              aoTocar={() => salvar(edicao)}
              desabilitado={bloqueado}
              testID="estilo-salvar"
            />
            <Botao
              rotulo={TEXTOS.cancelar}
              variante="secundario"
              aoTocar={() => definirEdicao(null)}
              testID="estilo-cancelar"
            />
          </GrupoDeBotoes>
        </Secao>
      ) : (
        lista.data &&
        !cheio && (
          <Secao titulo={textos.novo}>
            <FormularioDoEstilo
              rascunho={novo}
              corInicial={NOVO.cor}
              aoMudar={definirNovo}
              erros={erros}
              comFoco={false}
            />
            <Botao
              rotulo={textos.salvar}
              aoTocar={criar}
              desabilitado={bloqueado}
              testID="estilo-criar"
            />
          </Secao>
        )
      )}
      <ItensDaGestao
        consulta={lista}
        vazio={textos.nenhum}
        desenhar={(estilo) => (
          <LinhaDaGestao
            key={estilo.id}
            testID={`estilo-${estilo.id}`}
            icone="color-palette-outline"
            titulo={estilo.nome}
            detalhes={[textos.fundoDoItem(estilo.base)]}
            aoLado={<AmostraDeCor cor={estilo.cor} testID={`estilo-${estilo.id}-amostra`} />}
            selos={[
              estilo.ativo
                ? { texto: textos.ativo, tom: 'ok' }
                : { texto: textos.inativo, tom: 'neutro' },
            ]}
            acoes={[
              {
                rotulo: textos.editar,
                visivel: edicao?.id !== estilo.id,
                aoTocar: () => editar(estilo),
                testID: `estilo-editar-${estilo.id}`,
              },
              {
                rotulo: textos.desativar,
                visivel: estilo.ativo,
                aoTocar: () => desativar(estilo),
                perigo: true,
                desabilitado: bloqueado,
                testID: `estilo-desativar-${estilo.id}`,
              },
              {
                rotulo: textos.reativar,
                visivel: !estilo.ativo,
                aoTocar: () => reativar(estilo),
                desabilitado: bloqueado || cheio,
                testID: `estilo-reativar-${estilo.id}`,
              },
            ]}
          />
        )}
      />
    </TelaDeGestao>
  )
}
