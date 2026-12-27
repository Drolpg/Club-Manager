import { dataDoInicio, horaDoInicio } from '@/formatos/data'
import { TEXTOS } from '@/textos'
import { Linha, Secao, Texto } from '@/ui'

import type { DadosDoCadastro } from './consultas'

// No próprio perfil, só o que "Mais" não mostra; no de outra pessoa, também o nome de usuário e os contatos.
export function Cadastro({ dados, comContato }: { dados: DadosDoCadastro; comContato?: boolean }) {
  const { ativo, cargo, setores, cadastrado_em: cadastradoEm } = dados
  return (
    <Secao titulo={TEXTOS.perfil.cadastro}>
      {comContato && (
        <>
          <Linha rotulo={TEXTOS.rotuloNomeDeUsuario} valor={dados.nome_de_usuario} />
          <Linha rotulo={TEXTOS.rotuloEmail} valor={dados.email} />
          <Linha rotulo={TEXTOS.campoTelefone} valor={dados.telefone || TEXTOS.telefoneNaoInformado} />
        </>
      )}
      <Texto>{ativo ? TEXTOS.perfil.situacaoAtivo : TEXTOS.perfil.situacaoDesativado}</Texto>
      <Texto>{cargo ? TEXTOS.perfil.cargo(cargo) : TEXTOS.perfil.semCargo}</Texto>
      {setores.length > 0 && <Texto>{TEXTOS.perfil.setores(setores.join(', '))}</Texto>}
      <Texto>{TEXTOS.perfil.cadastroEm(dataDoInicio(cadastradoEm), horaDoInicio(cadastradoEm))}</Texto>
    </Secao>
  )
}
