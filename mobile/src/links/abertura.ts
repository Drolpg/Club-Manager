// O link que abre o app no Android. A tarefa recriada depois de o sistema encerrar o app volta com a intenção
// que a criou, já sem o link antigo (plugins/main-activity.js), e o roteador só lê o link dela. O que a
// pessoa acabou de tocar chega em seguida, antes de o React Native estar pronto, e é descartado por ele; o
// expo-linking o guarda até alguém limpar.
import * as Linking from 'expo-linking'

let maisNovoQueAIntencao: Promise<boolean> = Promise.resolve(false)

// Lido uma vez só: guardado, o link voltaria numa abertura seguinte do mesmo processo.
function tomarUltimoLink(): string | null {
  const ultimo = Linking.getLinkingURL()
  if (!ultimo) return null
  Linking.clearInitialURL()
  // O endereço com que o build de desenvolvimento é lançado não é um link da pessoa.
  return Linking.unwrapDevLaunchURL(ultimo) === ultimo ? ultimo : null
}

/** O endereço em que o app abre: o último link recebido ou, sem ele, o que o roteador leu. */
export function enderecoDaAbertura(lidoPeloRoteador: string): string {
  const ultimo = tomarUltimoLink()
  // Lido de novo, e não comparado com o do roteador: ele desiste em 150 ms e aí diz que não havia link.
  maisNovoQueAIntencao = ultimo
    ? Linking.getInitialURL().then(
        (daIntencao) => daIntencao !== ultimo,
        () => false,
      )
    : Promise.resolve(false)
  return ultimo ?? lidoPeloRoteador
}

/** Com o app aberto, o próprio roteador segue o link: aqui ele só deixa de estar guardado. */
export function linkComAppAberto(endereco: string): string {
  tomarUltimoLink()
  return endereco
}

/** Se o link desta abertura chegou depois da intenção que criou a tarefa, e portanto depois do push dela. */
export const abriuPorLinkMaisNovo = () => maisNovoQueAIntencao
