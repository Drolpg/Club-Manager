import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, vezDosAnexos } from '@/arquivos/anexos'
import { useConectado } from '@/rede/conexao'
import { TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { baixarDocumento, textoDaFalhaAoAbrir } from './abrirArquivo'
import { aoRecusarAcessoAosDocumentos } from './consultas'

// O arquivo da versão é baixado para o cache privado e aberto pelo visualizador do sistema (ADR-025).
// `numero` nulo abre a versão vigente.
export function AbrirVersao({
  documentoId,
  numero,
  testID,
}: {
  documentoId: string
  numero: number | null
  testID: string
}) {
  const api = useApi()
  const cliente = useQueryClient()
  const conectado = useConectado()
  const abrir = useMutation({
    mutationFn: async () => {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixarDocumento(api, documentoId, numero)
      await abrirAnexo(bytes, tipo, vez)
    },
    onError: (erro) => aoRecusarAcessoAosDocumentos(cliente, erro),
  })
  return (
    <>
      <Botao
        rotulo={numero === null ? TEXTOS.abrirAVersaoVigente : TEXTOS.abrirAVersao(numero)}
        variante="secundario"
        aoTocar={() => abrir.mutate()}
        desabilitado={!conectado || abrir.isPending}
        testID={testID}
      />
      {abrir.isPending && <Texto variante="suave">{TEXTOS.abrindoArquivo}</Texto>}
      {abrir.isError && <Texto variante="erro">{textoDaFalhaAoAbrir(abrir.error)}</Texto>}
    </>
  )
}
