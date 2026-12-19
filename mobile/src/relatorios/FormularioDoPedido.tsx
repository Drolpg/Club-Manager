import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Secao, Texto } from '@/ui'

import { usePedir, useTipos, type TipoDeRelatorio } from './consultas'
import { corpoDoPedido, formaConhecida, RASCUNHO_VAZIO, type Rascunho } from './corpoDoPedido'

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
  const conectado = useConectado()
  const [codigo, definirCodigo] = useState('')
  const [formatoEscolhido, definirFormato] = useState('')
  const [rascunho, definirRascunho] = useState<Rascunho>(RASCUNHO_VAZIO)
  const tipo = tipos.find((item) => item.codigo === codigo) ?? tipos[0]
  if (!tipo) return null
  const formato = tipo.formatos.includes(formatoEscolhido) ? formatoEscolhido : (tipo.formatos[0] ?? '')
  const forma = formaConhecida(tipo.parametros) ? tipo.parametros : null
  const erros = errosPorCampo(pedir.error)

  function escolherTipo(novo: string) {
    definirCodigo(novo)
    definirFormato('')
    definirRascunho(RASCUNHO_VAZIO)
    pedir.reset()
  }

  const mudar = (parcial: Partial<Rascunho>) => definirRascunho((atual) => ({ ...atual, ...parcial }))

  function campo(nome: 'mes' | 'de' | 'ate', rotulo: string) {
    return (
      <Campo
        rotulo={rotulo}
        valor={rascunho[nome]}
        aoMudar={(valor) => mudar({ [nome]: valor })}
        erros={erros[nome]}
        keyboardType="numbers-and-punctuation"
      />
    )
  }

  return (
    <View style={estilos.formulario}>
      <View>
        <Texto variante="forte">{textos.relatorio}</Texto>
        {tipos.map((item) => (
          <ItemDeEscolha
            key={item.codigo}
            rotulo={item.nome}
            escolhido={item.codigo === tipo.codigo}
            aoEscolher={() => escolherTipo(item.codigo)}
          />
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
              {campo('mes', textos.mes)}
              {campo('de', textos.de)}
              {campo('ate', textos.ate)}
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
            <>
              {campo('de', textos.doMes)}
              {campo('ate', textos.ateOMes)}
            </>
          )}
          <Texto variante="suave">{textos.prazoDoArquivo}</Texto>
          <Botao
            rotulo={textos.pedir}
            aoTocar={() =>
              pedir.mutate({ tipo: tipo.codigo, formato, parametros: corpoDoPedido(forma, rascunho) })
            }
            desabilitado={!conectado || pedir.isPending}
          />
          {pedir.isSuccess && <Texto accessibilityRole="alert">{textos.pedidoNaFila}</Texto>}
          {pedir.isError && <Texto variante="erro">{mensagemDoErro(pedir.error)}</Texto>}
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
