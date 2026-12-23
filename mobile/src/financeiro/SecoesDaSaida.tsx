import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, AnexoNaoAbriu, SemVisualizador, vezDosAnexos } from '@/arquivos/anexos'
import { nomeLegivelDoAnexo } from '@/arquivos/nomeLegivel'
import { AbrirCotacao } from '@/aprovacoes/AbrirCotacao'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Linha, Secao, Selo, Texto } from '@/ui'

import {
  baixarComprovanteDaPrestacao,
  baixarComprovanteDoEnvio,
  type DetalheDaSaida,
} from './consultasDeSaidas'
import {
  textoDaSituacaoDaEntrada,
  textoDaSituacaoDaPrestacao,
  textoDaSituacaoDaSaida,
  textoDaSituacaoDoComplemento,
  tomDaSituacaoDaSaida,
} from './rotulos'

type Baixar = (api: ReturnType<typeof useApi>) => Promise<{ bytes: ArrayBuffer; tipo: string }>

function erroDoArquivo(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof AnexoNaoAbriu) return TEXTOS.naoAbriuArquivo
  return mensagemDoErro(erro)
}

// O comprovante só aparece quando a API diz que está disponível; é baixado com o token para o cache privado e
// aberto no visualizador do sistema (RNF-17, ADR-025).
function AbrirComprovante({ rotulo, baixar, testID }: { rotulo: string; baixar: Baixar; testID: string }) {
  const api = useApi()
  const conectado = useConectado()
  const [abrindo, definirAbrindo] = useState(false)
  const [erro, definirErro] = useState<string | null>(null)

  async function abrir() {
    definirErro(null)
    definirAbrindo(true)
    try {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixar(api)
      await abrirAnexo(bytes, tipo, vez)
    } catch (falha) {
      definirErro(erroDoArquivo(falha))
    } finally {
      definirAbrindo(false)
    }
  }

  return (
    <View style={estilos.bloco}>
      <Botao
        rotulo={abrindo ? TEXTOS.abrindoArquivo : rotulo}
        variante="secundario"
        aoTocar={() => void abrir()}
        desabilitado={!conectado || abrindo}
        testID={testID}
      />
      {erro && <Texto variante="erro">{erro}</Texto>}
    </View>
  )
}

function abrirSolicitacao(id: string) {
  router.push({ pathname: '/solicitacao/[id]', params: { id } })
}

export function quemEQuando(nome: string, instante: string | null): string {
  return instante ? `${nome} — ${dataCurta(instante)}` : nome
}

function Cabecalho({ saida }: { saida: DetalheDaSaida }) {
  const situacao = textoDaSituacaoDaSaida(saida.situacao)
  return (
    <View style={estilos.cabecalho}>
      <View style={estilos.linhaSituacao}>
        <Texto variante="suave">{TEXTOS.rotuloSituacao}</Texto>
        <Selo
          texto={situacao}
          tom={tomDaSituacaoDaSaida(saida.situacao)}
          rotulo={TEXTOS.seloDeSituacao(situacao)}
        />
        {saida.em_atraso && <Selo texto={TEXTOS.emAtraso} tom="erro" rotulo={TEXTOS.emAtraso} />}
      </View>
      <Linha rotulo={TEXTOS.rotuloSolicitante} valor={saida.solicitante.nome} />
      <Linha rotulo={TEXTOS.rotuloCategoria} valor={saida.categoria_nome} />
      <Linha rotulo={TEXTOS.rotuloSetor} valor={saida.setor_nome} />
    </View>
  )
}

// Os seis valores como a API devolve: o app não soma nem subtrai (RN-015, RNF-16).
function Valores({ saida }: { saida: DetalheDaSaida }) {
  return (
    <View style={estilos.cabecalho} testID="valores-da-saida">
      <Linha rotulo={TEXTOS.rotuloValorAprovadoTotal} valor={reais(saida.valor_aprovado_total)} />
      <Linha rotulo={TEXTOS.rotuloTotalEnviado} valor={reais(saida.total_enviado)} />
      <Linha rotulo={TEXTOS.rotuloTotalGasto} valor={reais(saida.total_gasto)} />
      <Linha rotulo={TEXTOS.rotuloDevolucoesValidadas} valor={reais(saida.total_devolvido_validado)} />
      <Linha rotulo={TEXTOS.rotuloDevolucoesEmValidacao} valor={reais(saida.total_devolvido_pendente)} />
      <Linha rotulo={TEXTOS.rotuloValorNaoReembolsado} valor={reais(saida.valor_nao_reembolsado)} />
    </View>
  )
}

