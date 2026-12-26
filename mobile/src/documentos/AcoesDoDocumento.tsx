import { useState } from 'react'

import type { ComprovanteEscolhido } from '@/arquivos/comprovantes'
import { useAntesDeFecharAcao } from '@/envio/descarte'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { acoesEmLinhas, Texto } from '@/ui'

import { useArquivar, useDesarquivar } from './comandos'
import type { DetalheDoDocumento } from './consultas'
import { FormularioDeNovaVersao } from './FormularioDeNovaVersao'

// As ações sobre o documento que o app conhece, na ordem em que a API as devolve em `acoes` (RNF-16).
// Arquivar e desarquivar enviam o pedido na hora (RN-014); nova versão abre um formulário por vez.
export const ACOES_DO_DOCUMENTO = ['nova_versao', 'arquivar', 'desarquivar'] as const

export type AcaoDoDocumento = (typeof ACOES_DO_DOCUMENTO)[number]

const eAcaoDoDocumento = (acao: string): acao is AcaoDoDocumento =>
  (ACOES_DO_DOCUMENTO as readonly string[]).includes(acao)

export function useAcoesDoDocumento({
  documento,
  aberta,
  fotoRecuperada,
  aoAbrir,
  aoConcluir,
}: {
  documento: DetalheDoDocumento
  aberta: string | null
  fotoRecuperada: ComprovanteEscolhido | null
  aoAbrir: (acao: string | null) => void
  aoConcluir: (texto: string) => void
}) {
  const conectado = useConectado()
  const antesDeFechar = useAntesDeFecharAcao()
  const arquivar = useArquivar(documento.id)
  const desarquivar = useDesarquivar(documento.id)
  const [erroDireto, definirErroDireto] = useState<unknown>(null)
  const pendente = arquivar.isPending || desarquivar.isPending
  const acoes = documento.acoes.filter(eAcaoDoDocumento)

  async function executarDireta(acao: 'arquivar' | 'desarquivar') {
    definirErroDireto(null)
    aoAbrir(null)
    try {
      await (acao === 'arquivar' ? arquivar : desarquivar).mutateAsync()
      aoConcluir(TEXTOS.documentoAtualizado)
    } catch (falha) {
      definirErroDireto(falha)
    }
  }

  const enviando = aberta === 'nova_versao' && acoes.includes('nova_versao')
  return {
    chaveDoFormulario: enviando ? 'nova_versao' : null,
    naoValeMais: aberta !== null && !enviando ? TEXTOS.acaoDoItemNaoValeMais : null,
    formulario: enviando && (
      <FormularioDeNovaVersao
        documentoId={documento.id}
        fotoRecuperada={fotoRecuperada}
        aoFechar={() => antesDeFechar(() => aoAbrir(null))}
        aoConcluir={(texto) => {
          aoAbrir(null)
          aoConcluir(texto)
        }}
      />
    ),
    linhas: acoesEmLinhas(
      acoes.map((acao) => ({
        acao,
        rotulo: TEXTOS.acoesDoDocumento[acao] ?? acao,
        aoTocar: () => {
          if (acao === 'nova_versao') {
            if (enviando) return
            definirErroDireto(null)
            aoAbrir('nova_versao')
          } else {
            antesDeFechar(() => void executarDireta(acao))
          }
        },
        desabilitado: acao === 'nova_versao' ? pendente : !conectado || pendente,
        testID: `documento-acao-${acao}`,
      })),
    ),
    notaDaBarra: erroDireto !== null && <Texto variante="erro">{mensagemDoErro(erroDireto)}</Texto>,
  }
}
