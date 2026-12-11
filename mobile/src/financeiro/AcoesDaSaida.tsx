import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Secao, Texto } from '@/ui'

import type { DetalheDaSaida } from './consultasDeSaidas'
import { FormularioDeDevolucaoDaPrestacao, FormularioDeEstorno } from './FormularioDeDecisaoDaSaida'
import { FormularioDeDevolucaoDaSobra } from './FormularioDeDevolucaoDaSobra'
import { FormularioDeLiquidacao } from './FormularioDeLiquidacao'
import {
  FormularioDeEnvio,
  FormularioDePrestacao,
  type PropsDoFormulario,
} from './FormulariosDeEnvioEPrestacao'
import { textoDaAcaoDaSaida } from './rotulos'

export const ACOES_DA_SAIDA = [
  'enviar_recurso',
  'prestar_contas',
  'devolver_prestacao',
  'devolver_sobra',
  'liquidar',
  'estornar',
] as const

export type AcaoDaSaida = (typeof ACOES_DA_SAIDA)[number]

/** As ações que levam comprovante, para onde vai uma foto recuperada depois de o Android fechar o app. */
export const ACOES_COM_COMPROVANTE: readonly string[] = ['enviar_recurso', 'prestar_contas', 'devolver_sobra']

export interface FotoRecuperada {
  comprovante: ComprovanteEscolhido | null
  erro: string | null
}

const FORMULARIOS: Record<AcaoDaSaida, (props: PropsDoFormulario) => React.JSX.Element> = {
  enviar_recurso: FormularioDeEnvio,
  prestar_contas: FormularioDePrestacao,
  devolver_prestacao: FormularioDeDevolucaoDaPrestacao,
  devolver_sobra: FormularioDeDevolucaoDaSobra,
  liquidar: FormularioDeLiquidacao,
  estornar: FormularioDeEstorno,
}

function eAcaoDaSaida(acao: string): acao is AcaoDaSaida {
  return (ACOES_DA_SAIDA as readonly string[]).includes(acao)
}

// Os botões seguem exatamente `detalhe.acoes`, na ordem da API (RNF-16, ADR-026); um formulário aberto
// por vez.
// Pedir complemento ainda é feito no site; código desconhecido não ganha botão. A foto recuperada abre o
// formulário da primeira ação com comprovante, na ordem de `acoes`, sem nada gravado no aparelho.
export function AcoesDaSaida({
  detalhe,
  fotoRecuperada,
  aoConcluir,
}: {
  detalhe: DetalheDaSaida
  fotoRecuperada: FotoRecuperada | null
  aoConcluir: (texto: string) => void
}) {
  const conectado = useConectado()
  const acoes = detalhe.acoes.filter(eAcaoDaSaida)
  const [aberta, definirAberta] = useState<AcaoDaSaida | null>(null)
  const [foto, definirFoto] = useState<FotoRecuperada | null>(null)
  const complementoNoSite = detalhe.acoes.includes('pedir_complemento')

  useEffect(() => {
    if (!fotoRecuperada) return
    const destino = acoes.find((acao) => ACOES_COM_COMPROVANTE.includes(acao))
    if (!destino) return
    definirFoto(fotoRecuperada)
    definirAberta(destino)
    // A foto chega uma vez por tela; as ações do detalhe já carregado decidem o formulário.
  }, [fotoRecuperada])

  if (acoes.length === 0 && !complementoNoSite) return null
  const Formulario = aberta ? FORMULARIOS[aberta] : null

  function abrir(acao: AcaoDaSaida) {
    definirFoto(null)
    definirAberta(acao)
  }

  return (
    <View testID="acoes-da-saida" style={estilos.acoes}>
      <Secao titulo={TEXTOS.acoesTitulo}>
        {acoes.map((acao) => (
          <Botao
            key={acao}
            rotulo={textoDaAcaoDaSaida(acao)}
            variante="secundario"
            aoTocar={() => abrir(acao)}
            desabilitado={!conectado}
            testID={`saida-acao-${acao}`}
          />
        ))}
        {complementoNoSite && (
          <Texto variante="suave" testID="saida-complemento-no-site">
            {TEXTOS.complementoNoSite}
          </Texto>
        )}
      </Secao>
      {aberta && Formulario && (
        <Formulario
          key={aberta}
          detalhe={detalhe}
          comprovanteInicial={foto?.comprovante ?? null}
          erroInicial={foto?.erro ?? null}
          aoFechar={() => {
            definirFoto(null)
            definirAberta(null)
          }}
          aoConcluir={(texto) => {
            definirFoto(null)
            definirAberta(null)
            aoConcluir(texto)
          }}
        />
      )}
    </View>
  )
}

const estilos = StyleSheet.create({ acoes: { gap: 12 } })
