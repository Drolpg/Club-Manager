import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  CampoDeData,
  CamposDoPeriodo,
  ComInformacao,
  ItemDeEscolha,
  Secao,
  Texto,
} from '@/ui'

import { usePedir, useTipos, type TipoDeRelatorio } from './consultas'
import { corpoDoPedido, formaConhecida, RASCUNHO_VAZIO, type Rascunho } from './corpoDoPedido'
import { useVerNaTela } from './naTela'

const textos = TEXTOS.relatorios

// Os tipos vêm da API, na ordem dela, e o app não esconde nem acrescenta nenhum (RF-105, ADR-026).
export function FormularioDoPedido() {
  const tipos = useTipos()
  const conectado = useConectado()
  // Sem rede e sem os tipos, quem avisa é a lista, uma vez só.
  if (!conectado && !tipos.data && !tipos.isError) return null
  return (
    <Secao titulo={textos.pedirRelatorio}>
      {tipos.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
      {!tipos.data && tipos.isError && (
        <FalhaDaArea erro={tipos.error} aoTentar={() => void tipos.refetch()} />
      )}
      {tipos.data && <Formulario tipos={tipos.data} />}
    </Secao>
  )
}

function Formulario({ tipos }: { tipos: TipoDeRelatorio[] }) {
  const pedir = usePedir()
  const ver = useVerNaTela()
  const conectado = useConectado()
  const [codigo, definirCodigo] = useState('')
  const [formatoEscolhido, definirFormato] = useState('')
  const [rascunho, definirRascunho] = useState<Rascunho>(RASCUNHO_VAZIO)
  const tipo = tipos.find((item) => item.codigo === codigo) ?? tipos[0]
  if (!tipo) return null
  const formato = tipo.formatos.includes(formatoEscolhido) ? formatoEscolhido : (tipo.formatos[0] ?? '')
  const forma = formaConhecida(tipo.parametros) ? tipo.parametros : null
  // Uma recusa por vez: a do último botão tocado.
  const erro = ver.erro ?? pedir.error
  const erros = errosPorCampo(erro)
  const ocupado = pedir.isPending || ver.carregando

  function escolherTipo(novo: string) {
    definirCodigo(novo)
    definirFormato('')
    definirRascunho(RASCUNHO_VAZIO)
    pedir.reset()
    ver.limpar()
  }

  const mudar = (parcial: Partial<Rascunho>) => definirRascunho((atual) => ({ ...atual, ...parcial }))

  const campo = (nome: 'mes' | 'de' | 'ate', rotulo: string) => ({
    rotulo,
    valor: rascunho[nome],
    aoMudar: (valor: string) => mudar({ [nome]: valor }),
    erros: erros[nome],
    testID: `relatorio-${nome}`,
  })

  return (
    <View style={estilos.formulario}>
      <View>
        <Texto variante="forte">{textos.relatorio}</Texto>
        {tipos.map((item) => (
          <ComInformacao
            key={item.codigo}
            informacao={TEXTOS.explicacoes.relatorios[item.codigo]}
            linhaInteira
          >
            <ItemDeEscolha
              rotulo={item.nome}
              escolhido={item.codigo === tipo.codigo}
              aoEscolher={() => escolherTipo(item.codigo)}
            />
          </ComInformacao>
        ))}
        <Erros lista={erros.tipo} />
      </View>
      {forma === null ? (
        <Texto>{textos.formaDesconhecida}</Texto>
      ) : (
        <>
          <View>
            <Texto variante="forte">{textos.formato}</Texto>
            {tipo.formatos.map((item) => (
              <ItemDeEscolha
                key={item}
                rotulo={item}
                escolhido={item === formato}
                aoEscolher={() => definirFormato(item)}
              />
            ))}
            <Erros lista={erros.formato} />
          </View>
          {(forma === 'PERIODO' || forma === 'PERIODO_E_PENDENTES') && (
            <>
              <CampoDeData {...campo('mes', textos.mes)} tipo="mes" limite="ate-hoje" opcional />
              <CamposDoPeriodo
                // Com o mês preenchido, só ele vale: o período pronto o limpa.
                prontos={{
                  aoEscolher: (periodo) => mudar({ ...periodo, mes: '' }),
                  semMarca: rascunho.mes.trim() !== '',
                }}
                de={{ ...campo('de', textos.de), limite: 'ate-hoje', opcional: true }}
                ate={{ ...campo('ate', textos.ate), opcional: true }}
              />
            </>
          )}
          {forma === 'PERIODO_E_PENDENTES' && (
            <View>
              <ItemDeEscolha
                papel="checkbox"
                rotulo={textos.soPendentes}
                escolhido={rascunho.soPendentes}
                aoEscolher={() => mudar({ soPendentes: !rascunho.soPendentes })}
              />
              <Erros lista={erros.so_pendentes} />
            </View>
          )}
          {forma === 'MESES' && (
            // O fim pode ser futuro: o previsto inclui os vencimentos que ainda vêm.
            <CamposDoPeriodo
              tipo="mes"
              prontos={{ aoEscolher: mudar }}
              de={{ ...campo('de', textos.doMes), limite: 'ate-hoje' }}
              ate={campo('ate', textos.ateOMes)}
            />
          )}
          <Texto variante="suave">
            {tipo.em_tela ? `${textos.limiteDaTela} ${textos.prazoDoArquivo}` : textos.prazoDoArquivo}
          </Texto>
          {tipo.em_tela && (
            <Botao
              rotulo={textos.verNaTela}
              aoTocar={() => {
                pedir.reset()
                void ver.abrir({ tipo: tipo.codigo, parametros: corpoDoPedido(forma, rascunho) })
              }}
              desabilitado={!conectado || ocupado}
            />
          )}
          <Botao
            rotulo={textos.pedir}
            variante={tipo.em_tela ? 'secundario' : 'principal'}
            aoTocar={() => {
              ver.limpar()
              pedir.mutate({ tipo: tipo.codigo, formato, parametros: corpoDoPedido(forma, rascunho) })
            }}
            desabilitado={!conectado || ocupado}
          />
          {pedir.isSuccess && <Texto accessibilityRole="alert">{textos.pedidoNaFila}</Texto>}
          {erro !== null && <Texto variante="erro">{mensagemDoErro(erro)}</Texto>}
        </>
      )}
    </View>
  )
}

function Erros({ lista = [] }: { lista?: string[] }) {
  return lista.map((erro) => (
    <Texto key={erro} variante="erro">
      {erro}
    </Texto>
  ))
}

const estilos = StyleSheet.create({ formulario: { gap: 12 } })
