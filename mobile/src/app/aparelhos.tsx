import { TelaDeGestao } from '@/administracao/gestao'
import { ListaDeAparelhos } from '@/aparelhos/ListaDeAparelhos'
import { TEXTOS } from '@/textos'

// "Meus aparelhos" (RF-151), sobre as abas, para todo usuário ativo.
export default function MeusAparelhos() {
  return (
    <TelaDeGestao titulo={TEXTOS.aparelhos.meus} testIDDeVoltar="aparelhos-voltar">
      <ListaDeAparelhos dono="proprios" />
    </TelaDeGestao>
  )
}
