// O corpo multipart dos envios de documento, ata e nova versão (RF-170): os campos de texto e a parte
// `arquivo`, no formato do fetch do Expo SDK 58. Campo vazio não vai, menos a descrição, que a API aceita
// vazia.
import { type ComprovanteEscolhido, parteDoComprovante } from '@/arquivos/comprovantes'

export function multipartDeDocumento(
  campos: Record<string, string>,
  arquivo: ComprovanteEscolhido | null,
): FormData {
  const dados = new FormData()
  for (const [nome, valor] of Object.entries(campos)) {
    if (valor !== '' || nome === 'descricao') dados.append(nome, valor)
  }
  if (arquivo) dados.append('arquivo', parteDoComprovante(arquivo) as unknown as Blob)
  return dados
}
