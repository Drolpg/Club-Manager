import { diaDeHoje } from '@/formatos/calendario'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, GrupoDeBotoes, Secao, Texto } from '@/ui'

import { useTipos } from './consultas'
import { useVerNaTela } from './naTela'

const mesDeHoje = () => diaDeHoje().slice(0, 7)

const ATALHOS = [
  { codigo: 'EXTRATO', rotulo: TEXTOS.relatorios.extratoDoMes, parametros: () => ({ mes: mesDeHoje() }) },
  { codigo: 'INADIMPLENCIA', rotulo: TEXTOS.relatorios.inadimplenciaDeHoje, parametros: () => ({}) },
]

/** Os relatórios que se abrem com um toque. Só os que a API oferece a esta pessoa, e que abrem na tela. */
export function AtalhosDosRelatorios() {
  const tipos = useTipos()
  const ver = useVerNaTela()
  const conectado = useConectado()
  const atalhos = ATALHOS.filter(({ codigo }) =>
    tipos.data?.some((tipo) => tipo.codigo === codigo && tipo.em_tela),
  )
  if (atalhos.length === 0) return null
  return (
    <Secao titulo={TEXTOS.relatorios.verAgora}>
      <GrupoDeBotoes>
        {atalhos.map(({ codigo, rotulo, parametros }) => (
          <Botao
            key={codigo}
            rotulo={rotulo}
            variante="secundario"
            aoTocar={() => void ver.abrir({ tipo: codigo, parametros: parametros() })}
            desabilitado={!conectado || ver.carregando}
          />
        ))}
      </GrupoDeBotoes>
      {ver.erro !== null && <Texto variante="erro">{mensagemDoErro(ver.erro)}</Texto>}
    </Secao>
  )
}
