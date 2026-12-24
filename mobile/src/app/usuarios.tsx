import { router } from 'expo-router'
import { useEffect } from 'react'

import { useAoRecusar } from '@/administracao/acoesGerais'
import { ItensDaGestao, TelaDeGestao } from '@/administracao/gestao'
import { rotulosDoUsuario } from '@/administracao/ResumoDoUsuario'
import { useUsuarios } from '@/administracao/usuarios'
import { TEXTOS } from '@/textos'
import { LinhaDeItem, Selo } from '@/ui'

// Usuários (RF-001 a RF-003), sobre as abas, aberta de "Mais". Sem busca nem filtro, como no site.
export default function Usuarios() {
  const lista = useUsuarios()
  const aoRecusar = useAoRecusar()
  useEffect(() => aoRecusar(lista.error), [aoRecusar, lista.error])

  return (
    <TelaDeGestao titulo={TEXTOS.administracao.usuarios} testIDDeVoltar="usuarios-voltar">
      <ItensDaGestao
        consulta={lista}
        testID="usuarios-lista"
        desenhar={(usuario) => {
          const { situacao, tom, papelECargo } = rotulosDoUsuario(usuario)
          return (
            <LinhaDeItem
              key={usuario.id}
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
      />
    </TelaDeGestao>
  )
}
