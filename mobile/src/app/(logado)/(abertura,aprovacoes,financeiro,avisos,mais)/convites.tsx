import { useEffect, useState, type ReactNode } from 'react'
import { Share } from 'react-native'

import { useAoRecusar } from '@/administracao/acoesGerais'
import {
  CHAVE_DOS_CONVITES,
  useComandosDeConvite,
  useConvites,
  type Convite,
} from '@/administracao/convites'
import { dataEHora } from '@/administracao/datas'
import { confirmar, useEnvio } from '@/administracao/envio'
import { ListaDaGestao } from '@/administracao/gestao'
import { chaveDoHistorico, Historico } from '@/administracao/Historico'
import { resultado } from '@/api/cliente'
import { useApi } from '@/api/ProvedorDaApi'
import { copiarSensivel } from '@/arquivos/areaDeTransferencia'
import { useBloqueioDeCaptura } from '@/seguranca/captura'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Cartao, CorpoDoRegistro, GrupoDeBotoes, Texto } from '@/ui'

const TOM_DA_SITUACAO = { ATIVO: 'ok', USADO: 'neutro', EXPIRADO: 'aviso', REVOGADO: 'erro' } as const

const qualConvite = ({ gerado_por, gerado_em }: Convite) =>
  [
    TEXTOS.administracao.geradoPor(gerado_por.nome),
    TEXTOS.administracao.geradoEm(dataEHora(gerado_em)),
  ].join(', ')

interface LinkGerado {
  id: string
  link: string
}

// Convites (RF-012, RF-116), aberta de "Mais". O link vive só no estado desta tela: some
// quando ela sai da pilha e nunca vai para cache, rota, log ou armazenamento.
export default function Convites() {
  const api = useApi()
  const lista = useConvites()
  const comandos = useComandosDeConvite()
  const aoRecusar = useAoRecusar()
  const { enviar, erro, bloqueado } = useEnvio()
  const [historicosAbertos, definirHistoricosAbertos] = useState<ReadonlySet<string>>(new Set())
  const [gerado, definirGerado] = useState<LinkGerado | null>(null)

  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  const gerar = () =>
    void enviar(async () => {
      const { id, link } = await comandos.gerar()
      definirGerado({ id, link })
    }, [CHAVE_DOS_CONVITES])

  // Feito o comando sobre um convite, a lista e o histórico dele são recarregados.
  const doConvite = (id: string, comando: () => Promise<void>) => () =>
    void enviar(comando, [CHAVE_DOS_CONVITES, chaveDoHistorico(id)])

  const regenerar = ({ id }: Convite) =>
    confirmar(
      TEXTOS.administracao.regenerar,
      TEXTOS.administracao.confirmarRegenerar,
      doConvite(id, async () => {
        const novo = await comandos.regenerar(id)
        definirGerado({ id: novo.id, link: novo.link })
      }),
    )

  const revogar = ({ id }: Convite) =>
    confirmar(
      TEXTOS.administracao.revogar,
      TEXTOS.administracao.confirmarRevogar,
      doConvite(id, async () => {
        await comandos.revogar(id)
        definirGerado((atual) => (atual?.id === id ? null : atual))
      }),
    )

  const historico = (id: string) => () =>
    resultado(
      api.logada.GET('/api/v1/acesso/convites/{convite_id}/historico/', {
        params: { path: { convite_id: id } },
      }),
    )

  return (
    <ListaDaGestao
      titulo={TEXTOS.administracao.convites}
      testIDDeVoltar="convites-voltar"
      erro={erro === null ? null : mensagemDoErro(erro)}
      consulta={lista}
      chave={(convite) => convite.id}
      vazio={TEXTOS.administracao.nenhumConvite}
      orientacao={TEXTOS.orientacoes.gerarConvite}
      separados
      testID="convites-lista"
      desenhar={(convite) => (
        <ItemDoConvite convite={convite}>
          <GrupoDeBotoes>
            {convite.acoes.includes('regenerar') && (
              <Botao
                rotulo={TEXTOS.administracao.regenerar}
                doItem={qualConvite(convite)}
                variante="secundario"
                aoTocar={() => regenerar(convite)}
                desabilitado={bloqueado}
                testID={`convite-regenerar-${convite.id}`}
              />
            )}
            {convite.acoes.includes('revogar') && (
              <Botao
                rotulo={TEXTOS.administracao.revogar}
                doItem={qualConvite(convite)}
                variante="perigo"
                aoTocar={() => revogar(convite)}
                desabilitado={bloqueado}
                testID={`convite-revogar-${convite.id}`}
              />
            )}
          </GrupoDeBotoes>
          <Historico
            id={convite.id}
            consultar={historico(convite.id)}
            testID={`convite-historico-${convite.id}`}
            doItem={qualConvite(convite)}
            emCartao
            guardado={{
              aberto: historicosAbertos.has(convite.id),
              aoAbrir: () => definirHistoricosAbertos((atuais) => new Set(atuais).add(convite.id)),
            }}
          />
        </ItemDoConvite>
      )}
    >
      <Botao
        rotulo={TEXTOS.administracao.gerarConvite}
        aoTocar={gerar}
        desabilitado={bloqueado}
        testID="convites-gerar"
      />
      {gerado && <LinkDoConvite key={gerado.link} link={gerado.link} />}
    </ListaDaGestao>
  )
}

function ItemDoConvite({ convite, children }: { convite: Convite; children: ReactNode }) {
  const textos = TEXTOS.administracao
  return (
    <Cartao testID={`convite-${convite.id}`}>
      <CorpoDoRegistro
        titulo={textos.geradoPor(convite.gerado_por.nome)}
        detalhes={[
          [textos.geradoEm(dataEHora(convite.gerado_em))],
          [textos.expiraEm(dataEHora(convite.expira_em))],
        ]}
        selos={[
          {
            texto: textos.situacoesDoConvite[convite.situacao] ?? convite.situacao,
            tom: TOM_DA_SITUACAO[convite.situacao as keyof typeof TOM_DA_SITUACAO] ?? 'neutro',
          },
        ]}
      />
      {children}
    </Cartao>
  )
}

// Copiar e compartilhar não falam com a API: valem também sem rede.
function LinkDoConvite({ link }: { link: string }) {
  useBloqueioDeCaptura('convite-gerado')
  const [copiado, definirCopiado] = useState(false)
  const [falhou, definirFalhou] = useState(false)

  async function copiar() {
    try {
      await copiarSensivel(link)
      definirCopiado(true)
    } catch {
      definirFalhou(true)
    }
  }

  // Fechar a folha sem escolher não é erro: o sistema resolve a chamada normalmente.
  async function compartilhar() {
    try {
      await Share.share({ message: link })
    } catch {
      definirFalhou(true)
    }
  }

  return (
    <Cartao borda="marcaPrimaria">
      <Texto>{TEXTOS.administracao.explicacaoDoLink}</Texto>
      <Texto variante="forte">{link}</Texto>
      <Botao rotulo={TEXTOS.administracao.copiarLink} aoTocar={() => void copiar()} testID="convite-copiar" />
      {copiado && <Texto accessibilityRole="alert">{TEXTOS.administracao.linkCopiado}</Texto>}
      <Botao
        rotulo={TEXTOS.administracao.compartilhar}
        variante="secundario"
        aoTocar={() => void compartilhar()}
        testID="convite-compartilhar"
      />
      {falhou && <Texto variante="erro">{TEXTOS.algoDeuErrado}</Texto>}
    </Cartao>
  )
}
