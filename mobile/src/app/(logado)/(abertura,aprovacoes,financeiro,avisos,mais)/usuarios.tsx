import { router } from 'expo-router'
import { useEffect, useState } from 'react'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { FiltrosDeUsuarios } from '@/administracao/FiltrosDeUsuarios'
import { ListaDaGestao } from '@/administracao/gestao'
import { rotulosDoUsuario } from '@/administracao/ResumoDoUsuario'
import { SEM_FILTROS_DE_USUARIOS, useUsuarios } from '@/administracao/usuarios'
import { mudou } from '@/envio/descarte'
import { TEXTOS } from '@/textos'
import { LinhaDeItem, Selo } from '@/ui'

// Usuários (RF-001 a RF-003), aberta de "Mais". A busca e a situação são da API (RF-172).
export default function Usuarios() {
  const [filtros, definirFiltros] = useState(SEM_FILTROS_DE_USUARIOS)
  const lista = useUsuarios(filtros)
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  return (
    <ListaDaGestao
      titulo={TEXTOS.administracao.usuarios}
      testIDDeVoltar="usuarios-voltar"
      consulta={lista}
      chave={(usuario) => usuario.id}
      vazio={TEXTOS.administracao.nenhumUsuario}
      filtrada={mudou(filtros, SEM_FILTROS_DE_USUARIOS)}
      busca={filtros.busca}
      testID="usuarios-lista"
      desenhar={(usuario) => {
        const { situacao, tom, papelECargo } = rotulosDoUsuario(usuario)
        return (
          <LinhaDeItem
            testID={`usuario-${usuario.id}`}
            icone="person-outline"
            titulo={usuario.nome}
            detalhe={[usuario.nome_de_usuario, papelECargo]}
            aoLado={<Selo texto={situacao} tom={tom} />}
            rotulo={[usuario.nome, situacao, usuario.nome_de_usuario, papelECargo].join(', ')}
            aoTocar={() => router.push(`/usuario/${usuario.id}`)}
          />
        )
      }}
    >
      <FiltrosDeUsuarios filtros={filtros} aoMudar={definirFiltros} />
    </ListaDaGestao>
  )
}
