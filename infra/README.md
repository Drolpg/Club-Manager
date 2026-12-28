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
| `recomecar.sh` | Tira os lançamentos do teste; ficam os usuários e as configurações |
| `desmontar.sh` | Apaga |
| `servidor/` | O que roda dentro do servidor. Não é para rodar no seu computador |
| `testes/` | Conferências com contêineres, que o GitHub roda sozinho |

Todos os roteiros mostram a conta e a região e só agem depois que você digita a confirmação pedida. Se a conta
mostrada não for a esperada, aperte Enter: nada acontece. Se ela for diferente da `CONTA` do seu arquivo, o
roteiro para sozinho.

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

A impressão digital da chave que assina o aplicativo é o SHA-256 do certificado, mostrado pelo comando que monta a
release. Não é segredo, mas só se muda aqui: é ela que impede publicar pelo site um APK de outra chave. Sem ela,
publicar versões do aplicativo fica desligado, e o resto funciona.

### 3. Travar o GitHub (uma vez, antes do servidor)

O papel que o próximo passo cria na AWS confia no ambiente `producao` do GitHub. Por isso o ambiente, com as
travas, vem **antes** dele. Em Settings, Environments, crie `producao`. Se ele já existir, não confie: o GitHub cria
sozinho, sem trava nenhuma, o ambiente que um fluxo citar. Confira uma a uma:

- **Required reviewers:** quem aprova cada publicação;
- **Allow administrators to bypass:** desmarcado;
- **Deployment branches and tags:** "Selected branches and tags", com exatamente dois itens: a branch `main` e a tag
  `v*`.

O `deploy` começa conferindo o aprovador e esses dois itens, e para se faltar ou sobrar algum. A passagem dos
administradores ele não confere.

Proteja a `main` e confira quem pode escrever no repositório: o servidor aceita qualquer commit que esteja nela. Em
Settings, Rules, convém uma regra que impeça mudar ou apagar as tags `v*`.

### 4. Servidor

```text
bash infra/prever.sh servidor --perfil <perfil>
bash infra/subir.sh servidor --perfil <perfil>
```

No fim, o roteiro liga a proteção contra exclusão, confere que ela ficou ligada e mostra o IP e os valores do
passo 6. Se ele parar no meio, rode de novo, mesmo que a pilha já esteja pronta: é ele que liga a proteção.

O servidor leva uns cinco minutos para se preparar. Se depois de quinze a publicação ainda responder que ele está se
preparando, veja o motivo numa sessão do Session Manager: `sudo tail -n 50 /var/log/cloud-init-output.log`. Como nada
foi publicado ainda, o mais simples é desmontar o servidor e subir outro.

### 5. Apontar o endereço

No painel do Dynu, ponha no endereço IPv4 do nome o IP mostrado, e deixe o IPv6 desligado. O IP é fixo: não é
preciso instalar o programa de atualização deles. No Google Cloud, no ID de cliente do login, acrescente
`https://<endereço>` em "Origens JavaScript autorizadas".

### 6. Ligar o GitHub ao servidor

Acrescente os valores **no ambiente** `producao`, já travado, e não nos segredos do repositório, que qualquer branch
lê:

- **Secrets:** `AWS_PAPEL` (o valor `PapelDoCi`), `AWS_INSTANCIA` (o valor `Instancia`) e `ENDERECO`;
- **Variables**, só se mudou o padrão: `AWS_REGIAO` e `AWS_DOCUMENTO` (`<PROJETO>-publicar`).

### 7. Publicar

Faça o primeiro release, como em "Publicar uma versão nova", abaixo.

**Só na primeira vez**, a publicação falha ao baixar as imagens, porque o GitHub as cria privadas. No seu perfil do
GitHub, em Packages, abra `club-manager-api` e `club-manager-web` e mude a visibilidade para pública. Depois, em
Actions, use "Re-run failed jobs".

Se o erro for ao entrar na AWS, o GitHub pode estar enviando o nome do repositório em outro formato. Veja o valor
`sub` recusado no CloudTrail (evento `AssumeRoleWithWebIdentity`), copie-o para `ASSUNTO_DO_OIDC` e rode
`subir.sh servidor` de novo. A AWS exige também que o pedido venha da `main` ou de uma tag `v*`.

### 8. Criar o primeiro administrador

No console da AWS, em Systems Manager, Session Manager, abra uma sessão no servidor e rode:

