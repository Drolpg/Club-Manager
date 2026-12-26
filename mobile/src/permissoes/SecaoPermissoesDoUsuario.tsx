import { useQueryClient } from '@tanstack/react-query'
import { View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { chaveDoHistorico } from '@/administracao/Historico'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, ComInformacao, Secao, Texto } from '@/ui'

import { useAoRecusarDePermissoes } from './acoesGerais'
import { CHAVE_DAS_CONCESSOES, useComandosDeConcessao } from './concessoes'
import {
  chaveDoDetalhe,
  CONCEDER_ACESSO_TOTAL,
  REVOGAR_ACESSO_TOTAL,
  useComandosDoDetalhe,
  type Detalhe,
} from './detalheDoUsuario'
import { descreverOrigem } from './origens'

interface Props {
  usuarioId: string
  usuarioNome: string
  detalhe: Detalhe
}

/** As permissões efetivas de um usuário, com as origens, e o acesso total (RF-169). */
export function SecaoPermissoesDoUsuario({ usuarioId, usuarioNome, detalhe }: Props) {
  const cliente = useQueryClient()
  const comandos = useComandosDoDetalhe(usuarioId)
  const { revogar } = useComandosDeConcessao()
  const aoRecusar = useAoRecusarDePermissoes()
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  const textos = TEXTOS.permissoes
  const concessaoId = detalhe.acesso_total.concessao_id
  const aRecarregar = [chaveDoDetalhe(usuarioId), CHAVE_DAS_CONCESSOES, chaveDoHistorico(usuarioId)]

  function conceder() {
    const texto = textos.confirmarConcederAcessoTotal(usuarioNome)
    confirmar(textos.concederAcessoTotal, texto, () => {
      void enviar(async () => {
        const atualizado = await comandos.concederAcessoTotal()
        cliente.setQueryData(chaveDoDetalhe(usuarioId), atualizado)
      }, aRecarregar)
    })
  }

  function tirar(id: string) {
    const texto = textos.confirmarRevogarAcessoTotal(usuarioNome)
    confirmar(textos.revogarAcessoTotal, texto, () => {
      void enviar(async () => {
        await revogar(id)
      }, aRecarregar)
    })
  }

  return (
    <Secao titulo={textos.titulo}>
      {detalhe.permissoes.length === 0 && <Texto>{textos.nenhumaPermissao}</Texto>}
      {detalhe.permissoes.map((permissao) => (
        <View key={permissao.codigo}>
          <Texto variante="forte">{permissao.nome}</Texto>
          <Texto variante="suave">{permissao.origens.map(descreverOrigem).join('; ')}</Texto>
        </View>
      ))}
      <ComInformacao informacao={TEXTOS.explicacoes.campos.acessoTotal}>
        <Texto>
          {detalhe.acesso_total.concedido ? textos.acessoTotalConcedido : textos.acessoTotalNaoConcedido}
        </Texto>
      </ComInformacao>
      {erro !== null && (
        <Texto variante="erro" accessibilityRole="alert">
          {mensagemDoErro(erro)}
        </Texto>
      )}
      {detalhe.acoes.includes(CONCEDER_ACESSO_TOTAL) && (
        <Botao
          rotulo={textos.concederAcessoTotal}
          variante="secundario"
          aoTocar={conceder}
          desabilitado={bloqueado}
          testID="usuario-conceder-acesso-total"
        />
      )}
      {detalhe.acoes.includes(REVOGAR_ACESSO_TOTAL) && concessaoId && (
        <Botao
          rotulo={textos.revogarAcessoTotal}
          variante="perigo"
          aoTocar={() => tirar(concessaoId)}
          desabilitado={bloqueado}
          testID="usuario-revogar-acesso-total"
        />
      )}
    </Secao>
  )
}
