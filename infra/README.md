# Infraestrutura: passo a passo

Como pôr o Club Manager no ar numa conta da AWS, publicar versões, voltar atrás, restaurar uma cópia, trocar de
conta e desmontar tudo.

## O que existe aqui

| Arquivo | Para que serve |
| --- | --- |
| `alertas.yaml` | Avisos de custo por e-mail. É sempre o primeiro a subir e o último a sair |
| `servidor.yaml` | O servidor, o IP fixo, o lugar das cópias e as permissões |
| `prever.sh` | Mostra o que mudaria, sem mudar |
| `subir.sh` | Cria ou atualiza |
| `segredos.sh` | Guarda as senhas, cifradas, na AWS |
| `copiar.sh` | Faz, baixa ou envia uma cópia de segurança |
| `restaurar.sh` | Ensaia ou faz a volta de uma cópia |
| `desmontar.sh` | Apaga |
| `servidor/` | O que roda dentro do servidor. Não é para rodar no seu computador |

Todos os roteiros mostram a conta e a região e só agem depois que você digita a confirmação pedida. Se a conta
mostrada não for a esperada, aperte Enter: nada acontece.

## Antes de começar

No Windows, abra o **Git Bash** na pasta do projeto. Você precisa da CLI da AWS, versão 2.32 ou mais nova.

1. Na conta da AWS: verificação em duas etapas no usuário raiz, e um usuário próprio, também com ela. Não entre
   em "Organizations": isso muda o plano gratuito para pago.
2. Entre na conta. A sessão dura até 12 horas; vencida, repita:

   ```text
   aws login --profile <perfil>
   ```

3. Copie `infra/exemplo.env` para `infra/local/<perfil>.env` (o nome do arquivo é o do perfil) e preencha. Essa
   pasta fica só no seu computador.
4. Crie o nome gratuito do site no Dynu (`dynu.com`), com a terminação `mywire.org`. O nome fica em registro
   público, por causa do certificado. Algumas redes bloqueiam endereços gratuitos: antes de cadastrar, rode
   `nslookup mywire.org` na rede de quem vai usar e no 4G. Se só falhar na rede, ela bloqueia, e o caminho é um
   domínio próprio.
5. Crie uma conta de e-mail só para o sistema, com verificação em duas etapas e uma senha de aplicativo.

## Subir pela primeira vez

### 1. Alertas de custo

Ponha `AVISO_DE_TESTE=sim` no seu arquivo e rode:

```text
bash infra/prever.sh alertas --perfil <perfil>
bash infra/subir.sh alertas --perfil <perfil>
```

Espere o e-mail de teste (pode levar até um dia; veja também o lixo eletrônico). **Não siga sem ele.** Quando
chegar, volte para `AVISO_DE_TESTE=nao` e rode `subir.sh alertas` de novo, para apagar o aviso de teste.

O alerta avisa, não freia: os dados da AWS chegam com horas de atraso. Anote no seu calendário a data em que o
plano gratuito termina, com um mês de antecedência.

### 2. Senhas

```text
bash infra/segredos.sh --perfil <perfil>
```

A senha do banco e a chave do sistema são sorteadas. As outras você digita, e elas não aparecem na tela. O
servidor de e-mail tem a forma `smtp://usuario:senha@servidor:587`. Se o usuário tiver `@`, escreva `%40` no
lugar.

### 3. Servidor

A branch de publicação precisa já conter esta pasta.

```text
bash infra/prever.sh servidor --perfil <perfil>
bash infra/subir.sh servidor --perfil <perfil>
```

No fim aparecem o IP e os valores do passo 5. O servidor leva uns cinco minutos para se preparar.

### 4. Apontar o endereço

No painel do Dynu, ponha no endereço IPv4 do nome o IP mostrado, e deixe o IPv6 desligado. O IP é fixo: não é
preciso instalar o programa de atualização deles. No Google Cloud, no ID de cliente do login, acrescente
`https://<endereço>` em "Origens JavaScript autorizadas".