```text
sudo docker exec -it club-manager-api-1 python manage.py criar_admin
```

Use uma senha longa e aleatória e um nome de usuário que não se adivinhe. O site fica aberto à internet, e quem
souber o nome consegue bloquear a conta por alguns minutos, errando a senha.

### 9. Ensaiar antes de usar

Faça uma cópia e ensaie a restauração (abaixo). Confira também se o site abre com o cadeado, se o login do Google
funciona e se um e-mail chega.

## Publicar uma versão nova

Quem publica é a **tag**. Abrir ou aceitar um PR, e fazer merge na `main`, não publica nada.

1. Abra um PR de release da `dev` para a `main`. Espere as verificações e faça o merge, com a aprovação do dono.
2. Escolha o número, `vX.Y.Z`: o último sobe em correção, o do meio em novidade, o primeiro em mudança que quebra algo.
3. Crie a tag no commit do merge. No GitHub: Releases, "Draft a new release", "Create new tag", **com `main` em
   "Target"**, e "Publish release". Ou pelo Git:

   ```text
   git fetch origin
   git tag -a vX.Y.Z origin/main -m "vX.Y.Z"
   git push origin vX.Y.Z
   ```

4. O `deploy` começa sozinho em Actions. Ele confere as travas e se o commit está na `main`, e repete as verificações.
5. Aprove duas vezes: a primeira compila e guarda as imagens; a segunda publica no servidor. Sem os cliques, nada
   vai ao ar.

Não mude uma tag de lugar. Se algo saiu errado, corrija e crie a próxima. Se só a publicação falhou, por rede por
exemplo, use "Re-run failed jobs" na mesma execução.

Antes de trocar, o servidor copia o banco e os anexos. Se a versão nova não responder e não tiver mudado a estrutura
do banco, ele volta sozinho à anterior.

Se falhar, o motivo está no console da AWS, em Systems Manager, Run Command, Command history.

## Voltar atrás

**Sem mudança na estrutura do banco:** Actions, `deploy`, "Run workflow", com a branch `main` e o SHA da versão boa: os
40 caracteres do commit, que aparecem ao abrir a tag dela no GitHub. Aqui é uma aprovação só. Os dados não mudam. O
servidor usa as mesmas imagens daquela vez, e só aceita uma versão que já esteve nele. Este botão serve só para isto,
e só aparece quando o `deploy.yml` está na branch padrão do repositório.

**Com mudança na estrutura do banco:** o servidor recusa o SHA antigo, porque ele não entende os dados novos. Há
dois caminhos:

- **Restaurar a cópia feita logo antes daquela publicação.** O sistema volta também à versão daquela hora. O que
  foi registrado depois se perde.
- **Corrigir para a frente:** publicar uma versão nova com o conserto. Não perde nada; prefira este se o site
  estiver utilizável.

Desfazer só a migração, mantendo os dados, é trabalho para quem conhece o código: ela é desfeita com a versão nova
ainda no ar, e só depois se publica o SHA antigo.

## Cópias de segurança

O servidor copia tudo todo dia, às 4h40. Cada cópia vence em 14 dias, **exista ou não uma mais nova**: se a rotina
parar por duas semanas, não sobra nenhuma.

Se a cópia diária falhar, o servidor manda um e-mail para `EMAIL_DOS_ALERTAS`, pela conta de e-mail do próprio
sistema, sem custo. Se passar de 48 horas sem cópia, a publicação seguinte sobe a versão, mas termina em vermelho.
Nada disso avisa se o servidor ou o e-mail estiverem parados. Por isso, **toda semana**, liste as cópias; o roteiro
avisa se a mais nova passou de 48 horas:

```text
bash infra/restaurar.sh --perfil <perfil>
```

Se a rotina parou, veja o motivo numa sessão do Session Manager, com `sudo journalctl -u club-manager-copia`.

```text
bash infra/copiar.sh --perfil <perfil>                      lista as que existem e faz uma agora
bash infra/copiar.sh --perfil <perfil> --baixar <cópia>     traz para infra/local/copias/
```

Baixe uma por mês: se a conta da AWS fechar, as cópias de lá vão junto. A cópia tem todos os dados do sistema;
guarde em lugar protegido.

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

