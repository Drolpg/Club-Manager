import { FormularioDeRecorrencia } from '@/financeiro/FormularioDeRecorrencia'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { TEXTOS } from '@/textos'
import { Tela } from '@/ui'

// Com algo digitado, "Voltar" pergunta antes de descartar: quem pergunta é o formulário.
export default function NovaRecorrenciaTela() {
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.novaRecorrencia} testID="nova-recorrencia-voltar" />
      <FormularioDeRecorrencia />
    </Tela>
  )
}