function Itens({ saida }: { saida: DetalheDaSaida }) {
  return (
    <Secao titulo={TEXTOS.rotuloItens}>
      {saida.itens.map((item, indice) => (
        <Linha key={`${item.descricao}-${indice}`} rotulo={item.descricao} valor={reais(item.valor)} />
      ))}
    </Secao>
  )
}

function Liquidacao({ saida }: { saida: DetalheDaSaida }) {
  if (!saida.liquidada_por) return null
  return (
    <View testID="liquidacao-da-saida">
      <Secao titulo={TEXTOS.secaoLiquidacao}>
        <Linha
          rotulo={TEXTOS.liquidadaPor}
          valor={quemEQuando(saida.liquidada_por.nome, saida.liquidada_em)}
        />
        {Boolean(saida.liquidacao_justificativa) && (
          <Linha rotulo={TEXTOS.rotuloJustificativa} valor={saida.liquidacao_justificativa} />
        )}
      </Secao>
    </View>
  )
}

function Estorno({ saida }: { saida: DetalheDaSaida }) {
  if (!saida.estorno) return null
  const { estorno } = saida
  return (
    <View testID="estorno-da-saida">
      <Secao titulo={TEXTOS.secaoEstorno}>
        <Linha rotulo={TEXTOS.rotuloValorEstornado} valor={reais(estorno.valor)} />
        <Linha rotulo={TEXTOS.rotuloMotivo} valor={estorno.motivo_texto} />
        <Linha rotulo={TEXTOS.rotuloJustificativa} valor={estorno.justificativa} />
        <Linha
          rotulo={TEXTOS.registradoPor}
          valor={quemEQuando(estorno.registrado_por.nome, estorno.registrado_em)}
        />
      </Secao>
    </View>
  )
}

function rotuloDoEnvio(nome: string | null | undefined): string {
  const visivel = nomeLegivelDoAnexo(nome)
  return visivel ? TEXTOS.abrirComprovanteDoEnvio(visivel) : TEXTOS.abrirComprovanteDoEnvioSemNome
}

function rotuloDaPrestacao(nome: string | null | undefined): string {
  const visivel = nomeLegivelDoAnexo(nome)
  return visivel
    ? TEXTOS.abrirComprovanteDaPrestacao(visivel)
    : TEXTOS.abrirComprovanteDaPrestacaoSemNome
}

function Envios({ saida }: { saida: DetalheDaSaida }) {
  return (
    <View testID="envios-da-saida">
      <Secao titulo={TEXTOS.secaoEnvios}>
        {saida.envios.length === 0 && <Texto variante="suave">{TEXTOS.nenhumEnvio}</Texto>}
        {saida.envios.map((envio) => (
          <View key={envio.id} style={estilos.bloco}>
            <Texto variante="forte">{reais(envio.valor)}</Texto>
            <Texto variante="suave">{quemEQuando(envio.enviado_por.nome, envio.enviado_em)}</Texto>
            {envio.complemento_id && <Texto variante="suave">{TEXTOS.rotuloComplemento}</Texto>}
            {envio.comprovante_disponivel && (
              <AbrirComprovante
                rotulo={rotuloDoEnvio(envio.comprovante_nome)}
                baixar={(api) => baixarComprovanteDoEnvio(api, saida.id, envio.id)}
                testID={`envio-comprovante-${envio.id}`}
              />
            )}
          </View>
        ))}
      </Secao>
    </View>
  )
}

