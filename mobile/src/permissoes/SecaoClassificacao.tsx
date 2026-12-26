import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { confirmar, useEnvio } from '@/administracao/envio'
import { chaveDoHistorico } from '@/administracao/Historico'
import { CHAVE_DOS_USUARIOS } from '@/administracao/usuarios'
import { mudou, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, ComInformacao, Confirmacao, ItemDeEscolha, Secao, Texto } from '@/ui'

import { useAoRecusarDePermissoes } from './acoesGerais'
import { chaveDoDetalhe, CLASSIFICAR, useComandosDoDetalhe, type Detalhe } from './detalheDoUsuario'
import { CHAVE_DAS_REFERENCIAS, useReferenciasDePermissoes } from './referencias'

interface Props {
  usuarioId: string
  usuarioNome: string
  detalhe: Detalhe
}

/** O cargo e os setores de um usuário (RF-169). Quem pode ser classificado é a API que diz. */
export function SecaoClassificacao({ usuarioId, usuarioNome, detalhe }: Props) {
  const cliente = useQueryClient()
  const pode = detalhe.acoes.includes(CLASSIFICAR)
  const referencias = useReferenciasDePermissoes(pode)
  const comandos = useComandosDoDetalhe(usuarioId)
  const aoRecusar = useAoRecusarDePermissoes()
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const [salva, definirSalva] = useState(false)
  const textos = TEXTOS.permissoes

  useEffect(() => aoRecusar(referencias.error), [aoRecusar, referencias.error])

  function salvar(cargoId: string | null, setorIds: string[]) {
    const confirmacao = cargoId ? textos.confirmarClassificar : textos.confirmarTirarCargo
    confirmar(textos.salvarClassificacao, confirmacao(usuarioNome), () => {
      definirSalva(false)
      void enviar(async () => {
        const atualizado = await comandos.classificar(cargoId, setorIds)
        cliente.setQueryData(chaveDoDetalhe(usuarioId), atualizado)
        definirSalva(true)
      }, [
        chaveDoDetalhe(usuarioId),
        // Uma recusa costuma vir de um cargo ou setor desativado há pouco: as opções são recarregadas.
        CHAVE_DAS_REFERENCIAS,
        CHAVE_DOS_USUARIOS,
        chaveDoHistorico(usuarioId),
      ])
    })
  }

  return (
    <Secao titulo={textos.classificacao}>
      {!pode && <Texto>{textos.soAtivoEClassificado}</Texto>}
      {pode && referencias.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {pode && referencias.isError && (
        <FalhaDaArea erro={referencias.error} aoTentar={() => void referencias.refetch()} />
      )}
      {pode && referencias.data && (
        // A chave refaz o formulário quando a classificação muda no servidor.
        <Formulario
          key={[detalhe.cargo?.id, ...detalhe.setores.map((setor) => setor.id)].join()}
          detalhe={detalhe}
          cargos={referencias.data.cargos}
          setores={referencias.data.setores}
          erro={erro}
          ocupado={ocupado}
          bloqueado={bloqueado}
          aoSalvar={salvar}
        />
      )}
      {salva && <Confirmacao texto={TEXTOS.alteracaoSalva} />}
    </Secao>
  )
}

interface Opcao {
  id: string
  nome: string
}

interface PropsDoFormulario {
  detalhe: Detalhe
  cargos: Opcao[]
  setores: Opcao[]
  erro: unknown
  ocupado: boolean
  bloqueado: boolean
  aoSalvar: (cargoId: string | null, setorIds: string[]) => void
}

function Formulario(props: PropsDoFormulario) {
  const { detalhe, cargos, setores, erro, ocupado, bloqueado, aoSalvar } = props
  const [cargoId, definirCargoId] = useState(detalhe.cargo?.id ?? null)
  const [setorIds, definirSetorIds] = useState(() => detalhe.setores.map((setor) => setor.id))
  const textos = TEXTOS.permissoes
  const atual = detalhe.cargo
  const classificacao = (cargo: string | null, dele: string[]) => ({ cargo, setores: [...dele].sort() })
  const mudada = mudou(
    classificacao(cargoId, setorIds),
    classificacao(atual?.id ?? null, detalhe.setores.map((setor) => setor.id)),
  )
  usePerguntarAntesDeDescartar(mudada && !ocupado)
  // Um cargo desativado não vem nas referências: aparece mesmo assim, para o admin ver e trocar.
  const opcoesDeCargo =
    atual && !atual.ativo
      ? [{ id: atual.id, nome: textos.itemInativo(atual.nome) }, ...cargos]
      : cargos

  function tirarCargo() {
    definirCargoId(null)
    definirSetorIds([])
  }

  function alternar(id: string) {
    definirSetorIds((ids) => (ids.includes(id) ? ids.filter((outro) => outro !== id) : [...ids, id]))
  }

  // Um setor do usuário que saiu das opções continua na tela: só o admin o desmarca.
  const foraDasOpcoes = detalhe.setores
    .filter((setor) => !setores.some((opcao) => opcao.id === setor.id))
    .map((setor) => ({
      id: setor.id,
      nome: setor.ativo ? setor.nome : textos.itemInativo(setor.nome),
    }))
  const opcoesDeSetor = [...foraDasOpcoes, ...setores]
  const marcados = opcoesDeSetor.map((setor) => setor.id).filter((id) => setorIds.includes(id))

  return (
    <>
      <ComInformacao informacao={TEXTOS.explicacoes.campos.cargo}>
        <Texto variante="forte" accessibilityRole="header">
          {textos.cargo}
        </Texto>
      </ComInformacao>
      <ItemDeEscolha rotulo={textos.semCargo} escolhido={cargoId === null} aoEscolher={tirarCargo} />
      {opcoesDeCargo.map((cargo) => (
        <ItemDeEscolha
          key={cargo.id}
          rotulo={cargo.nome}
          escolhido={cargo.id === cargoId}
          aoEscolher={() => definirCargoId(cargo.id)}
        />
      ))}
      <ComInformacao informacao={TEXTOS.explicacoes.campos.setor}>
        <Texto variante="forte" accessibilityRole="header">
          {textos.itens.setores.titulo}
        </Texto>
      </ComInformacao>
      {opcoesDeSetor.length === 0 && <Texto variante="suave">{textos.itens.setores.nenhum}</Texto>}
      {opcoesDeSetor.map((setor) => (
        <ItemDeEscolha
          key={setor.id}
          papel="checkbox"
          rotulo={setor.nome}
          escolhido={setorIds.includes(setor.id)}
          aoEscolher={() => alternar(setor.id)}
          desabilitado={cargoId === null}
        />
      ))}
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      <Botao
        rotulo={textos.salvarClassificacao}
        aoTocar={() => aoSalvar(cargoId, cargoId ? marcados : [])}
        desabilitado={bloqueado}
        testID="usuario-salvar-classificacao"
      />
    </>
  )
}
