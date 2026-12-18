import { StyleSheet, View } from 'react-native'

import { TEXTOS } from '@/textos'
import { Campo, ItemDeEscolha, Texto } from '@/ui'

import { EscolhaDeDocumentos } from './EscolhaDeDocumentos'

// Os limites do domínio da API: com eles no campo, o erro de tamanho não chega a acontecer.
const LIMITE_DO_TITULO = 120
const LIMITE_DO_TEXTO = 5000

export const TIPOS_DE_COMUNICADO = ['COMUNICADO', 'PAUTA'] as const

export interface ValoresDoComunicado {
  tipo: string
  titulo: string
  texto: string
  documentosIds: string[]
}

// Os campos de um comunicado, com o erro de cada um vindo da API (`tipo`, `titulo`, `texto` e
// `documentos_ids`).
export function FormularioDoComunicado({
  modo,
  valores,
  aoMudar,
  erros,
  jaLigados,
}: {
  modo: 'publicar' | 'editar'
  valores: ValoresDoComunicado
  aoMudar: (novos: ValoresDoComunicado) => void
  erros: Record<string, string[]>
  jaLigados?: { id: string; titulo: string; situacao: string }[]
}) {
  function alternarDocumento(id: string) {
    const marcados = valores.documentosIds
    aoMudar({
      ...valores,
      documentosIds: marcados.includes(id) ? marcados.filter((marcado) => marcado !== id) : [...marcados, id],
    })
  }

  return (
    <View style={estilos.formulario}>
      {modo === 'publicar' && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoTipoDeComunicado}</Texto>
          {TIPOS_DE_COMUNICADO.map((tipo) => (
            <ItemDeEscolha
              key={tipo}
              rotulo={TEXTOS.tiposDeComunicado[tipo] ?? tipo}
              escolhido={valores.tipo === tipo}
              aoEscolher={() => aoMudar({ ...valores, tipo })}
              testID={`comunicado-tipo-${tipo}`}
            />
          ))}
          {(erros.tipo ?? []).map((mensagem) => (
            <Texto key={mensagem} variante="erro">
              {mensagem}
            </Texto>
          ))}
        </View>
      )}
      <Campo
        rotulo={TEXTOS.campoTituloDoComunicado}
        valor={valores.titulo}
        aoMudar={(titulo) => aoMudar({ ...valores, titulo })}
        maxLength={LIMITE_DO_TITULO}
        erros={erros.titulo}
        testID="comunicado-campo-titulo"
      />
      <Campo
        rotulo={TEXTOS.campoTextoDoComunicado}
        valor={valores.texto}
        aoMudar={(texto) => aoMudar({ ...valores, texto })}
        maxLength={LIMITE_DO_TEXTO}
        multiline
        erros={erros.texto}
        testID="comunicado-campo-texto"
      />
      <EscolhaDeDocumentos
        marcados={valores.documentosIds}
        aoAlternar={alternarDocumento}
        erros={erros.documentos_ids}
        {...(jaLigados ? { jaLigados } : {})}
      />
    </View>
  )
}

const estilos = StyleSheet.create({
  formulario: { gap: 16 },
  grupo: { gap: 8 },
})
