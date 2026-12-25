import { FormularioDeRecorrencia } from '@/financeiro/FormularioDeRecorrencia'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// "Voltar" descarta o que foi digitado, sem caixa de confirmação.
export default function NovaRecorrenciaTela() {
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.novaRecorrencia} testID="nova-recorrencia-voltar" />
      <FormularioDeRecorrencia />
    </Tela>
  )
}
