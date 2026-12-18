import { ListaDeDespublicados } from '@/comunicados/ListaDeDespublicados'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// Os comunicados despublicados (RF-137), sobre as abas, abertos pelo botão do feed que a API libera.
export default function AreaDeDespublicados() {
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.despublicados} testID="despublicados-voltar" semHistorico="/feed" />
      <ListaDeDespublicados />
    </Tela>
  )
}