**Contas anonimizadas.** Quem foi anonimizado depois da cópia não volta: o roteiro anonimiza essas contas de novo
antes de os dados entrarem no ar. Se não conseguir, nada é trocado. Ele sabe quem são pelo banco em uso e pelas
cópias que estão na AWS: cada uma leva uma lista só com códigos e datas.

- Se há alguma conta anonimizada, fica no ar a versão de agora, e não a da cópia.
- A versão no ar precisa saber anonimizar. Se você voltou a uma antiga, publique a mais nova antes de restaurar.
- **Logo depois de anonimizar alguém, faça uma cópia** (`bash infra/copiar.sh --perfil <perfil>`). Se o servidor se
  perder antes da próxima, ninguém mais sabe que aquela conta tinha de sair.
- Nomes e e-mails corrigidos depois da cópia voltam ao que eram: refaça à mão.
- Guardam os dados de antes, e não vencem sozinhos: os bancos `antes_…` e `antes_do_recomeco_…`, e as cópias que
  você baixou. Apague-os. As cópias na AWS vencem em 14 dias, e a lista vai com elas: uma cópia baixada e enviada
  de novo a um servidor novo, depois disso, traz a pessoa de volta.

O banco anterior não é apagado: fica guardado com o nome `antes_…`, mostrado no fim. Depois de conferir tudo,
apague-o numa sessão do Session Manager, porque ele ocupa disco e tem dados:

```text
sudo docker exec club-manager-db-1 psql -U clubmanager -d postgres -c 'drop database antes_…'
```

## Recomeçar sem os lançamentos do teste

Para quando o teste do clube acabar e os dados reais forem começar. Nada é apagado do banco em uso, que recusa isso
de propósito: o roteiro monta outro banco, sem os lançamentos, confere e troca os dois de nome.

- **Fica:** contas, com senha, login do Google e papel; convites; cargos, setores e permissões; marca e estilos;
  categorias, motivos e chaves Pix; preferências de aviso; a auditoria disso tudo; e os documentos que você disser.
- **Sai:** cobranças, recorrências, pagamentos, entradas, pedidos, saídas, eventos, comunicados, avisos, relatórios,
  a auditoria deles e os outros documentos. Saem também as sessões: **todos entram de novo**, no site e no
  aplicativo.

A lista, tabela por tabela, é `servidor/recomeco.txt`. Uma tabela nova que não estiver nela para o roteiro.

O roteiro roda no servidor: a versão no ar precisa já trazê-lo.

**1. Ensaie.** O site continua no ar, e nada muda. O ensaio mostra a contagem de cada tabela, antes e depois, e o
código, o tipo e a data de cada documento. O código é também o fim do endereço da página do documento:

```text
bash infra/recomecar.sh --perfil <perfil>
bash infra/recomecar.sh --perfil <perfil> --documento <código>
```

Repita `--documento` para cada um que fica. O ensaio marca com `FICA` os que você disse.

**2. Para valer.** Avise a todos antes: o site para por alguns minutos. O roteiro pede que você digite o endereço do
site e, antes de tudo, faz uma cópia de segurança. Se ela ou qualquer conferência falhar, nada é trocado e o sistema
volta ao ar como estava.

```text
bash infra/recomecar.sh --perfil <perfil> --documento <código> --valer
```

Se nenhum documento fica, use `--nenhum-documento`. No fim, o roteiro mostra o código da cópia e o nome do banco
guardado, `antes_do_recomeco_…`. Anote os dois, e baixe a cópia, porque ela vence em 14 dias:

```text
bash infra/copiar.sh --perfil <perfil> --baixar <cópia>
```

**Voltar atrás.** Restaure essa cópia, como em "Restaurar". Voltam os lançamentos do teste, e sai o que foi
registrado depois do recomeço.

**3. Dias depois, apague o banco guardado.** Ele ocupa disco e tem dados. Até aqui, os arquivos do teste continuam no
servidor, sem que ninguém os alcance pelo sistema; este passo apaga também os que só o banco guardado cita. É preciso
digitar o nome dele:

```text
bash infra/recomecar.sh --perfil <perfil> --apagar antes_do_recomeco_…
```

As cópias de segurança com os dados do teste vencem sozinhas, 14 dias depois de feitas. A que você baixou fica no seu
computador até você apagá-la.

## Trocar o e-mail de quem perdeu a senha e o e-mail

