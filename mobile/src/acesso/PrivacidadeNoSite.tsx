import { usePaginaDoSite } from '@/links/paginaDoSite'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

/** O caminho para o aviso como ele está hoje no site: o do app é o do dia em que esta versão foi gerada. */
export function PrivacidadeNoSite() {
  const { abrir, falhou } = usePaginaDoSite('/privacidade')
  return (
    <>
      {falhou && (
        <Texto variante="erro" accessibilityRole="alert">
          {TEXTOS.privacidadeNoSite.navegadorNaoAbriu}
        </Texto>
      )}
      <Botao
        rotulo={TEXTOS.privacidadeNoSite.ver}
        variante="secundario"
        aoTocar={() => void abrir()}
        testID="privacidade-no-site"
      />
    </>
  )
}
