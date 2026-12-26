import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { AbrirCotacao } from '@/aprovacoes/AbrirCotacao'
import { Comprovante } from '@/arquivos/Comprovante'
import { dataDaApi } from '@/formatos/data'
import { reais } from '@/formatos/dinheiro'
import { dataCurta } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { Botao, Cartao, DestaqueDoDetalhe, Linha, Secao, Texto } from '@/ui'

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

function abrirSolicitacao(id: string) {
  router.push({ pathname: '/solicitacao/[id]', params: { id } })
}

export function quemEQuando(nome: string, instante: string | null): string {
  return instante ? `${nome} — ${dataCurta(instante)}` : nome
}

// O destaque traz o aprovado, que é o total que a API dá para a saída.
export function DestaqueDaSaida({ saida }: { saida: DetalheDaSaida }) {
  return (
    <DestaqueDoDetalhe
      testID="cabecalho-da-saida"
      selos={[
        { texto: textoDaSituacaoDaSaida(saida.situacao), tom: tomDaSituacaoDaSaida(saida.situacao) },
        ...(saida.em_atraso
          ? [{ texto: TEXTOS.emAtraso, tom: 'erro' as const, rotulo: TEXTOS.emAtraso }]
          : []),
      ]}
      titulo={saida.descricao}
      rotuloDoValor={TEXTOS.rotuloValorAprovadoTotal}
      valor={reais(saida.valor_aprovado_total)}
    />
  )
}

function Dados({ saida }: { saida: DetalheDaSaida }) {
  return (
    <Cartao>
      <Linha rotulo={TEXTOS.rotuloSolicitante} valor={saida.solicitante.nome} />
      <Linha rotulo={TEXTOS.rotuloCategoria} valor={saida.categoria_nome} />
      <Linha rotulo={TEXTOS.rotuloSetor} valor={saida.setor_nome} />
      {saida.cotacao?.disponivel && <AbrirCotacao id={saida.cotacao.id} nome={saida.cotacao.nome} />}
      <Botao
        rotulo={TEXTOS.verSolicitacao}
        variante="secundario"
        aoTocar={() => abrirSolicitacao(saida.solicitacao_id)}
        testID="saida-ver-solicitacao"
      />
    </Cartao>
  )
}

// Os seis valores como a API devolve: o app não soma nem subtrai (RN-015, RNF-16).
function Valores({ saida }: { saida: DetalheDaSaida }) {
  return (
    <Cartao testID="valores-da-saida">
      <Linha rotulo={TEXTOS.rotuloValorAprovadoTotal} valor={reais(saida.valor_aprovado_total)} />
      <Linha rotulo={TEXTOS.rotuloTotalEnviado} valor={reais(saida.total_enviado)} />
      <Linha rotulo={TEXTOS.rotuloTotalGasto} valor={reais(saida.total_gasto)} />
      <Linha rotulo={TEXTOS.rotuloDevolucoesValidadas} valor={reais(saida.total_devolvido_validado)} />
      <Linha rotulo={TEXTOS.rotuloDevolucoesEmValidacao} valor={reais(saida.total_devolvido_pendente)} />
      <Linha
        rotulo={TEXTOS.rotuloValorNaoReembolsado}
        valor={reais(saida.valor_nao_reembolsado)}
        informacao={TEXTOS.explicacoes.campos.valorNaoReembolsado}
      />
    </Cartao>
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

function rotuloDoEnvio(nome: string | null): string {
  return nome ? TEXTOS.abrirComprovanteDoEnvio(nome) : TEXTOS.abrirComprovanteDoEnvioSemNome
}

function rotuloDaPrestacao(nome: string | null): string {
  return nome ? TEXTOS.abrirComprovanteDaPrestacao(nome) : TEXTOS.abrirComprovanteDaPrestacaoSemNome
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
              <Comprovante
                nome={envio.comprovante_nome}
                rotulo={rotuloDoEnvio}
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
      <Secao titulo={TEXTOS.secaoPrestacoes} informacao={TEXTOS.explicacoes.campos.prestacao}>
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
              <Comprovante
                nome={prestacao.comprovante_nome}
                rotulo={rotuloDaPrestacao}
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
      <Secao titulo={TEXTOS.secaoDevolucoes} informacao={TEXTOS.explicacoes.campos.sobra}>
        {saida.devolucoes.map((devolucao) => (
          <View key={devolucao.id} style={estilos.bloco}>
            <Texto variante="forte">{reais(devolucao.valor)}</Texto>
            <Texto variante="suave">{dataDaApi(devolucao.data)}</Texto>
            <Texto>{textoDaSituacaoDaEntrada(devolucao.situacao)}</Texto>
            <Botao
              rotulo={TEXTOS.abrirDevolucao}
              doItem={`${reais(devolucao.valor)}, ${dataDaApi(devolucao.data)}`}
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
      <Secao titulo={TEXTOS.secaoComplementos} informacao={TEXTOS.explicacoes.campos.complemento}>
        {saida.complementos.map((complemento) => (
          <View key={complemento.id} style={estilos.bloco}>
            <Texto variante="forte">{reais(complemento.valor)}</Texto>
            <Texto>{textoDaSituacaoDoComplemento(complemento.situacao)}</Texto>
            <Botao
              rotulo={TEXTOS.verSolicitacaoDoComplemento}
              doItem={reais(complemento.valor)}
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

/** Os dados, os valores e o fecho da saída; a tela não tem botão de cancelar (RN-019). */
export function SecoesDaSaida({ saida }: { saida: DetalheDaSaida }) {
  return (
    <>
      <Dados saida={saida} />
      <Valores saida={saida} />
      <Itens saida={saida} />
      <Liquidacao saida={saida} />
      <Estorno saida={saida} />
    </>
  )
}

/** Envios, prestações, devoluções e complementos. */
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
  bloco: { gap: 4 },
})
