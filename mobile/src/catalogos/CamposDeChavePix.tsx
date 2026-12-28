import { StyleSheet, View } from 'react-native'

import { useMarca } from '@/marca/ProvedorDeMarca'
import { TEXTOS } from '@/textos'
import { Campo, SeletorDeOpcao, Texto } from '@/ui'

import type { DadosDaChavePix, TipoDeChavePix } from './comandos'

interface Props {
  dados: DadosDaChavePix
  aoMudar: (dados: DadosDaChavePix) => void
  /** Os motivos por campo que a API devolveu; o formato da chave só ela confere (RN-003). */
  erros: Record<string, string[] | undefined>
}

/** Os campos do cadastro e da edição de uma chave Pix, com o aviso de LGPD quando o tipo é CPF. */
export function CamposDeChavePix({ dados, aoMudar, erros }: Props) {
  const { tema } = useMarca()
  const textos = TEXTOS.catalogos.pix
  const tipos = Object.entries(textos.tipos).map(([valor, nome]) => ({ valor, nome }))

  return (
    <View style={estilos.campos}>
      <SeletorDeOpcao
        rotulo={textos.tipo}
        opcoes={tipos}
        valor={dados.tipo}
        aoEscolher={(tipo) => aoMudar({ ...dados, tipo: tipo as TipoDeChavePix })}
      />
      {dados.tipo === 'CPF' && (
        <View accessible accessibilityRole="alert" style={[estilos.aviso, { borderColor: tema.aviso }]}>
          <Texto variante="forte">{textos.avisoDoCpf}</Texto>
        </View>
      )}
      <Campo
        rotulo={textos.chave}
        valor={dados.chave}
        aoMudar={(chave) => aoMudar({ ...dados, chave })}
        maxLength={140}
        autoCapitalize="none"
        erros={erros.chave}
      />
      <Campo
        rotulo={textos.nomeDoRecebedor}
        valor={dados.nome_recebedor}
        aoMudar={(nome_recebedor) => aoMudar({ ...dados, nome_recebedor })}
        maxLength={100}
        erros={erros.nome_recebedor}
      />
      <Campo
        rotulo={textos.cidade}
        valor={dados.cidade}
        aoMudar={(cidade) => aoMudar({ ...dados, cidade })}
        maxLength={60}
        erros={erros.cidade}
      />
    </View>
  )
}

const estilos = StyleSheet.create({
  campos: { gap: 8 },
  aviso: { borderWidth: 2, borderRadius: 8, padding: 12 },
})