Quem ainda entra no e-mail antigo não precisa disto: cria outra senha em "Esqueci a senha", e o administrador pede
a troca em "Usuários". Este comando é para quem perdeu os dois. O link que ele envia **não pede a senha**:
confirme antes, fora do sistema, quem é a pessoa e qual é o endereço. Na mesma sessão do servidor em que se cria o
administrador:

```text
sudo docker exec -it club-manager-api-1 python manage.py trocar_email <nome de usuário>
```

O comando pede o endereço novo duas vezes, na tela; ele não vai no comando, para não ficar no histórico do terminal.
O link vale 24 horas e uma vez, o endereço antigo é avisado, e o pedido fica na auditoria. Se a mensagem não chegar,
rode de novo: o link anterior deixa de valer.

## Conferir as chaves Pix já gravadas

A API recusa, desde a v1.4.0, a chave com algarismos de outra escrita, que parecem comuns e não são. Uma vez, depois
de publicar essa versão, confira as que já estavam gravadas, na mesma sessão do servidor:

```text
sudo docker exec club-manager-api-1 python manage.py conferir_chaves_pix
```

O comando não muda nada e não mostra as chaves. Se acusar alguma ativa, cadastre-a de novo em "Chaves Pix",
digitando, e desative a antiga.

## Atualizar o servidor, todo mês

Nada atualiza o sistema do servidor sozinho, e ele fica aberto à internet. Uma vez por mês, faça uma cópia
(`copiar.sh`) e, numa sessão do Session Manager:

```text
sudo dnf check-release-update
sudo dnf upgrade --releasever=<versão mostrada>
sudo reboot
```

O site sai do ar por alguns minutos. Depois, confira se ele abre e, no servidor, se `sudo docker ps` mostra os cinco
contêineres.

As imagens do PostgreSQL e do Redis são fixadas pelo resumo (`sha256`) em `compose.prod.yaml`, e também não mudam
sozinhas. Para atualizá-las, veja o resumo novo com `docker buildx imagetools inspect postgres:18-alpine`, troque-o
num pull request e publique.

**Docker Compose:** mudar `VERSAO_DO_COMPOSE` no seu arquivo não o atualiza; só reinicia o servidor. Atualize à mão,
no servidor, com a versão e o SHA-256 copiados da página da versão. Se a segunda linha não responder `OK`, pare:

```text
curl -fsSL -o /tmp/compose https://github.com/docker/compose/releases/download/v<versão>/docker-compose-linux-aarch64
echo "<sha256>  /tmp/compose" | sha256sum --check
sudo install -m 755 /tmp/compose /usr/local/lib/docker/cli-plugins/docker-compose
sudo docker compose version
```

## Versões do aplicativo

Os APKs publicados pelo site ficam num volume próprio (`aplicativo-data`), que **não** vai na cópia diária: o
registro vai, com o banco, e o arquivo está na máquina que o gerou. Depois de restaurar noutra máquina, a versão deixa
de ser oferecida até o administrador enviar o mesmo arquivo de novo.

Para conferir um APK antes de publicar, do mesmo jeito que o servidor confere, em `backend/`:

```text
uv run python manage.py conferir_apk <arquivo> --settings=config.settings_test --impressao <SHA-256> --endereco https://<endereço>
```

A impressão digital também vai no `https://<endereço>/.well-known/assetlinks.json`, que faz o Android abrir no app os
links de acesso. O Android a lê ao instalar ou atualizar o app: grave-a e publique o servidor antes.

## Mudar alguma coisa

- **Endereço ou outro valor:** mude em `infra/local/<perfil>.env`, rode `prever.sh servidor`, `subir.sh servidor` e
  publique de novo. Deixe `BRANCH_DE_PUBLICACAO` em `main`: o `deploy` só aceita ela.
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

1. Baixe a cópia mais nova. O roteiro confere que ela está inteira neste computador antes de apagar.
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
| GitHub | Pedir a publicação de um SHA e do resumo das imagens, neste servidor | É o deploy. Nenhum outro comando é aceito |
| GitHub | Ler o resultado de comandos, só nesta região | A AWS não aceita recurso específico nesta ação |

A AWS só aceita o GitHub quando o pedido vem do ambiente `producao` e da `main` ou de uma tag `v*`. O servidor só
publica commits que já estão na `main`, e baixa as imagens pelo resumo que o próprio deploy calculou. Os contêineres
não alcançam as permissões do servidor.
