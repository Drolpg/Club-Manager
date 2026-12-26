// O endereço que pode ir numa release: só https e um nome de domínio público, sem usuário, porta, caminho,
// consulta ou fragmento (RNF-22). Devolve o servidor em minúsculas, ou nulo.
const ROTULO = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

function lerEnderecoPublico(endereco) {
  const partes = /^https:\/\/([A-Za-z0-9.-]+)\/?$/.exec(endereco ?? '')
  if (!partes) return null
  const host = partes[1].toLowerCase()
  const rotulos = host.split('.')
  const ultimo = rotulos.at(-1)
  if (rotulos.length < 2 || !rotulos.every((rotulo) => ROTULO.test(rotulo))) return null
  // Nenhum domínio público termina num rótulo que começa com número; os endereços IP, sim.
  if (/^\d/.test(ultimo) || ultimo === 'localhost') return null
  return { host }
}

module.exports = { lerEnderecoPublico }
