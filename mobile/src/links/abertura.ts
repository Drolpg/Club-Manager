// O link que abre o app no Android. A tarefa recriada depois de o sistema encerrar o app volta com a intenção
// que a criou, já sem o link antigo (plugins/main-activity.js), e o roteador só lê o link dela. O que a
// pessoa acabou de tocar chega em seguida, antes de o React Native estar pronto, e é descartado por ele; o
// expo-linking o guarda até alguém limpar.
import * as Linking from 'expo-linking'

let maisNovoQueAIntencao: Promise<boolean> = Promise.resolve(false)

// Sem telas, o roteador já ouve os links, mas os descarta. Abrindo, a sessão ainda é conferida.
let fase: 'sem_telas' | 'abrindo' | 'pronta' = 'sem_telas'
let emEspera: string | null = null

// Lido uma vez só: guardado, o link voltaria numa abertura seguinte do mesmo processo.
function tomarUltimoLink(): string | null {
  const ultimo = Linking.getLinkingURL()
  if (!ultimo) return null
  Linking.clearInitialURL()
  // O endereço com que o build de desenvolvimento é lançado não é um link da pessoa.
  return Linking.unwrapDevLaunchURL(ultimo) === ultimo ? ultimo : null
}

/** O link já teve destino: não pode voltar numa abertura seguinte. */
export function esquecerUltimoLink(): void {
  tomarUltimoLink()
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
  if (fase === 'pronta') return endereco
  emEspera = endereco
  // Vazio, o roteador não o segue: quem o abre é a primeira tela, uma vez só e na ordem dos toques.
  return fase === 'abrindo' ? '' : endereco
}

/** As telas existem, mas a sessão ainda é conferida: os links passam a esperar. */
export function comecarAEsperar(): void {
  fase = 'abrindo'
}

/** As telas saíram: na volta, a espera recomeça do zero. */
export function pararDeEsperar(): void {
  fase = 'sem_telas'
}

/** A sessão foi conferida e as telas dela existem: entrega o caminho do link que esperava, uma vez. */
export function tomarLinkEmEspera(): string | null {
  fase = 'pronta'
  const link = emEspera
  emEspera = null
  // Sem o esquema do app, como o roteador faz com os que ele mesmo segue.
  return link && link.replace(/^[a-z][a-z0-9+.-]*:\/*/i, '/')
}

/** Um aviso tocado depois do link vale mais que ele. */
export function descartarLinkEmEspera(): void {
  emEspera = null
}

/** Se o link desta abertura chegou depois da intenção que criou a tarefa, e portanto depois do push dela. */
export const abriuPorLinkMaisNovo = () => maisNovoQueAIntencao
