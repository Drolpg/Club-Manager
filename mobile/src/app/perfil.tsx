import { ScrollView, StyleSheet } from 'react-native'

import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { Cadastro } from '@/perfil/Cadastro'
import { usePerfil } from '@/perfil/consultas'
import { EventosRelacionados } from '@/perfil/EventosRelacionados'
import { HistoricoDePagamentos } from '@/perfil/HistoricoDePagamentos'
import { MeuAcesso } from '@/perfil/MeuAcesso'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Tela, Texto } from '@/ui'

// "Meu perfil" (RF-167, RF-100), sobre as abas, para todo usuário ativo. Cada parte falha sozinha: o que vem
// do perfil mostra o erro no lugar dele, e "Meu acesso" tem o próprio. Sem rede e sem perfil carregado, a
// tela só avisa que ele aparece depois (RF-171).
export default function MeuPerfil() {
  const perfil = usePerfil('proprio')
  const conectado = useConectado()
  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.perfil.titulo} testID="perfil-voltar" semHistorico="/mais" />
      <ScrollView testID="perfil-rolagem" contentContainerStyle={estilos.conteudo}>
        {!perfil.data && !conectado ? (
          <Texto>{TEXTOS.perfil.semRede}</Texto>
        ) : (
          <>
            {perfil.data && <Cadastro dados={perfil.data.dados} />}
            {!perfil.data && perfil.isError && (
              <FalhaDaArea erro={perfil.error} aoTentar={() => void perfil.refetch()} />
            )}
            {perfil.isLoading && <Texto variante="suave">{TEXTOS.carregando}</Texto>}
            <MeuAcesso />
            {perfil.data && (
              <>
                <HistoricoDePagamentos de="proprio" primeira={perfil.data.cobrancas} />
                <EventosRelacionados de="proprio" primeira={perfil.data.eventos} />
              </>
            )}
          </>
        )}
      </ScrollView>
    </Tela>
  )
}

const estilos = StyleSheet.create({ conteudo: { padding: 24, gap: 24 } })
