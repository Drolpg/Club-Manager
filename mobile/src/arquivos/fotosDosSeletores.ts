// O que a câmera, o seletor e a redução de imagem deixam fora de cache/envios/: os arquivos temporários das
// bibliotecas e a foto que o módulo nativo guarda para entregar depois. Tudo sai com os dados do usuário, na
// saída, no 401 e na abertura sem sessão; na abertura com sessão, fica, para a foto ser recuperada (RNF-17,
// ADR-025).
import { Directory, Paths } from 'expo-file-system'
import * as ImagePicker from 'expo-image-picker'

import { apagarArquivo } from './comprovantes'

// Os nomes que expo-image-picker, expo-document-picker e expo-image-manipulator usam dentro do cache, e a
// marca de quem pediu a foto.
const PASTAS = ['ImagePicker', 'DocumentPicker', 'ImageManipulator', 'foto-pedida']

function apagarPastas(): void {
  for (const nome of PASTAS) {
    try {
      const pasta = new Directory(Paths.cache, nome)
      if (pasta.exists) pasta.delete()
    } catch {
      // Uma pasta que não sai agora não impede a saída nem a limpeza das outras.
    }
  }
}

// A foto pendente é entregue uma vez só: consumi-la aqui impede que a conta seguinte a receba.
async function consumirFotoPendente(): Promise<void> {
  try {
    const bruto = await ImagePicker.getPendingResultAsync()
    const pendente = Array.isArray(bruto) ? bruto[0] : bruto
    if (!pendente || 'code' in pendente) return
    for (const asset of pendente.assets ?? []) apagarArquivo(asset.uri)
  } catch {
    // Sem o módulo nativo não há o que consumir.
  }
}

/** Não espera o módulo nativo: a saída segue mesmo que ele demore ou não responda. */
export function apagarFotosDosSeletores(): void {
  void consumirFotoPendente()
  apagarPastas()
}
