import { useEffect, useState } from 'react'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { EscolhaDeComprovante, useEscolhaDoComprovante } from '@/financeiro/EscolhaDeComprovante'
import { errosPorCampo, TEXTOS } from '@/textos'
import { Campo, Secao } from '@/ui'

import { useNovaVersao } from './comandos'
import { RodapeDeAcao } from './RodapeDeAcao'

const LIMITE_DO_MOTIVO = 500

// Enviar nova versão dentro do detalhe (RF-139, RF-170, RN-013): motivo e arquivo conferidos pela API; a
// cópia local em cache/envios/ é apagada ao enviar, ao remover ou ao fechar o formulário.
export function FormularioDeNovaVersao({
  documentoId,
  fotoRecuperada,
  aoFechar,
  aoConcluir,
}: {
  documentoId: string
  fotoRecuperada: ComprovanteEscolhido | null
  aoFechar: () => void
  aoConcluir: (texto: string) => void
}) {
  const enviar = useNovaVersao(documentoId)
  const arquivo = useEscolhaDoComprovante(fotoRecuperada)
  const [motivo, definirMotivo] = useState('')
  const [erro, definirErro] = useState<unknown>(null)
  const campos = errosPorCampo(erro)
  const { aplicar } = arquivo
  usePerguntarAntesDeDescartar(Boolean(motivo || arquivo.comprovante) && !enviar.isPending)

  useEffect(() => {
    if (fotoRecuperada) aplicar({ tipo: 'ok', comprovante: fotoRecuperada })
    // A foto chega uma vez por abertura.
  }, [fotoRecuperada])

  async function confirmar() {
    definirErro(null)
    try {
      await enviar.mutateAsync({ motivo, arquivo: arquivo.comprovante })
      arquivo.descartarEnviado()
      aoConcluir(TEXTOS.documentoAtualizado)
    } catch (falha) {
      definirErro(falha)
    }
  }

  return (
    <Secao titulo={TEXTOS.acoesDoDocumento.nova_versao ?? ''}>
      <Campo
        rotulo={TEXTOS.campoMotivoDaVersao}
        valor={motivo}
        aoMudar={definirMotivo}
        maxLength={LIMITE_DO_MOTIVO}
        multiline
        erros={campos.motivo}
        testID="documento-campo-motivo"
      />
      <EscolhaDeComprovante
        escolha={arquivo}
        rotulo={TEXTOS.campoArquivo}
        textoEscolhido={TEXTOS.arquivoEscolhido}
        erros={campos.arquivo}
        prefixo="documento-versao"
      />
      <RodapeDeAcao
        acao="nova_versao"
        pendente={enviar.isPending}
        erro={erro}
        aoConfirmar={() => void confirmar()}
        aoFechar={aoFechar}
      />
    </Secao>
  )
}
