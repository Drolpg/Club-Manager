// Pede a senha no terminal sem mostrá-la. Ela fica só na memória do processo.

// Com acento, a senha muda conforme a codificação do terminal e a chave não abriria em outra máquina.
const senhaServe = (senha) => /^[\x20-\x7e]{14,}$/.test(senha) && senha.trim() === senha

function pedirSenha(pergunta, entrada = process.stdin, saida = process.stdout) {
  if (!entrada.isTTY || !entrada.setRawMode) {
    return Promise.reject(
      new Error('Este terminal mostraria a senha. Use o PowerShell ou, no Git Bash, ponha winpty na frente.'),
    )
  }
  return new Promise((resolver, recusar) => {
    let senha = ''
    const terminar = (acao) => {
      entrada.off('data', ler)
      entrada.setRawMode(false)
      entrada.pause()
      saida.write('\n')
      acao()
    }
    const ler = (parte) => {
      if (parte.startsWith('\u001b')) return
      for (const letra of parte) {
        if (letra === '\u0003') return terminar(() => recusar(new Error('Cancelado.')))
        if (letra === '\r' || letra === '\n') return terminar(() => resolver(senha))
        if (letra === '\b' || letra === '\u007f') {
          if (senha) saida.write('\b \b')
          senha = senha.slice(0, -1)
        } else {
          senha += letra
          saida.write('*')
        }
      }
    }
    saida.write(pergunta)
    entrada.setEncoding('utf8')
    entrada.setRawMode(true)
    entrada.resume()
    entrada.on('data', ler)
  })
}

module.exports = { pedirSenha, senhaServe }
