import { StyleSheet, View } from 'react-native'

import { nomeLegivelDoAnexo } from '@/arquivos/nomeLegivel'
import { dataDoInicio } from '@/formatos/data'
import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import { AbrirVersao } from './AbrirVersao'
import type { VersaoDoDocumento } from './consultas'
import { textoDaSituacaoDaVersao } from './rotulos'
import { tamanhoDoArquivo } from './tamanho'

// Todas as versões, da mais nova para a mais antiga: a anterior continua consultável e abre como antes
// (RN-013). A ordem é só de exibição.
export function SecaoDeVersoes({
  documentoId,
  versoes,
}: {
  documentoId: string
  versoes: VersaoDoDocumento[]
}) {
  const { tema } = useMarca()
  const ordenadas = [...versoes].sort((a, b) => b.numero - a.numero)
  return (
    <Secao titulo={TEXTOS.versoes}>
      {ordenadas.map((versao) => (
        <View
          key={versao.numero}
          style={[estilos.versao, { borderColor: tema.borda }]}
          testID={`documento-versao-${versao.numero}`}
        >
          <Texto variante="forte">
            {TEXTOS.versaoComSituacao(versao.numero, textoDaSituacaoDaVersao(versao.situacao))}
          </Texto>
          <Texto>
            {TEXTOS.nomeETamanho(
              nomeLegivelDoAnexo(versao.nome) ?? TEXTOS.arquivoAnexado,
              tamanhoDoArquivo(versao.tamanho),
            )}
          </Texto>
          <Texto variante="suave">
            {TEXTOS.enviadaPorEm(versao.enviada_por.nome, dataDoInicio(versao.enviada_em))}
          </Texto>
          {versao.motivo ? <Texto>{TEXTOS.motivoDaVersao(versao.motivo)}</Texto> : null}
          <AbrirVersao
            documentoId={documentoId}
            numero={versao.numero}
            testID={`documento-abrir-versao-${versao.numero}`}
          />
        </View>
      ))}
    </Secao>
  )
}

const estilos = StyleSheet.create({
  versao: { gap: 4, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
})
