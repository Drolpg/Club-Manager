import { ScrollView, StyleSheet } from 'react-native'

import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { Cadastro } from '@/perfil/Cadastro'
import { usePerfil } from '@/perfil/consultas'
import { EventosRelacionados } from '@/perfil/EventosRelacionados'
import { HistoricoDePagamentos } from '@/perfil/HistoricoDePagamentos'
import { MeuAcesso } from '@/perfil/MeuAcesso'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Esqueleto, FalhaDaLista, ListaVazia, Tela } from '@/ui'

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
          <ListaVazia texto={TEXTOS.perfil.semRede} />
        ) : (
          <>
            {perfil.data && <Cadastro dados={perfil.data.dados} />}
            {!perfil.data && perfil.isError && (
              <FalhaDaLista
                mensagem={mensagemDoErro(perfil.error)}
                aoTentar={() => void perfil.refetch()}
              />
            )}
            {perfil.isLoading && <Esqueleto />}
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

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