### 5. Preparar o GitHub (uma vez)

Em Settings, Environments, crie o ambiente `producao`:

- **Required reviewers:** quem aprova cada publicação;
- **Deployment branches:** só a branch de publicação. Esta trava é essencial: a AWS confia no ambiente, e é o
  ambiente que limita a branch;
- **Secrets:** `AWS_PAPEL` (o valor `PapelDoCi`), `AWS_INSTANCIA` (o valor `Instancia`) e `ENDERECO`;
- **Variables**, só se mudou o padrão: `AWS_REGIAO` e `AWS_DOCUMENTO` (`<PROJETO>-publicar`).

### 6. Publicar

Em Actions, escolha `deploy`, "Run workflow", com o campo vazio. Depois das verificações, aprove.

**Só na primeira vez**, a publicação falha ao baixar as imagens, porque o GitHub as cria privadas. No seu perfil do
GitHub, em Packages, abra `club-manager-api` e `club-manager-web` e mude a visibilidade para pública. Depois, em
Actions, use "Re-run failed jobs".

Se o erro for ao entrar na AWS, o GitHub pode estar enviando o nome do repositório em outro formato. Veja o valor
`sub` recusado no CloudTrail (evento `AssumeRoleWithWebIdentity`), copie-o para `ASSUNTO_DO_OIDC` e rode
`subir.sh servidor` de novo.

### 7. Criar o primeiro administrador

No console da AWS, em Systems Manager, Session Manager, abra uma sessão no servidor e rode:

```text
sudo docker exec -it club-manager-api-1 python manage.py criar_admin
```

Use uma senha longa e aleatória: o site fica aberto à internet.

### 8. Ensaiar antes de usar

Faça uma cópia e ensaie a restauração (abaixo). Confira também se o site abre com o cadeado, se o login do Google
funciona e se um e-mail chega.

## Publicar uma versão nova

Actions, `deploy`, "Run workflow", campo vazio, e aprovar. Antes de trocar, o servidor copia o banco e os anexos.
Se a versão nova não responder e não tiver mudado a estrutura do banco, ele volta sozinho à anterior.

Se falhar, o motivo está no console da AWS, em Systems Manager, Run Command, Command history.

## Voltar atrás

**Sem mudança na estrutura do banco:** Actions, `deploy`, com o SHA da versão boa (os 40 caracteres do commit). Os
dados não mudam.

**Com mudança na estrutura do banco:** o servidor recusa o SHA antigo, porque ele não entende os dados novos. Há
dois caminhos:

- **Restaurar a cópia feita logo antes daquela publicação.** O sistema volta também à versão daquela hora. O que
  foi registrado depois se perde.
- **Corrigir para a frente:** publicar uma versão nova com o conserto. Não perde nada; prefira este se o site
  estiver utilizável.

Desfazer só a migração, mantendo os dados, é trabalho para quem conhece o código: ela é desfeita com a versão nova
ainda no ar, e só depois se publica o SHA antigo.

## Cópias de segurança

O servidor copia tudo todo dia, às 4h40, e guarda por 14 dias.

```text
bash infra/copiar.sh --perfil <perfil>                      faz uma agora e lista as que existem
bash infra/copiar.sh --perfil <perfil> --baixar <cópia>     traz para infra/local/copias/
```

Baixe uma por mês: se a conta da AWS fechar, as cópias de lá vão junto. A cópia tem todos os dados do sistema;
guarde em lugar protegido. Ninguém avisa se a cópia diária falhar: confira a lista quando for baixar.

## Restaurar

**Ensaio, todo mês.** Não mexe em nada: restaura num banco temporário, compara a contagem de cada tabela, confere
o arquivo dos anexos e diz quanto tempo levou.

```text
bash infra/restaurar.sh --perfil <perfil>                   lista as cópias
bash infra/restaurar.sh --perfil <perfil> <cópia>           ensaia
```

