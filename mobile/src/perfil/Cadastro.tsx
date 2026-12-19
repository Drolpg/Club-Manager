import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Secao, Texto } from '@/ui'

import type { DadosDoCadastro } from './consultas'

// Só o que "Mais" não mostra: nome, nome de usuário, e-mail e telefone ficam lá.
export function Cadastro({ dados }: { dados: DadosDoCadastro }) {
  const { ativo, cargo, setores, cadastrado_em: cadastradoEm } = dados
  return (
    <Secao titulo={TEXTOS.perfil.cadastro}>
      <Texto>{ativo ? TEXTOS.perfil.situacaoAtivo : TEXTOS.perfil.situacaoDesativado}</Texto>
      <Texto>{cargo ? TEXTOS.perfil.cargo(cargo) : TEXTOS.perfil.semCargo}</Texto>
      {setores.length > 0 && <Texto>{TEXTOS.perfil.setores(setores.join(', '))}</Texto>}
      <Texto>{TEXTOS.perfil.cadastroEm(dataDoInicio(cadastradoEm), horaDoInicio(cadastradoEm))}</Texto>
    </Secao>
  )
}