function Prestacoes({ saida }: { saida: DetalheDaSaida }) {
  return (
    <View testID="prestacoes-da-saida">
      <Secao titulo={TEXTOS.secaoPrestacoes}>
        {saida.prestacoes.length === 0 && <Texto variante="suave">{TEXTOS.nenhumaPrestacao}</Texto>}
        {saida.prestacoes.map((prestacao) => (
          <View key={prestacao.id} style={estilos.bloco}>
            <Texto variante="forte">{reais(prestacao.valor)}</Texto>
            <Texto>{textoDaSituacaoDaPrestacao(prestacao.situacao)}</Texto>
            {Boolean(prestacao.descricao) && <Texto>{prestacao.descricao}</Texto>}
            <Texto variante="suave">
              {quemEQuando(prestacao.registrada_por.nome, prestacao.registrada_em)}
            </Texto>
            {prestacao.situacao === 'DEVOLVIDA' && (
              <>
                <Texto variante="suave">{TEXTOS.prestacaoDevolvida(prestacao.motivo_devolucao_texto)}</Texto>
                {Boolean(prestacao.texto_devolucao) && (
                  <Texto variante="suave">{prestacao.texto_devolucao}</Texto>
                )}
              </>
            )}
            {prestacao.comprovante_disponivel && (
              <AbrirComprovante
                rotulo={rotuloDaPrestacao(prestacao.comprovante_nome)}
                baixar={(api) => baixarComprovanteDaPrestacao(api, saida.id, prestacao.id)}
                testID={`prestacao-comprovante-${prestacao.id}`}
              />
            )}
          </View>
        ))}
      </Secao>
    </View>
  )
}

function Devolucoes({ saida }: { saida: DetalheDaSaida }) {
  if (saida.devolucoes.length === 0) return null
  return (
    <View testID="devolucoes-da-saida">
      <Secao titulo={TEXTOS.secaoDevolucoes}>
        {saida.devolucoes.map((devolucao) => (
          <View key={devolucao.id} style={estilos.bloco}>
            <Texto variante="forte">{reais(devolucao.valor)}</Texto>
            <Texto variante="suave">{dataDaApi(devolucao.data)}</Texto>
            <Texto>{textoDaSituacaoDaEntrada(devolucao.situacao)}</Texto>
            <Botao
              rotulo={TEXTOS.abrirDevolucao}
              variante="secundario"
              aoTocar={() => router.push({ pathname: '/entrada/[id]', params: { id: devolucao.id } })}
              testID={`devolucao-abrir-${devolucao.id}`}
            />
          </View>
        ))}
      </Secao>
    </View>
  )
}

function Complementos({ saida }: { saida: DetalheDaSaida }) {
  if (saida.complementos.length === 0) return null
  return (
    <View testID="complementos-da-saida">
      <Secao titulo={TEXTOS.secaoComplementos}>
        {saida.complementos.map((complemento) => (
          <View key={complemento.id} style={estilos.bloco}>
            <Texto variante="forte">{reais(complemento.valor)}</Texto>
            <Texto>{textoDaSituacaoDoComplemento(complemento.situacao)}</Texto>
            <Botao
              rotulo={TEXTOS.verSolicitacaoDoComplemento}
              variante="secundario"
              aoTocar={() => abrirSolicitacao(complemento.solicitacao_id)}
              testID={`complemento-solicitacao-${complemento.id}`}
            />
          </View>
        ))}
      </Secao>
    </View>
  )
}

/** Tudo o que o detalhe mostra antes das ações; a tela da saída não tem botão de cancelar (RN-019). */
export function SecoesDaSaida({ saida }: { saida: DetalheDaSaida }) {
  return (
    <>
      <Cabecalho saida={saida} />
      <Valores saida={saida} />
      <Itens saida={saida} />
      <Botao
        rotulo={TEXTOS.verSolicitacao}
        variante="secundario"
        aoTocar={() => abrirSolicitacao(saida.solicitacao_id)}
        testID="saida-ver-solicitacao"
      />
      {saida.cotacao?.disponivel && <AbrirCotacao id={saida.cotacao.id} nome={saida.cotacao.nome} />}
      <Liquidacao saida={saida} />
      <Estorno saida={saida} />
    </>
  )
}

/** Envios, prestações, devoluções e complementos, depois das ações. */
export function RegistrosDaSaida({ saida }: { saida: DetalheDaSaida }) {
  return (
    <>
      <Envios saida={saida} />
      <Prestacoes saida={saida} />
      <Devolucoes saida={saida} />
      <Complementos saida={saida} />
    </>
  )
}

const estilos = StyleSheet.create({
  cabecalho: { gap: 6 },
  linhaSituacao: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  bloco: { gap: 4 },
})