Uma vez, abra também um anexo de dentro de uma cópia baixada (`anexos.tar.gz`).

**De verdade.** O site para por alguns minutos, e o que foi registrado depois da cópia sai do sistema.

```text
bash infra/restaurar.sh --perfil <perfil> <cópia> --valer
```

O banco anterior não é apagado: fica guardado com o nome `antes_…`, mostrado no fim. Depois de conferir tudo,
apague-o numa sessão do Session Manager, porque ele ocupa disco e tem dados:

```text
sudo docker exec club-manager-db-1 psql -U clubmanager -d postgres -c 'drop database antes_…'
```

## Mudar alguma coisa

- **Endereço, branch ou outro valor:** mude em `infra/local/<perfil>.env`, rode `prever.sh servidor`,
  `subir.sh servidor` e publique de novo.
- **Uma senha:** rode `segredos.sh` e publique de novo. A senha do banco não muda por aqui.
- **Na prévia, se `Servidor` aparecer com `Replacement` igual a `True`, pare:** significa trocar a máquina e perder o
  disco. O `subir.sh` protege contra isso, e a atualização falharia.

## Trocar de conta da AWS

O site fica fora do ar do passo 3 ao 5. O endereço, o login do Google e o aplicativo continuam os mesmos.

1. Na conta nova, faça "Antes de começar" com um perfil novo e suba os alertas, as senhas e o servidor.
2. Desligue o deploy: em Actions, `deploy`, "Disable workflow".
3. Na conta antiga, numa sessão do Session Manager, pare a entrada de dados e faça a última cópia. Depois, baixe-a:

   ```text
   sudo docker stop club-manager-web-1 club-manager-worker-1
   bash infra/copiar.sh --perfil <perfil antigo>
   bash infra/copiar.sh --perfil <perfil antigo> --baixar <cópia>
   ```

   A primeira linha é na sessão do servidor; as outras duas, no Git Bash.
4. Aponte o endereço para o IP novo. Troque os três segredos do ambiente `producao` pelos da conta nova, religue o
   `deploy` e publique. O sistema sobe vazio.
5. Leve a cópia e restaure:

   ```text
   bash infra/copiar.sh --perfil <perfil novo> --enviar <cópia>
   bash infra/restaurar.sh --perfil <perfil novo> <cópia> --valer
   ```

6. Confira o login, um anexo, um e-mail e o aplicativo.
7. Só depois de alguns dias, desmonte a conta antiga.

A chave do sistema é outra na conta nova: todos precisam entrar de novo no site, e os links de senha já enviados
param de valer.

## Desmontar

1. Baixe a última cópia.
2. Em Actions, desligue o `deploy`.
3. Apague o servidor. O roteiro pergunta, à parte, se apaga também as cópias e as senhas, e lista o que sobrou:

   ```text
   bash infra/desmontar.sh servidor --perfil <perfil>
   ```

4. Dias depois, com o custo parado, apague os alertas:

   ```text
   bash infra/desmontar.sh alertas --perfil <perfil>
   ```

## O que cada permissão pode fazer

| Quem | Pode | Por que não menos |
| --- | --- | --- |
| Servidor | Manter o canal do Session Manager e do Run Command | A AWS não aceita recurso específico nestas quatro ações |
| Servidor | Dizer que está vivo, só como instância desta conta e região | O nome da instância só existe depois do papel |
| Servidor | Ler os parâmetros deste projeto | É de onde vêm o endereço e as senhas |
| Servidor | Gravar, ler e listar em `backups/`. Não pode apagar | Copiar e restaurar. A expiração é do próprio bucket, que guarda versões |
| GitHub | Pedir a publicação de um SHA, neste servidor | É o deploy. Nenhum outro comando é aceito |
| GitHub | Ler o resultado de comandos, só nesta região | A AWS não aceita recurso específico nesta ação |

O servidor só publica commits que já estão na branch de publicação. Os contêineres não alcançam as permissões do
servidor.
