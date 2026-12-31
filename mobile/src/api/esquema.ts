// Gerado por scripts/contrato.mjs a partir de backend/openapi.yaml. Nunca edite à mão:
// rode `npm run contrato` em mobile/.

export interface paths {
    "/api/v1/acesso/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ações gerais de acesso
         * @description O que quem pergunta pode administrar em acesso agora: `gerenciar_usuarios` e `gerenciar_convites`. Quem não tem nenhuma recebe a lista vazia, e não 403. Cada comando continua conferido na própria rota.
         */
        get: operations["acesso_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/cadastros/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cadastrar-se pelo convite, pelo app
         * @description Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site.
         */
        post: operations["acesso_app_cadastros_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/cadastros/google/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cadastrar-se pelo convite com o Google, pelo app
         * @description Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site.
         */
        post: operations["acesso_app_cadastros_google_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/convites/consultar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Consultar convite pelo app
         * @description Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site.
         */
        post: operations["acesso_app_convites_consultar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/senhas/recuperar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Pedir a recuperação de senha pelo app
         * @description Responde sempre 204, exista a conta ou não.
         */
        post: operations["acesso_app_senhas_recuperar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/senhas/redefinir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Redefinir a senha pelo app
         * @description Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site.
         */
        post: operations["acesso_app_senhas_redefinir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/sessao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A sessão do aplicativo atual
         * @description Entrar com senha (POST, aberto); ver e encerrar a sessão atual (GET e DELETE, só com o token).
         *
         *     Os autenticadores são escolhidos pelo método: nenhum no POST, só o do token no GET e no DELETE. O cookie
         *     do site nunca é lido neste caminho, e o DELETE nunca encerra a sessão do site.
         */
        get: operations["acesso_app_sessao_retrieve"];
        put?: never;
        /**
         * Entrar no app com senha
         * @description Entrar com senha (POST, aberto); ver e encerrar a sessão atual (GET e DELETE, só com o token).
         *
         *     Os autenticadores são escolhidos pelo método: nenhum no POST, só o do token no GET e no DELETE. O cookie
         *     do site nunca é lido neste caminho, e o DELETE nunca encerra a sessão do site.
         */
        post: operations["acesso_app_sessao_create"];
        /**
         * Sair do app
         * @description Entrar com senha (POST, aberto); ver e encerrar a sessão atual (GET e DELETE, só com o token).
         *
         *     Os autenticadores são escolhidos pelo método: nenhum no POST, só o do token no GET e no DELETE. O cookie
         *     do site nunca é lido neste caminho, e o DELETE nunca encerra a sessão do site.
         */
        delete: operations["acesso_app_sessao_destroy"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/sessao/google/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Entrar no app com o Google
         * @description Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site.
         */
        post: operations["acesso_app_sessao_google_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/verificacoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Verificar o e-mail pelo app
         * @description Base das rotas abertas do app: sem autenticação, sem CSRF, e o mesmo limite por IP das do site.
         */
        post: operations["acesso_app_verificacoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/app/verificacoes/reenviar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reenviar o link de verificação pelo app
         * @description Responde sempre 204, exista a conta ou não.
         */
        post: operations["acesso_app_verificacoes_reenviar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/cadastros/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cadastrar-se pelo convite
         * @description Base das rotas que qualquer pessoa pode chamar: exigem o token CSRF e contam para o limite por IP.
         */
        post: operations["acesso_cadastros_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/cadastros/google/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cadastrar-se pelo convite com o Google
         * @description Base das rotas que qualquer pessoa pode chamar: exigem o token CSRF e contam para o limite por IP.
         */
        post: operations["acesso_cadastros_google_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/configuracao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Configuração pública do acesso
         * @description O que o site precisa saber antes do login. Não traz nada sensível.
         */
        get: operations["acesso_configuracao_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/convites/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar convites */
        get: operations["acesso_convites_list"];
        put?: never;
        /** Gerar convite */
        post: operations["acesso_convites_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/convites/{convite_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico de um convite */
        get: operations["acesso_convites_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/convites/{convite_id}/regenerar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Regenerar convite */
        post: operations["acesso_convites_regenerar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/convites/{convite_id}/revogar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Revogar convite */
        post: operations["acesso_convites_revogar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/convites/consultar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Consultar convite
         * @description Diz ao site se um link de convite ainda vale, antes de mostrar o formulário de cadastro.
         */
        post: operations["acesso_convites_consultar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/senhas/recuperar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Pedir a recuperação de senha
         * @description Responde sempre 204, exista a conta ou não.
         */
        post: operations["acesso_senhas_recuperar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/senhas/redefinir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Redefinir a senha
         * @description Base das rotas que qualquer pessoa pode chamar: exigem o token CSRF e contam para o limite por IP.
         */
        post: operations["acesso_senhas_redefinir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/sessao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Quem está logado
         * @description A sessão de quem está usando o site: consultar, entrar e sair.
         */
        get: operations["acesso_sessao_retrieve"];
        put?: never;
        /**
         * Entrar com senha
         * @description A sessão de quem está usando o site: consultar, entrar e sair.
         */
        post: operations["acesso_sessao_create"];
        /**
         * Sair
         * @description A sessão de quem está usando o site: consultar, entrar e sair.
         */
        delete: operations["acesso_sessao_destroy"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/sessao/google/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Entrar com o Google
         * @description Base das rotas que qualquer pessoa pode chamar: exigem o token CSRF e contam para o limite por IP.
         */
        post: operations["acesso_sessao_google_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/sessoes-do-aplicativo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Minhas sessões do aplicativo */
        get: operations["acesso_sessoes_do_aplicativo_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/sessoes-do-aplicativo/{sessao_id}/encerrar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Encerrar uma das minhas sessões do aplicativo */
        post: operations["acesso_sessoes_do_aplicativo_encerrar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/sessoes-do-aplicativo/encerrar-todas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Sair de todos os aparelhos */
        post: operations["acesso_sessoes_do_aplicativo_encerrar_todas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/telefone/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description O usuário troca o próprio telefone. A rota não tem `usuario_id`: o alvo é sempre quem está logado. */
        post: operations["acesso_telefone_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/trocas-de-email/confirmar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirmar a troca de e-mail
         * @description Com o link e a senha da conta. Encerra todas as sessões dela, inclusive a de quem confirma. A senha errada volta no campo `senha`, com 400.
         */
        post: operations["acesso_trocas_de_email_confirmar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/trocas-de-email/consultar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Consultar o link da troca de e-mail
         * @description O link vencido, usado, cancelado ou de conta desativada responde sempre igual.
         */
        post: operations["acesso_trocas_de_email_consultar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar usuários
         * @description Por nome. `busca` procura no nome, no nome de usuário e no e-mail.
         */
        get: operations["acesso_usuarios_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/anonimizar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Anonimizar um usuário
         * @description Só de conta desativada, sem cobrança nem saída em andamento, e nunca a de quem pede. **Não tem volta:** o nome, o nome de usuário, o e-mail, o telefone e o vínculo com o Google saem do cadastro, e os registros antigos passam a mostrar um marcador. A senha errada volta no campo `senha`, com 400.
         */
        post: operations["acesso_usuarios_anonimizar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar, reativar, dar e tirar o papel de admin. A ação vem da rota (`acao`). */
        post: operations["acesso_usuarios_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/excluir-cadastro/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Excluir um cadastro que aguarda verificação
         * @description **Não tem volta.** O nome de usuário e o e-mail ficam livres, e o convite que a pessoa usou continua usado. Quem já verificou o e-mail nunca é excluído: é desativado.
         */
        post: operations["acesso_usuarios_excluir_cadastro_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico de um usuário */
        get: operations["acesso_usuarios_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/nome/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Corrigir o nome de um usuário
         * @description De conta ativa ou desativada, inclusive a de quem pede. O nome novo aparece também nos registros antigos. Só a conta ativa é avisada, por e-mail. Até 5 correções por hora por conta e 20 por quem pede.
         */
        post: operations["acesso_usuarios_nome_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar, reativar, dar e tirar o papel de admin. A ação vem da rota (`acao`). */
        post: operations["acesso_usuarios_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/reenviar-verificacao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reenviar o link de verificação de um usuário
         * @description Só de quem aguarda verificação, e dentro das 24 horas do cadastro, que não são estendidas. Confirma o pedido, e não a entrega. Até 3 por hora por conta, somados aos da própria pessoa, e 20 por quem pede.
         */
        post: operations["acesso_usuarios_reenviar_verificacao_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/remover-admin/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar, reativar, dar e tirar o papel de admin. A ação vem da rota (`acao`). */
        post: operations["acesso_usuarios_remover_admin_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/sessoes-do-aplicativo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Sessões do aplicativo de um usuário */
        get: operations["acesso_usuarios_sessoes_do_aplicativo_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/sessoes-do-aplicativo/{sessao_id}/encerrar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Encerrar uma sessão do aplicativo de um usuário */
        post: operations["acesso_usuarios_sessoes_do_aplicativo_encerrar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/sessoes-do-aplicativo/encerrar-todas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Encerrar todas as sessões do aplicativo de um usuário */
        post: operations["acesso_usuarios_sessoes_do_aplicativo_encerrar_todas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/tornar-admin/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar, reativar, dar e tirar o papel de admin. A ação vem da rota (`acao`). */
        post: operations["acesso_usuarios_tornar_admin_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/usuarios/{usuario_id}/trocar-email/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Pedir a troca do e-mail de um usuário
         * @description Nada muda ainda: o endereço novo recebe um link, que só conclui com a senha da conta, e o atual recebe um aviso. Um pedido novo cancela o anterior. Até 3 pedidos por hora por conta e por endereço novo, e 10 por quem pede.
         */
        post: operations["acesso_usuarios_trocar_email_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/verificacoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Verificar o e-mail
         * @description Base das rotas que qualquer pessoa pode chamar: exigem o token CSRF e contam para o limite por IP.
         */
        post: operations["acesso_verificacoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/acesso/verificacoes/reenviar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reenviar o link de verificação
         * @description Responde sempre 204, exista a conta ou não.
         */
        post: operations["acesso_verificacoes_reenviar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aplicativo/assetlinks/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Declara o aplicativo que abre os links de acesso do clube
         * @description O proxy a entrega em `/.well-known/assetlinks.json`, no formato que o Android lê. Sem a impressão digital da chave no servidor, responde 404, e os links seguem no navegador.
         */
        get: operations["aplicativo_links"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aplicativo/versao-atual/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Consulta a versão do aplicativo oferecida agora
         * @description `versao` é nula se não há nenhuma para baixar. `atualizar` só é verdadeiro se `codigo` vier e for menor que o da versão oferecida: quem decide é o servidor, e não o aplicativo.
         */
        get: operations["aplicativo_versao_atual"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aplicativo/versoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lista as versões do aplicativo, da mais nova para a mais antiga
         * @description Inclusive as retiradas. `limite` vai de 1 a 50, e sem ele são 20 por vez.
         */
        get: operations["aplicativo_versoes"];
        put?: never;
        /**
         * Publica uma versão do aplicativo
         * @description O servidor confere a assinatura do arquivo inteiro e lê dele o pacote, a versão e o código; nada disso é digitado. Recusas: `ASSINATURA_DO_APLICATIVO_INVALIDA`, `APLICATIVO_INVALIDO`, `APLICATIVO_DE_OUTRO_ENDERECO` e `PUBLICACAO_DO_APLICATIVO_DESLIGADA` (422) e `VERSAO_DO_APLICATIVO_ANTIGA` (409). Acima de 60 MB, o proxy recusa antes, com 413.
         */
        post: operations["aplicativo_publicar"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aplicativo/versoes/{versao_id}/arquivo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Baixa o APK da versão oferecida
         * @description Só a versão atual. Qualquer outra responde 404, também a que foi retirada.
         */
        get: operations["aplicativo_arquivo"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aplicativo/versoes/{versao_id}/retirar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Retira uma versão do aplicativo, com motivo
         * @description Deixa de oferecer uma versão. O registro e o arquivo ficam.
         */
        post: operations["aplicativo_retirar"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ações gerais em aprovações
         * @description O que quem pergunta pode ver ou iniciar em aprovações agora. `ver_solicitacoes`: vê a fila e a lista de solicitações. Quem não vê a gestão recebe a lista vazia, e não 403. Cada comando continua conferido na própria rota.
         */
        get: operations["aprovacoes_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/fila/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Fila de pendências
         * @description As solicitações em análise que quem pergunta pode decidir, da que espera há mais tempo.
         */
        get: operations["aprovacoes_fila_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/motivos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Motivos de decisão
         * @description Os ativos, por tipo de decisão e texto. `todos=1` traz também os inativos (só o admin).
         */
        get: operations["aprovacoes_motivos_list"];
        put?: never;
        /** Criar motivo */
        post: operations["aprovacoes_motivos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/motivos/{motivo_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativa ou reativa um motivo de decisão; `acao` vem da rota. */
        post: operations["aprovacoes_motivos_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/motivos/{motivo_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Editar motivo
         * @description Edita o texto de um motivo de decisão.
         */
        post: operations["aprovacoes_motivos_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/motivos/{motivo_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativa ou reativa um motivo de decisão; `acao` vem da rota. */
        post: operations["aprovacoes_motivos_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lista de solicitações
         * @description Da mais recente para a mais antiga. `antes` é o ID da última recebida; `limite` vai de 1 a 50 (padrão 20). `minhas=1` traz só as que quem pergunta enviou. `busca` procura no resumo.
         */
        get: operations["aprovacoes_solicitacoes_listar"];
        put?: never;
        /**
         * Enviar solicitação
         * @description Cria a solicitação em análise, com a versão 1. O conteúdo é validado pelo módulo dono do tipo. Quem pode aprovar o tipo e não tem auto-aprovação indica outro aprovador.
         */
        post: operations["aprovacoes_solicitacoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhe da solicitação */
        get: operations["aprovacoes_solicitacoes_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/aprovar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Aprovar a solicitação */
        post: operations["aprovacoes_solicitacoes_aprovar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/cancelar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancelar a solicitação */
        post: operations["aprovacoes_solicitacoes_cancelar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/contestar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Contestar a solicitação */
        post: operations["aprovacoes_solicitacoes_contestar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Editar a solicitação aprovada */
        post: operations["aprovacoes_solicitacoes_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da solicitação */
        get: operations["aprovacoes_solicitacoes_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/reabrir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reabrir a solicitação recusada */
        post: operations["aprovacoes_solicitacoes_reabrir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/recusar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Recusar a solicitação */
        post: operations["aprovacoes_solicitacoes_recusar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/reenviar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reenviar com o conteúdo corrigido */
        post: operations["aprovacoes_solicitacoes_reenviar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/solicitacoes/{solicitacao_id}/retirar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Retirar da análise */
        post: operations["aprovacoes_solicitacoes_retirar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/tipos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Tipos de solicitação registrados */
        get: operations["aprovacoes_tipos_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/aprovacoes/tipos-de-decisao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Tipos de decisão */
        get: operations["aprovacoes_tipos_de_decisao_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ações gerais na comunicação
         * @description O que quem pergunta pode ver ou iniciar na comunicação agora: `ver_documentos`, `enviar_documento`, `registrar_ata`, `ver_feed`, `publicar_comunicado` e `ver_despublicados`. Quem não lê a gestão recebe a lista vazia, e não 403. Cada comando continua conferido na própria rota.
         */
        get: operations["comunicacao_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/categorias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Categorias de documento */
        get: operations["comunicacao_categorias_list"];
        put?: never;
        /** Criar categoria de documento */
        post: operations["comunicacao_categorias_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/categorias/{categoria_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desativar categoria de documento */
        post: operations["comunicacao_categorias_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/categorias/{categoria_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Renomear categoria de documento */
        post: operations["comunicacao_categorias_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/categorias/{categoria_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reativar categoria de documento */
        post: operations["comunicacao_categorias_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comentarios/{comentario_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Editar o próprio comentário */
        post: operations["comunicacao_comentarios_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comentarios/{comentario_id}/ocultar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ocultar o comentário (o autor, sem motivo; a gerência, com motivo) */
        post: operations["comunicacao_comentarios_ocultar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comentarios/{comentario_id}/reexibir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reexibir o comentário */
        post: operations["comunicacao_comentarios_reexibir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * O feed: fixados (só na primeira página) e os demais
         * @description `busca` procura no título e no texto. `tipo` e `busca` valem também para os fixados.
         */
        get: operations["comunicacao_comunicados_listar"];
        put?: never;
        /** Publicar comunicado ou pauta */
        post: operations["comunicacao_comunicados_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhe do comunicado */
        get: operations["comunicacao_comunicados_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/comentarios/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Comentários do comunicado, do mais antigo ao mais novo */
        get: operations["comunicacao_comunicados_comentarios_retrieve"];
        put?: never;
        /** Comentar */
        post: operations["comunicacao_comunicados_comentarios_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/desafixar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desafixar o comunicado */
        post: operations["comunicacao_comunicados_desafixar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/despublicar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Despublicar o comunicado */
        post: operations["comunicacao_comunicados_despublicar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Editar o comunicado */
        post: operations["comunicacao_comunicados_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/fixar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Fixar o comunicado */
        post: operations["comunicacao_comunicados_fixar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/reacao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reagir, trocar ou (repetindo o tipo) retirar a reação */
        post: operations["comunicacao_comunicados_reacao_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/reacao/retirar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Retirar a reação */
        post: operations["comunicacao_comunicados_reacao_retirar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/{comunicado_id}/republicar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Republicar o comunicado */
        post: operations["comunicacao_comunicados_republicar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/comunicados/despublicados/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Comunicados despublicados que o ator pode ver */
        get: operations["comunicacao_comunicados_despublicados_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A aba de documentos, com filtros */
        get: operations["comunicacao_documentos_listar"];
        put?: never;
        /** Enviar documento */
        post: operations["comunicacao_documentos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/{documento_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhe do documento */
        get: operations["comunicacao_documentos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/{documento_id}/arquivar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Arquivar o documento */
        post: operations["comunicacao_documentos_arquivar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/{documento_id}/arquivo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** O arquivo da versão vigente */
        get: operations["comunicacao_documentos_arquivo_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/{documento_id}/desarquivar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desarquivar o documento */
        post: operations["comunicacao_documentos_desarquivar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/{documento_id}/versoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enviar nova versão do documento */
        post: operations["comunicacao_documentos_versoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/{documento_id}/versoes/{numero}/arquivo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** O arquivo de uma versão */
        get: operations["comunicacao_documentos_versoes_arquivo_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/documentos/atas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Registrar ata */
        post: operations["comunicacao_documentos_atas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/comunicacao/referencias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Referências para os formulários da comunicação */
        get: operations["comunicacao_referencias_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Histórico de eventos, com filtros
         * @description `busca` procura no título e no local.
         */
        get: operations["eventos_listar"];
        put?: never;
        /** Propor um evento */
        post: operations["eventos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhe do evento */
        get: operations["eventos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/cancelar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancelar o evento */
        post: operations["eventos_cancelar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Editar o evento */
        post: operations["eventos_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico de auditoria do evento */
        get: operations["eventos_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/orcamento/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Abrir o orçamento do evento */
        post: operations["eventos_orcamento_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/presenca/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Responder vou ou não vou */
        post: operations["eventos_presenca_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/reabrir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reabrir o evento recusado */
        post: operations["eventos_reabrir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/{evento_id}/realizar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirmar que o evento aconteceu */
        post: operations["eventos_realizar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ações gerais em eventos
         * @description O que quem pergunta pode ver ou iniciar em eventos agora: `ver_eventos` e `propor_evento`. Quem não lê a gestão recebe a lista vazia, e não 403. Cada comando continua conferido na própria rota.
         */
        get: operations["eventos_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/calendario/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Calendário do mês: publicados e realizados */
        get: operations["eventos_calendario_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/categorias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Categorias de evento */
        get: operations["eventos_categorias_list"];
        put?: never;
        /** Criar categoria de evento */
        post: operations["eventos_categorias_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/categorias/{categoria_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desativar categoria de evento */
        post: operations["eventos_categorias_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/categorias/{categoria_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Renomear categoria de evento */
        post: operations["eventos_categorias_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/categorias/{categoria_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reativar categoria de evento */
        post: operations["eventos_categorias_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/eventos/referencias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Referências para os formulários de evento */
        get: operations["eventos_referencias_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ações gerais no financeiro
         * @description O que quem pergunta pode ver ou iniciar no financeiro agora: `ver_cobrancas`, `criar_cobranca` e `criar_cobrancas_em_lote`. Quem não vê a gestão nem cria cobranças recebe a lista vazia, e não 403. Cada comando continua conferido na própria rota.
         */
        get: operations["financeiro_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/caixa/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Visão consolidada do caixa */
        get: operations["financeiro_caixa_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/categorias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar categorias financeiras */
        get: operations["financeiro_categorias_list"];
        put?: never;
        /** Criar categoria financeira */
        post: operations["financeiro_categorias_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/categorias/{categoria_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desativar categoria financeira */
        post: operations["financeiro_categorias_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/categorias/{categoria_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da categoria financeira */
        get: operations["financeiro_categorias_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/categorias/{categoria_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reativar categoria financeira */
        post: operations["financeiro_categorias_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/categorias/{categoria_id}/renomear/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Renomear categoria financeira */
        post: operations["financeiro_categorias_renomear_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/chaves-pix/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar chaves Pix */
        get: operations["financeiro_chaves_pix_list"];
        put?: never;
        /** Cadastrar chave Pix */
        post: operations["financeiro_chaves_pix_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/chaves-pix/{chave_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desativar chave Pix */
        post: operations["financeiro_chaves_pix_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/chaves-pix/{chave_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Editar chave Pix */
        post: operations["financeiro_chaves_pix_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/chaves-pix/{chave_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da chave Pix */
        get: operations["financeiro_chaves_pix_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/chaves-pix/{chave_id}/marcar-padrao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Marcar chave Pix como padrão */
        post: operations["financeiro_chaves_pix_marcar_padrao_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/chaves-pix/{chave_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reativar chave Pix */
        post: operations["financeiro_chaves_pix_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar todas as cobranças (gestão)
         * @description `busca` procura na descrição.
         */
        get: operations["financeiro_cobrancas_listar"];
        put?: never;
        /** Criar cobrança avulsa */
        post: operations["financeiro_cobrancas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhar cobrança */
        get: operations["financeiro_cobrancas_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/cancelar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancelar cobrança */
        post: operations["financeiro_cobrancas_cancelar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/estornar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Estornar cobrança paga */
        post: operations["financeiro_cobrancas_estornar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da cobrança */
        get: operations["financeiro_cobrancas_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/isentar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Isentar cobrança */
        post: operations["financeiro_cobrancas_isentar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/justificar-divida/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Justificar dívida após convocação (devedor) */
        post: operations["financeiro_cobrancas_justificar_divida_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/manter-divida/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Manter dívida após convocação */
        post: operations["financeiro_cobrancas_manter_divida_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/pagamentos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Registrar pagamento de cobrança */
        post: operations["financeiro_cobrancas_pagamentos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/pagamentos/{pagamento_id}/comprovante/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Baixar comprovante privado */
        get: operations["financeiro_cobrancas_pagamentos_comprovante_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/perdoar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Perdoar cobrança atrasada */
        post: operations["financeiro_cobrancas_perdoar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/questionamento/decidir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decidir questionamento aberto */
        post: operations["financeiro_cobrancas_questionamento_decidir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/questionar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Questionar cobrança (devedor) */
        post: operations["financeiro_cobrancas_questionar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/recibo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Emitir recibo PDF da cobrança paga */
        get: operations["financeiro_cobrancas_recibo_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/rejeitar-pagamento/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rejeitar pagamento */
        post: operations["financeiro_cobrancas_rejeitar_pagamento_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/renegociar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Renegociar cobrança atrasada em parcelas */
        post: operations["financeiro_cobrancas_renegociar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/{cobranca_id}/validar-pagamento/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validar pagamento */
        post: operations["financeiro_cobrancas_validar_pagamento_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cobrancas/lote/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Criar cobranças em lote */
        post: operations["financeiro_cobrancas_lote_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cotacoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enviar arquivo de cotação */
        post: operations["financeiro_cotacoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/cotacoes/{cotacao_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Baixar cotação */
        get: operations["financeiro_cotacoes_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar entradas sem devedor e devoluções
         * @description `busca` procura na origem.
         */
        get: operations["financeiro_entradas_listar"];
        put?: never;
        /** Registrar entrada sem devedor */
        post: operations["financeiro_entradas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/{entrada_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhar entrada */
        get: operations["financeiro_entradas_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/{entrada_id}/comprovante/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Baixar comprovante privado da entrada */
        get: operations["financeiro_entradas_comprovante_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/{entrada_id}/estornar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Estornar entrada validada */
        post: operations["financeiro_entradas_estornar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/{entrada_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da entrada */
        get: operations["financeiro_entradas_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/{entrada_id}/rejeitar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rejeitar entrada */
        post: operations["financeiro_entradas_rejeitar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/{entrada_id}/validar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validar entrada */
        post: operations["financeiro_entradas_validar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/entradas/resumo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Resumo consolidado das entradas validadas
         * @description Soma as validadas que a lista mostra com os mesmos filtros. `busca` procura na origem.
         */
        get: operations["financeiro_entradas_resumo_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/estornos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar lançamentos de estorno */
        get: operations["financeiro_estornos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/gastos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Abrir solicitação estruturada de gasto */
        post: operations["financeiro_gastos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/lancamentos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lançamentos (cobranças, entradas, saídas e estornos) com filtros
         * @description A lista de lançamentos da aba Financeiro, para quem lê os dados de gestão (RF-104). `busca` procura na descrição e na contraparte.
         */
        get: operations["financeiro_lancamentos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/minhas-cobrancas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar cobranças do próprio usuário */
        get: operations["financeiro_minhas_cobrancas_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/pessoas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar pessoas para escolha no financeiro
         * @description Devolve apenas id e nome das pessoas elegíveis para a finalidade pedida (`devedor` para quem pode criar cobranças; `recebedor` para quem tem cobrança própria pagável). Quem está fora do escopo recebe a lista vazia.
         */
        get: operations["financeiro_pessoas_listar"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/recorrencias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar recorrências financeiras */
        get: operations["financeiro_recorrencias_list"];
        put?: never;
        /** Criar recorrência financeira */
        post: operations["financeiro_recorrencias_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/recorrencias/{recorrencia_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Desativar recorrência */
        post: operations["financeiro_recorrencias_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/recorrencias/{recorrencia_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Editar recorrência financeira */
        post: operations["financeiro_recorrencias_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/recorrencias/{recorrencia_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da recorrência */
        get: operations["financeiro_recorrencias_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/referencias-gastos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Categorias, setores e pessoas para gastos e saídas */
        get: operations["financeiro_referencias_gastos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar saídas e filas operacionais
         * @description `busca` procura na descrição.
         */
        get: operations["financeiro_saidas_listar"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalhar saída */
        get: operations["financeiro_saidas_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/complementos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Solicitar complemento de recurso para saída em conferência */
        post: operations["financeiro_saidas_complementos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/devolucoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Registrar devolução de sobra vinculada à saída */
        post: operations["financeiro_saidas_devolucoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/devolver-prestacao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Devolver prestação de contas para ajuste */
        post: operations["financeiro_saidas_devolver_prestacao_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/envios/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Registrar envio de recurso para a saída */
        post: operations["financeiro_saidas_envios_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/envios/{envio_id}/comprovante/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Baixar comprovante de envio */
        get: operations["financeiro_saidas_envios_comprovante_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/estornar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Estornar saída liquidada */
        post: operations["financeiro_saidas_estornar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da saída */
        get: operations["financeiro_saidas_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/liquidar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Liquidar saída após fechamento de contas */
        post: operations["financeiro_saidas_liquidar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/prestacoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enviar prestação de contas da saída */
        post: operations["financeiro_saidas_prestacoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/saidas/{saida_id}/prestacoes/{prestacao_id}/comprovante/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Baixar comprovante de prestação */
        get: operations["financeiro_saidas_prestacoes_comprovante_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/suspensoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar suspensões de recorrência */
        get: operations["financeiro_suspensoes_list"];
        put?: never;
        /** Criar suspensão temporária de cobrança recorrente */
        post: operations["financeiro_suspensoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/suspensoes/{suspensao_id}/encerrar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Encerrar suspensão vigente */
        post: operations["financeiro_suspensoes_encerrar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financeiro/suspensoes/{suspensao_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Histórico da suspensão */
        get: operations["financeiro_suspensoes_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Situação do serviço
         * @description Usado pelo balanceador e pelo compose para saber se a API e o banco respondem.
         */
        get: operations["health_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Consulta pública da identidade visual vigente e temas derivados
         * @description Leitura pública da identidade vigente e atualização protegida por `marca.gerenciar`.
         */
        get: operations["marca_retrieve"];
        /**
         * Atualiza nome, cores, tema padrão e vínculos de ativos da marca
         * @description Leitura pública da identidade vigente e atualização protegida por `marca.gerenciar`.
         */
        put: operations["marca_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lista as ações gerais disponíveis no módulo de marca
         * @description O que quem pergunta pode administrar no módulo de marca agora (`gerenciar_marca`). Quem não pode gerenciar a marca recebe a lista vazia, e não 403. Cada operação continua conferida na própria rota e no serviço.
         */
        get: operations["marca_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/ativos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Envia imagem PNG ou WebP para um slot de marca
         * @description Envio autenticado e validado de ativos PNG/WebP.
         */
        post: operations["marca_ativos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/ativos/{ativo_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Entrega binária segura de ativo de marca atualmente vinculado
         * @description Entrega pública controlada dos ativos atualmente vinculados à configuração vigente.
         */
        get: operations["marca_ativos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/estilos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lista os estilos do clube, com os ativos primeiro
         * @description Os ativos na ordem do seletor e, depois, os desativados, do mais novo ao mais antigo.
         */
        get: operations["marca_estilos_list"];
        put?: never;
        /**
         * Cria um estilo do clube, já ativo
         * @description Com dois estilos ativos, responde 409 (`LIMITE_DE_ESTILOS_ATIVOS`); com o nome de outro ativo, 409 (`NOME_DE_ESTILO_EM_USO`). O nome aparece na leitura pública da marca.
         */
        post: operations["marca_estilos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/estilos/{estilo_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Desativa um estilo, sem apagá-lo
         * @description Tira o estilo da leitura pública e libera a vaga.
         */
        post: operations["marca_estilos_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/estilos/{estilo_id}/editar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Edita o nome, o fundo e a cor de um estilo
         * @description Edição do nome, do fundo e da cor, também do estilo desativado.
         */
        post: operations["marca_estilos_editar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/estilos/{estilo_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reativa um estilo desativado
         * @description Volta com os mesmos dados, se houver vaga e o nome estiver livre.
         */
        post: operations["marca_estilos_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/estilos/previa/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Calcula a prévia de um estilo, sem gravar
         * @description `cor_ajustada` é o tom que os textos usam quando a cor informada não daria leitura; nulo sem ajuste. `sinal_parecido` é `ERRO`, `AVISO` ou `OK`; nulo se a cor não lembra nenhuma situação.
         */
        get: operations["marca_estilos_previa_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lista o histórico de alterações e uploads da marca
         * @description Do mais novo para o mais antigo. `antes` é o ID do último registro recebido; `limite` vai de 1 a 50, e só com `antes` são 20. Sem nenhum dos dois, a resposta é a de antes das páginas, que o app já instalado lê: uma lista com o histórico inteiro, em que os registros não trazem `id`.
         */
        get: operations["marca_historico_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/marca/restaurar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Restaura o padrão neutro e desvincula ativos sem apagá-los
         * @description Restauração da identidade visual ao padrão neutro.
         */
        post: operations["marca_restaurar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notificacoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Caixa de entrada
         * @description As notificações do usuário, da mais recente para a mais antiga. `antes` é o ID da última recebida; `limite` vai de 1 a 50 (padrão 20). `nao_lidas=1` traz só as não lidas.
         */
        get: operations["notificacoes_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notificacoes/{notificacao_id}/ler/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Abrir (marcar como lida) uma notificação */
        post: operations["notificacoes_ler_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notificacoes/aparelhos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Registrar o aparelho para push
         * @description Só com o token de acesso de uma sessão do aplicativo; a sessão do site recebe 403.
         */
        post: operations["notificacoes_aparelhos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notificacoes/ler-todas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Marcar todas como lidas */
        post: operations["notificacoes_ler_todas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notificacoes/preferencias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Minhas preferências de alerta */
        get: operations["notificacoes_preferencias_retrieve"];
        /**
         * Alterar minhas preferências de alerta
         * @description Só as chaves enviadas mudam. Nenhuma desliga o registro da notificação.
         */
        put: operations["notificacoes_preferencias_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notificacoes/resumo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Quantidade de não lidas e a última que chegou */
        get: operations["notificacoes_resumo_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/acoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ações gerais de permissões
         * @description O que quem pergunta pode administrar em permissões agora: `gerenciar_cargos`, `gerenciar_setores` e `gerenciar_permissoes`. Quem não tem nenhuma recebe a lista vazia, e não 403. Cada comando continua conferido na própria rota.
         */
        get: operations["permissoes_acoes_gerais"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/cargos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Lista e cria cargos ou setores; `modelo` vem da rota. */
        get: operations["permissoes_cargos_list"];
        put?: never;
        /** @description Lista e cria cargos ou setores; `modelo` vem da rota. */
        post: operations["permissoes_cargos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/cargos/{item_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar ou reativar um cargo ou setor; `modelo` e `acao` vêm da rota. */
        post: operations["permissoes_cargos_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/cargos/{item_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Histórico de um cargo ou setor
         * @description O histórico de um cargo ou setor; `modelo` vem da rota.
         */
        get: operations["permissoes_cargos_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/cargos/{item_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar ou reativar um cargo ou setor; `modelo` e `acao` vêm da rota. */
        post: operations["permissoes_cargos_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/cargos/{item_id}/renomear/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Renomear um cargo ou setor; `modelo` vem da rota. */
        post: operations["permissoes_cargos_renomear_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/catalogo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Catálogo de permissões */
        get: operations["permissoes_catalogo_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/concessoes/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Concessões ativas */
        get: operations["permissoes_concessoes_list"];
        put?: never;
        /**
         * Conceder permissão
         * @description Responde 201 se criou e 200 se o alvo já tinha a permissão.
         */
        post: operations["permissoes_concessoes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/concessoes/{concessao_id}/revogar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Revogar concessão */
        post: operations["permissoes_concessoes_revogar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/minhas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Minhas permissões
         * @description O cargo, os setores e as permissões de quem pergunta. Nunca os de outra pessoa (CA-26).
         */
        get: operations["permissoes_minhas_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/referencias/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Referências de permissões
         * @description Cargos ativos, setores ativos e usuários ativos ordenados por nome, só com id e nome.
         */
        get: operations["permissoes_referencias"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/setores/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Lista e cria cargos ou setores; `modelo` vem da rota. */
        get: operations["permissoes_setores_list"];
        put?: never;
        /** @description Lista e cria cargos ou setores; `modelo` vem da rota. */
        post: operations["permissoes_setores_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/setores/{item_id}/desativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar ou reativar um cargo ou setor; `modelo` e `acao` vêm da rota. */
        post: operations["permissoes_setores_desativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/setores/{item_id}/historico/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Histórico de um cargo ou setor
         * @description O histórico de um cargo ou setor; `modelo` vem da rota.
         */
        get: operations["permissoes_setores_historico_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/setores/{item_id}/reativar/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Desativar ou reativar um cargo ou setor; `modelo` e `acao` vêm da rota. */
        post: operations["permissoes_setores_reativar_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/setores/{item_id}/renomear/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** @description Renomear um cargo ou setor; `modelo` vem da rota. */
        post: operations["permissoes_setores_renomear_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/usuarios/{usuario_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Classificação e permissões de um usuário */
        get: operations["permissoes_usuarios_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/usuarios/{usuario_id}/acesso-total/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Conceder acesso total a um usuário
         * @description Responde 201 se criou e 200 se o usuário já tinha acesso total ativo.
         */
        post: operations["permissoes_usuario_acesso_total"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/permissoes/usuarios/{usuario_id}/classificacao/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Classificar um diretor
         * @description `cargo_id` nulo tira o cargo, e os setores junto. Responde com o detalhe do usuário.
         */
        put: operations["permissoes_usuarios_classificacao_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/dashboard/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * O dashboard: completo ou básico, conforme quem pede
         * @description O completo para quem lê os dados de gestão; o básico para o ativo sem cargo (RF-102, RF-103).
         */
        get: operations["relatorios_dashboard_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/em-tela/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ver um relatório na tela
         * @description Os mesmos números do arquivo, sem formatação. Os parâmetros são os do tipo, como no pedido, com período de até 12 meses. Cada tabela traz até 100 linhas: com `tabela` e `a_partir_de`, vem só a parte seguinte dela. Não grava nada.
         */
        get: operations["relatorios_em_tela"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/pedidos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Os próprios pedidos, mais novos primeiro
         * @description Pedir um relatório (202, a geração é em segundo plano) e listar os próprios pedidos.
         */
        get: operations["relatorios_pedidos_listar"];
        put?: never;
        /**
         * Pedir um relatório
         * @description Pedir um relatório (202, a geração é em segundo plano) e listar os próprios pedidos.
         */
        post: operations["relatorios_pedidos_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/pedidos/{pedido_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** O próprio pedido */
        get: operations["relatorios_pedidos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/pedidos/{pedido_id}/arquivo/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Baixar o arquivo do relatório
         * @description O arquivo pronto, só de quem pediu, com `attachment`, `nosniff` e `private, no-store` (CA-09).
         */
        get: operations["relatorios_pedidos_arquivo_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/pedidos/{pedido_id}/repetir/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Repetir um pedido de relatório
         * @description Cria um pedido novo com tipo, formato e parâmetros de um pedido do próprio usuário (RF-168).
         */
        post: operations["relatorios_pedidos_repetir_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/perfil/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** O próprio perfil */
        get: operations["relatorios_meu_perfil"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/perfil/{usuario_id}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** O perfil do dono ou, para o admin, de outro usuário */
        get: operations["relatorios_perfil_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/perfil/{usuario_id}/cobrancas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Página das cobranças de um usuário */
        get: operations["relatorios_perfil_cobrancas_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/perfil/{usuario_id}/eventos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Página dos eventos de um usuário */
        get: operations["relatorios_perfil_eventos_retrieve"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/perfil/cobrancas/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Próxima página das próprias cobranças */
        get: operations["relatorios_minhas_cobrancas"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/perfil/eventos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Próxima página dos próprios eventos */
        get: operations["relatorios_meus_eventos"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/relatorios/tipos/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Os tipos de relatório que o usuário pode gerar
         * @description Os tipos que quem pede pode gerar; o diretor sem cargo só vê "Meus dados".
         */
        get: operations["relatorios_tipos_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AcessoAcoesGerais: {
            acoes: string[];
        };
        AcessoAtor: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        /** @description Uma ação do histórico de um item. `ator` é nulo para ações do sistema. */
        AcessoHistorico: {
            acao: string;
            ator: components["schemas"]["AcessoAtor"] | null;
            justificativa: string;
            /** Format: date-time */
            criado_em: string;
        };
        AcessoTotal: {
            concedido: boolean;
            /** Format: uuid */
            concessao_id: string | null;
        };
        AlvoDoLink: {
            namespace: string;
            package_name: string;
            sha256_cert_fingerprints: string[];
        };
        /**
         * @description * `CARGO` - CARGO
         *     * `SETOR` - SETOR
         *     * `USUARIO` - USUARIO
         * @enum {string}
         */
        AlvoTipoEnum: "CARGO" | "SETOR" | "USUARIO";
        /** @description A data do pedido e a confirmação. Sem campo de texto livre, para ninguém escrever o nome da pessoa. */
        AnonimizacaoRequest: {
            /**
             * Format: date
             * @description Quando a pessoa pediu. Até hoje.
             */
            pedido_em: string;
            /** @description O nome de usuário da conta, digitado para confirmar. */
            nome_de_usuario: string;
            /** @description A senha de quem está anonimizando. */
            senha: string;
        };
        /** @description O aparelho do app: o ID de instalação, a plataforma e o modelo (nunca o nome dado pelo dono). */
        AparelhoRequest: {
            /** Format: uuid */
            instalacao_id: string;
            plataforma: components["schemas"]["PlataformaEnum"];
            modelo: string;
        };
        AprovacoesAcoesGerais: {
            acoes: string[];
        };
        AprovacoesDetalhe: {
            /** Format: uuid */
            id: string;
            tipo: string;
            tipo_nome: string;
            tem_valor: boolean;
            situacao: string;
            solicitante: components["schemas"]["AprovacoesPessoa"];
            aprovador_indicado: components["schemas"]["AprovacoesPessoa"] | null;
            numero_da_versao_atual: number;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            atualizada_em: string;
            versoes: components["schemas"]["VersaoInfo"][];
            acoes: string[];
        };
        AprovacoesEdicaoRequest: {
            conteudo: unknown;
            /** @default  */
            justificativa: string;
        };
        /** @description Uma ação do histórico. `ator` é nulo para ações do sistema. */
        AprovacoesHistorico: {
            acao: string;
            ator: components["schemas"]["AprovacoesPessoa"] | null;
            justificativa: string;
            /** Format: date-time */
            criado_em: string;
        };
        AprovacoesPagina: {
            itens: components["schemas"]["ItemDaLista"][];
            tem_mais: boolean;
        };
        AprovacoesPessoa: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        Arquivo: {
            nome: string;
            mime: string;
            tamanho: number;
        };
        AtaEntradaRequest: {
            titulo: string;
            /** @default  */
            descricao: string;
            /** Format: date */
            data_da_reuniao?: string | null;
            /** Format: binary */
            arquivo?: string | null;
        };
        AtivoUploadSaida: {
            /** Format: uuid */
            id: string;
            tipo: string;
            mime: string;
            largura: number;
            altura: number;
            tamanho: number;
            url: string;
        };
        AtualizarMarcaEntradaRequest: {
            nome_do_clube: string;
            cor_primaria: string;
            cor_secundaria: string;
            cor_acento: string;
            tema_padrao: string;
            /** Format: uuid */
            escudo_id?: string | null;
            /** Format: uuid */
            simbolo_secundario_id?: string | null;
            icones?: {
                [key: string]: string | null;
            };
        };
        AvisoDeContraste: {
            tema: string;
            papel: string;
            cor_original: string;
            cor_ajustada: string;
            /** Format: double */
            contraste: number;
        };
        /** @description Cadastro pelo convite com o Google. O e-mail não é pedido: é sempre o que o Google confirmou. */
        CadastroGoogleDoAppRequest: {
            token: string;
            credencial: string;
            nome: string;
            nome_de_usuario: string;
            /** @default  */
            telefone: string;
            senha: string;
            aparelho: components["schemas"]["AparelhoRequest"];
        };
        /** @description Cadastro pelo convite com o Google. O e-mail não é pedido: é sempre o que o Google confirmou. */
        CadastroGoogleRequest: {
            token: string;
            credencial: string;
            nome: string;
            nome_de_usuario: string;
            /** @default  */
            telefone: string;
            senha: string;
        };
        /** @description Dados do cadastro pelo convite. Campos fora desta lista são ignorados; o sistema não pede CPF. */
        CadastroRequest: {
            token: string;
            nome: string;
            nome_de_usuario: string;
            /** @default  */
            telefone: string;
            email: string;
            senha: string;
        };
        CalendarioItem: {
            /** Format: uuid */
            id: string;
            titulo: string;
            /** Format: date-time */
            inicio: string;
            local: string;
            categoria_nome: string;
            situacao: string;
        };
        Cancelamento: {
            motivo: string;
            por: components["schemas"]["EventosPessoa"] | null;
            pelo_sistema: boolean;
            /** Format: date-time */
            em: string;
        };
        CancelamentoRequest: {
            motivo: string;
        };
        CancelarCobrancaRequest: {
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        CancelarRequest: {
            motivo: string;
        };
        CargoOuSetor: {
            /** Format: uuid */
            id: string;
            nome: string;
            ativo: boolean;
        };
        /** @description Um cargo ou setor com as ações disponíveis para quem consulta (RF-169, ADR-026). */
        CargoOuSetorComAcoes: {
            /** Format: uuid */
            id: string;
            nome: string;
            ativo: boolean;
            readonly acoes: string[];
        };
        Catalogo: {
            codigo: string;
            nome: string;
            descricao: string;
        };
        CategoriaDaReferencia: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        ChavePix: {
            /** Format: uuid */
            id: string;
            tipo: string;
            chave: string;
            nome_recebedor: string;
            cidade: string;
            padrao: boolean;
            ativa: boolean;
            /** Format: date-time */
            criada_em: string;
            readonly acoes: string[];
        };
        ClassificacaoEntradaRequest: {
            /** Format: uuid */
            cargo_id: string | null;
            setor_ids?: string[];
        };
        Cobranca: {
            /** Format: uuid */
            id: string;
            descricao: string;
            categoria_nome: string;
            valor: string;
            /** Format: date */
            vencimento: string;
            situacao: string;
            pagamentos: components["schemas"]["RelatoriosPagamento"][];
        };
        CobrancaDetalhe: {
            /** Format: uuid */
            id: string;
            devedor: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
            situacao: string;
            tem_questionamento_aberto: boolean;
            tem_convocacao_aberta: boolean;
            /** Format: uuid */
            recorrencia_id: string | null;
            competencia: string;
            /** Format: uuid */
            cobranca_origem_id: string | null;
            /** Format: date-time */
            criada_em: string;
            limite_de_inadimplencia: number;
            /** Format: uuid */
            chave_pix_id: string;
            pix_chave: string;
            pix_nome_recebedor: string;
            pix_cidade: string;
            pix_copia_e_cola: string;
            qrcode_svg: string;
            /** Format: date */
            pausada_por_questionamento_em: string | null;
            dias_pausados_inadimplencia: number;
            isencao: components["schemas"]["IsencaoInfo"] | null;
            cancelamento: components["schemas"]["RegistroDecisaoPor"] | null;
            perdao: components["schemas"]["RegistroDecisaoPor"] | null;
            /** Format: date-time */
            paga_em: string | null;
            /** Format: date-time */
            encerrada_em: string | null;
            /** Format: date-time */
            atualizada_em: string;
            pagamentos: components["schemas"]["FinanceiroPagamento"][];
            questionamentos: components["schemas"]["Questionamento"][];
            convocacao: components["schemas"]["Convocacao"] | null;
            renegociacao: components["schemas"]["Renegociacao"] | null;
            parcelas: components["schemas"]["CobrancaItem"][];
            estorno: components["schemas"]["EstornoResumo"] | null;
            acoes: string[];
        };
        CobrancaItem: {
            /** Format: uuid */
            id: string;
            devedor: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
            situacao: string;
            tem_questionamento_aberto: boolean;
            tem_convocacao_aberta: boolean;
            /** Format: uuid */
            recorrencia_id: string | null;
            competencia: string;
            /** Format: uuid */
            cobranca_origem_id: string | null;
            /** Format: date-time */
            criada_em: string;
        };
        ColunaDoRelatorio: {
            nome: string;
            /** @description TEXTO, DINHEIRO, DATA, INTEIRO ou SIM_NAO */
            tipo: string;
        };
        Comentario: {
            /** Format: uuid */
            id: string;
            autor: components["schemas"]["ComunicacaoPessoa"];
            texto: string;
            situacao: string;
            /** Format: date-time */
            criado_em: string;
            editado: boolean;
            /** Format: date-time */
            editado_em: string | null;
            oculto: components["schemas"]["Ocultacao"] | null;
            acoes: string[];
        };
        ComplementoAEnviar: {
            /** Format: uuid */
            id: string;
            /** Format: decimal */
            valor: string;
        };
        ComplementoCriado: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            saida_id: string;
            /** Format: uuid */
            solicitacao_id: string;
            /** Format: decimal */
            valor: string;
            situacao: string;
        };
        ComplementoSaida: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            solicitacao_id: string;
            /** Format: decimal */
            valor: string;
            situacao: string;
            /** Format: date-time */
            aprovado_em: string | null;
            /** Format: date-time */
            decidido_em: string | null;
            /** Format: date-time */
            criado_em: string;
            /** Format: uuid */
            envio_id: string | null;
        };
        ComunicacaoAcoesGerais: {
            acoes: string[];
        };
        ComunicacaoCategoria: {
            /** Format: uuid */
            id: string;
            nome: string;
            ativa: boolean;
            readonly acoes: string[];
        };
        ComunicacaoPessoa: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        ComunicacaoReferencias: {
            categorias: components["schemas"]["CategoriaDaReferencia"][];
            tipos: components["schemas"]["ItemDeReferencia"][];
            reacoes: components["schemas"]["ItemDeReferencia"][];
        };
        Comunicado: {
            /** Format: uuid */
            id: string;
            tipo: string;
            titulo: string;
            texto: string;
            autor: components["schemas"]["ComunicacaoPessoa"];
            situacao: string;
            fixado: boolean;
            /** Format: date-time */
            fixado_em: string | null;
            /** Format: date-time */
            publicado_em: string;
            editado: boolean;
            /** Format: date-time */
            editado_em: string | null;
            despublicado: components["schemas"]["Despublicacao"] | null;
            documentos: components["schemas"]["DocumentoDoComunicado"][];
            reacoes: components["schemas"]["Reacoes"];
            total_de_comentarios: number;
            acoes: string[];
        };
        ComunicadoEntradaRequest: {
            tipo: string;
            titulo: string;
            texto: string;
            documentos_ids?: string[];
        };
        ComunicadoLigado: {
            /** Format: uuid */
            id: string;
            titulo: string;
        };
        ComunicadoRecente: {
            /** Format: uuid */
            id: string;
            tipo: string;
            titulo: string;
            /** Format: date-time */
            publicado_em: string;
            fixado: boolean;
        };
        /** @description Uma concessão com o alvo e as ações disponíveis. Entra uma `ConcessaoInfo`, e não o modelo. */
        Concessao: {
            /** Format: uuid */
            id: string;
            permissao: string;
            alvo_tipo: string;
            alvo: components["schemas"]["_Alvo"];
            /** Format: date-time */
            concedida_em: string;
            /** Format: date-time */
            revogada_em: string | null;
            acoes: string[];
        };
        ConcessaoEntradaRequest: {
            permissao: string;
            alvo_tipo: components["schemas"]["AlvoTipoEnum"];
            /** Format: uuid */
            alvo_id: string;
        };
        Configuracao: {
            google_client_id: string | null;
        };
        /** @description O token e a senha da conta, que só o pedido feito no servidor dispensa. */
        ConfirmacaoDaTrocaDeEmailRequest: {
            token: string;
            /** @default  */
            senha: string;
        };
        ContestacaoRequest: {
            versao: number;
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
            mensagem: string;
            teto_sugerido?: string | null;
        };
        ConteudoRequest: {
            conteudo: unknown;
        };
        /** @description Um convite, sem o link: o token só existe na resposta de gerar ou regenerar. */
        Convite: {
            /** Format: uuid */
            id: string;
            readonly situacao: string;
            gerado_por: components["schemas"]["_QuemGerou"];
            /** Format: date-time */
            gerado_em: string;
            /** Format: date-time */
            expira_em: string;
            /** Format: date-time */
            usado_em: string | null;
            /** Format: date-time */
            revogado_em: string | null;
            readonly acoes: string[];
        };
        /** @description Um convite, sem o link: o token só existe na resposta de gerar ou regenerar. */
        ConviteGerado: {
            /** Format: uuid */
            id: string;
            readonly situacao: string;
            gerado_por: components["schemas"]["_QuemGerou"];
            /** Format: date-time */
            gerado_em: string;
            /** Format: date-time */
            expira_em: string;
            /** Format: date-time */
            usado_em: string | null;
            /** Format: date-time */
            revogado_em: string | null;
            readonly acoes: string[];
            /** @description Mostrado uma única vez. Envie ao convidado por fora. */
            link: string;
        };
        Convocacao: {
            /** Format: date-time */
            convocado_em: string;
            justificativa_do_devedor: string;
            /** Format: date-time */
            justificada_em: string | null;
            decisao: string | null;
            decidido_por: components["schemas"]["FinanceiroPessoa"] | null;
            motivo_texto: string;
            decisao_texto: string;
            /** Format: date-time */
            decidido_em: string | null;
        };
        Cotacao: {
            /** Format: uuid */
            id: string;
            nome: string;
            mime: string;
            tamanho: number;
            /** Format: date-time */
            criada_em: string;
        };
        CotacaoResumo: {
            /** Format: uuid */
            id: string;
            nome: string;
            disponivel: boolean;
        };
        CredencialGoogleDoAppRequest: {
            credencial: string;
            aparelho: components["schemas"]["AparelhoRequest"];
        };
        CredencialGoogleRequest: {
            credencial: string;
        };
        Dados: {
            /** Format: uuid */
            id: string;
            nome: string;
            nome_de_usuario: string;
            email: string;
            telefone: string;
            ativo: boolean;
            admin: boolean;
            /** Format: date-time */
            cadastrado_em: string;
            cargo: string | null;
            setores: string[];
        };
        Dashboard: components["schemas"]["DashboardCompleto"] | components["schemas"]["DashboardBasico"];
        DashboardBasico: {
            /**
             * @description BASICO (enum property replaced by openapi-typescript)
             * @enum {string}
             */
            tipo: "BASICO";
            classificacao_pendente: boolean;
            minhas_cobrancas: components["schemas"]["MinhasCobrancas"];
            notificacoes_nao_lidas: number;
        };
        /** @enum {string} */
        DashboardBasicoTipoEnum: "BASICO";
        DashboardCompleto: {
            /**
             * @description COMPLETO (enum property replaced by openapi-typescript)
             * @enum {string}
             */
            tipo: "COMPLETO";
            /** @description AAAA-MM */
            mes: string;
            meses: components["schemas"]["Meses"];
            do_mes: components["schemas"]["DoMes"];
            hoje: components["schemas"]["Hoje"];
            proximos_eventos: components["schemas"]["ProximoEvento"][];
            ultimos_comunicados: components["schemas"]["ComunicadoRecente"][];
            minhas_cobrancas: components["schemas"]["MinhasCobrancas"];
        };
        /** @enum {string} */
        DashboardCompletoTipoEnum: "COMPLETO";
        DecidirDividaRequest: {
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        DecidirEntradaRequest: {
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        DecidirPagamentoRequest: {
            /**
             * Format: uuid
             * @description O que a pessoa conferiu. Se já houver outro no lugar, a decisão é recusada com 409.
             */
            pagamento_id?: string;
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        DecidirQuestionamentoRequest: {
            /**
             * Format: uuid
             * @description O que a pessoa conferiu. Se já houver outro no lugar, a decisão é recusada com 409.
             */
            questionamento_id?: string;
            decisao: components["schemas"]["DecisaoEnum"];
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        /**
         * @description * `ISENTAR` - ISENTAR
         *     * `CANCELAR` - CANCELAR
         *     * `MANTER` - MANTER
         * @enum {string}
         */
        DecisaoEnum: "ISENTAR" | "CANCELAR" | "MANTER";
        DecisaoInfo: {
            tipo: string;
            aprovador: components["schemas"]["AprovacoesPessoa"];
            /** Format: uuid */
            motivo_id: string;
            motivo_texto: string;
            texto: string;
            mensagem: string;
            /** Format: decimal */
            teto_sugerido: string | null;
            aprovacao_propria: boolean;
            /** Format: date-time */
            criada_em: string;
        };
        DecisaoRequest: {
            versao: number;
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        Despublicacao: {
            /** Format: date-time */
            em: string | null;
            por: components["schemas"]["ComunicacaoPessoa"] | null;
            motivo: string;
        };
        DetalheDoDocumento: {
            /** Format: uuid */
            id: string;
            tipo: string;
            titulo: string;
            descricao: string;
            categoria: components["schemas"]["CategoriaDaReferencia"] | null;
            /** Format: date */
            data_da_reuniao: string | null;
            enviado_por: components["schemas"]["ComunicacaoPessoa"];
            situacao: string;
            versao_atual: number;
            arquivo: components["schemas"]["Arquivo"];
            /** Format: date-time */
            criado_em: string;
            acoes: string[];
            versoes: components["schemas"]["Versao"][];
            comunicados: components["schemas"]["ComunicadoLigado"][];
        };
        /** @description Classificação e permissões com origens. Entra um `DetalheDoUsuario`. */
        DetalheDoUsuario: {
            cargo: components["schemas"]["CargoOuSetor"] | null;
            setores: components["schemas"]["CargoOuSetor"][];
            permissoes: components["schemas"]["_PermissaoDoUsuario"][];
        };
        /** @description Detalhe do usuário para o admin: inclui `acesso_total` e `acoes` (RF-169, ADR-026). */
        DetalheDoUsuarioParaAdmin: {
            cargo: components["schemas"]["CargoOuSetor"] | null;
            setores: components["schemas"]["CargoOuSetor"][];
            permissoes: components["schemas"]["_PermissaoDoUsuario"][];
            acesso_total: components["schemas"]["AcessoTotal"];
            acoes: string[];
        };
        DevolucaoSaida: {
            /** Format: uuid */
            id: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            data: string;
            origem: string;
            evidencia_texto: string;
            situacao: string;
            registrada_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrada_em: string;
            decidido_por: components["schemas"]["FinanceiroPessoa"] | null;
            motivo_texto: string;
            decisao_texto: string;
            /** Format: date-time */
            decidido_em: string | null;
            comprovante_disponivel: boolean;
            comprovante_nome: string;
        };
        DevolverPrestacaoRequest: {
            /**
             * Format: uuid
             * @description O que a pessoa conferiu. Se já houver outro no lugar, a decisão é recusada com 409.
             */
            prestacao_id?: string;
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
        };
        DoMes: {
            /** Format: decimal */
            entradas: string;
            /** Format: decimal */
            saidas: string;
            /** Format: decimal */
            resultado: string;
            /** Format: decimal */
            saldo_acumulado: string;
            a_receber: components["schemas"]["QuantidadeETotal"];
            proporcao: components["schemas"]["ProporcaoDoMes"] | null;
        };
        Documento: {
            /** Format: uuid */
            id: string;
            tipo: string;
            titulo: string;
            descricao: string;
            categoria: components["schemas"]["CategoriaDaReferencia"] | null;
            /** Format: date */
            data_da_reuniao: string | null;
            enviado_por: components["schemas"]["ComunicacaoPessoa"];
            situacao: string;
            versao_atual: number;
            arquivo: components["schemas"]["Arquivo"];
            /** Format: date-time */
            criado_em: string;
            acoes: string[];
        };
        DocumentoDoComunicado: {
            /** Format: uuid */
            id: string;
            titulo: string;
            tipo: string;
            situacao: string;
        };
        DocumentoEntradaRequest: {
            titulo: string;
            /** @default  */
            descricao: string;
            /** Format: uuid */
            categoria_id?: string | null;
            /** Format: binary */
            arquivo?: string | null;
        };
        EdicaoDoComunicadoRequest: {
            titulo: string;
            texto: string;
            documentos_ids: string[];
        };
        EditarChavePixRequest: {
            tipo: components["schemas"]["TipoDeChavePixEnum"];
            chave: string;
            nome_recebedor: string;
            cidade: string;
        };
        EditarRecorrenciaRequest: {
            /** Format: uuid */
            categoria_id: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            dia_vencimento: number;
            mes_vencimento?: number | null;
            antecedencia_dias: number;
            limite_de_inadimplencia: number;
            /** Format: uuid */
            chave_pix_id: string | null;
        };
        EmAnalisePorTipo: {
            tipo: string;
            nome: string;
            quantidade: number;
        };
        EmailRequest: {
            email: string;
        };
        Encerradas: {
            encerradas: number;
        };
        Entrada: {
            /** Format: uuid */
            id: string;
            tipo: string;
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            /** Format: uuid */
            saida_id: string | null;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            data: string;
            origem: string;
            evidencia_texto: string;
            comprovante_disponivel: boolean;
            comprovante_nome: string;
            registrada_por: components["schemas"]["FinanceiroPessoa"];
            situacao: string;
            decidido_por: components["schemas"]["FinanceiroPessoa"] | null;
            motivo_texto: string;
            decisao_texto: string;
            /** Format: date-time */
            registrada_em: string;
            /** Format: date-time */
            decidido_em: string | null;
            estorno: components["schemas"]["EstornoResumo"] | null;
            acoes: string[];
        };
        EnvioRequest: {
            tipo: string;
            conteudo: unknown;
            /** Format: uuid */
            aprovador_indicado_id?: string | null;
        };
        EnvioSaida: {
            /** Format: uuid */
            id: string;
            /** Format: decimal */
            valor: string;
            /** Format: uuid */
            complemento_id: string | null;
            enviado_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            enviado_em: string;
            comprovante_disponivel: boolean;
            comprovante_nome: string;
        };
        /** @description O estilo como quem administra a marca o vê, ativo ou não. */
        EstiloDaGestao: {
            /** Format: uuid */
            id: string;
            nome: string;
            base: string;
            cor: string;
            tokens: {
                [key: string]: string;
            };
            marca_no_destaque: string;
            ativo: boolean;
            sinal_parecido: string | null;
        };
        /** @description O estilo ativo que qualquer pessoa lê: sem autor, datas nem avisos de quem administra. */
        EstiloDoClube: {
            /** Format: uuid */
            id: string;
            nome: string;
            base: string;
            cor: string;
            tokens: {
                [key: string]: string;
            };
            marca_no_destaque: string;
        };
        EstiloEntradaRequest: {
            nome: string;
            base: string;
            cor: string;
        };
        EstornoCobrancaResposta: {
            /** Format: uuid */
            id: string;
            alvo_tipo: string;
            /** Format: uuid */
            alvo_id: string;
            /** Format: decimal */
            valor: string;
            /** Format: uuid */
            motivo_id: string;
            motivo_texto: string;
            justificativa: string;
            registrado_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrado_em: string;
            registro: components["schemas"]["CobrancaDetalhe"];
        };
        EstornoEntradaResposta: {
            /** Format: uuid */
            id: string;
            alvo_tipo: string;
            /** Format: uuid */
            alvo_id: string;
            /** Format: decimal */
            valor: string;
            /** Format: uuid */
            motivo_id: string;
            motivo_texto: string;
            justificativa: string;
            registrado_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrado_em: string;
            registro: components["schemas"]["Entrada"];
        };
        EstornoItem: {
            /** Format: uuid */
            id: string;
            alvo_tipo: string;
            /** Format: uuid */
            alvo_id: string;
            /** Format: decimal */
            valor: string;
            /** Format: uuid */
            motivo_id: string;
            motivo_texto: string;
            justificativa: string;
            registrado_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrado_em: string;
        };
        EstornoResumo: {
            /** Format: uuid */
            id: string;
            /** Format: decimal */
            valor: string;
            motivo_texto: string;
            justificativa: string;
            registrado_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrado_em: string;
        };
        EstornoSaidaResposta: {
            /** Format: uuid */
            id: string;
            alvo_tipo: string;
            /** Format: uuid */
            alvo_id: string;
            /** Format: decimal */
            valor: string;
            /** Format: uuid */
            motivo_id: string;
            motivo_texto: string;
            justificativa: string;
            registrado_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrado_em: string;
            registro: components["schemas"]["SaidaDetalhe"];
        };
        Evento: {
            /** Format: uuid */
            id: string;
            titulo: string;
            /** Format: date-time */
            inicio: string;
            local: string;
            categoria_nome: string;
            situacao: string;
            papel: string;
            resposta: string | null;
        };
        EventoItem: {
            /** Format: uuid */
            id: string;
            titulo: string;
            /** Format: date-time */
            inicio: string;
            local: string;
            categoria_nome: string;
            situacao: string;
            /** Format: uuid */
            categoria_id: string;
            envolve_custo: boolean;
            /** Format: uuid */
            proponente_id: string;
        };
        EventosAcoesGerais: {
            acoes: string[];
        };
        EventosCategoria: {
            /** Format: uuid */
            id: string;
            nome: string;
            ativa: boolean;
            readonly acoes: string[];
        };
        EventosDetalhe: {
            /** Format: uuid */
            id: string;
            titulo: string;
            descricao: string;
            /** Format: date-time */
            inicio: string;
            local: string;
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            envolve_custo: boolean;
            situacao: string;
            /** Format: date-time */
            criado_em: string;
            proponente: components["schemas"]["EventosPessoa"];
            solicitacao_do_evento: components["schemas"]["SolicitacaoLigada"];
            orcamento: components["schemas"]["Orcamento"] | null;
            presencas: components["schemas"]["Presencas"];
            realizacao: components["schemas"]["Realizacao"] | null;
            cancelamento: components["schemas"]["Cancelamento"] | null;
            acoes: string[];
        };
        /** @description O domínio confere tamanho e obrigatoriedade dos textos, para devolver a mensagem de cada campo. */
        EventosEdicaoRequest: {
            titulo: string;
            /** @default  */
            descricao: string;
            /** Format: date-time */
            inicio: string;
            local: string;
            /** Format: uuid */
            categoria_id: string;
            envolve_custo: boolean;
            /** @default  */
            justificativa: string;
        };
        /** @description Uma ação do histórico. `ator` é nulo para ações do sistema. */
        EventosHistorico: {
            acao: string;
            ator: components["schemas"]["EventosPessoa"] | null;
            justificativa: string;
            /** Format: date-time */
            criado_em: string;
        };
        EventosNomeCategoriaRequest: {
            nome: string;
        };
        EventosPessoa: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        EventosReferencias: {
            categorias: components["schemas"]["ItemSimples"][];
            precisa_indicar_aprovador: boolean;
            aprovadores_elegiveis: components["schemas"]["EventosPessoa"][];
        };
        FinanceiroAcoesGerais: {
            acoes: string[];
        };
        FinanceiroCategoria: {
            /** Format: uuid */
            id: string;
            nome: string;
            natureza: string;
            ativa: boolean;
            /** Format: date-time */
            criada_em: string;
            readonly acoes: string[];
        };
        /** @description Uma ação do histórico. `ator` é nulo para ações automáticas do sistema. */
        FinanceiroHistorico: {
            acao: string;
            ator: components["schemas"]["FinanceiroPessoa"] | null;
            justificativa: string;
            dados: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            criado_em: string;
        };
        FinanceiroNomeCategoriaRequest: {
            nome: string;
        };
        FinanceiroPagamento: {
            /** Format: uuid */
            id: string;
            forma: string;
            /** Format: date */
            data_pagamento: string;
            recebedor: components["schemas"]["FinanceiroPessoa"] | null;
            comprovante_disponivel: boolean;
            comprovante_nome: string;
            situacao: string;
            decidido_por: components["schemas"]["FinanceiroPessoa"] | null;
            motivo_texto: string;
            decisao_texto: string;
            /** Format: date-time */
            registrado_em: string;
            /** Format: date-time */
            decidido_em: string | null;
        };
        FinanceiroPessoa: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        /**
         * @description * `COMPROVANTE` - COMPROVANTE
         *     * `EM_MAO` - EM_MAO
         * @enum {string}
         */
        FormaEnum: "COMPROVANTE" | "EM_MAO";
        Health: {
            status: string;
            database: string;
        };
        HistoricoDaMarca: {
            itens: components["schemas"]["RegistroDaPaginaDaMarca"][];
            tem_mais: boolean;
        } | components["schemas"]["RegistroHistoricoMarca"][];
        Hoje: {
            /** Format: date */
            data: string;
            /** Format: decimal */
            comprometido: string;
            /** Format: decimal */
            saldo_livre: string;
            /** Format: decimal */
            saldo_acumulado: string;
            proporcao: components["schemas"]["ProporcaoDeHoje"] | null;
            pendencias_de_validacao: components["schemas"]["PendenciasDeValidacao"];
            pendencias_de_aprovacao: components["schemas"]["PendenciasDeAprovacao"];
            prestacoes_pendentes: components["schemas"]["PrestacoesPendentes"];
            inadimplencia: components["schemas"]["Inadimplencia"];
        };
        IdentificadorRequest: {
            identificador: string;
        };
        Inadimplencia: {
            cobrancas: number;
            devedores: number;
            /** Format: decimal */
            total: string;
        };
        IsencaoInfo: {
            por: components["schemas"]["FinanceiroPessoa"];
            justificativa: string;
        };
        IsentarCobrancaRequest: {
            justificativa: string;
        };
        Item: {
            /** Format: uuid */
            id: string;
            tipo: string;
            pede_acao: boolean;
            titulo: string;
            texto: string;
            item_tipo: string;
            /** Format: uuid */
            item_id: string;
            caminho: string;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            lida_em: string | null;
        };
        ItemDaLista: {
            /** Format: uuid */
            id: string;
            tipo: string;
            tipo_nome: string;
            situacao: string;
            solicitante: components["schemas"]["AprovacoesPessoa"];
            /** @description O setor do pedido na versão atual; nulo no tipo que não tem setor */
            setor_nome: string | null;
            resumo: string;
            /** Format: decimal */
            valor: string | null;
            numero_da_versao_atual: number;
            /** Format: date-time */
            aguardando_desde: string;
            /** @description Em análise há 3 dias ou mais, o prazo do lembrete a quem decide; falso fora de análise */
            parada: boolean;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            atualizada_em: string;
        };
        ItemDeReferencia: {
            codigo: string;
            rotulo: string;
        };
        ItemDoOrcamentoRequest: {
            descricao: string;
            valor: string;
        };
        ItemDoResumo: {
            rotulo: string;
            /** @description Sem formatação: DINHEIRO em texto decimal, DATA em ISO, INTEIRO em número e SIM_NAO em booleano. */
            valor: string | number | boolean | null;
            /** @description TEXTO, DINHEIRO, DATA, INTEIRO ou SIM_NAO */
            tipo: string;
        };
        ItemGasto: {
            descricao: string;
            /** Format: decimal */
            valor: string;
        };
        ItemGastoRequest: {
            descricao: string;
            /** Format: decimal */
            valor: string;
        };
        ItemSimples: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        JustificarDividaRequest: {
            texto: string;
        };
        JustificativaRequest: {
            justificativa: string;
        };
        Lancamento: {
            tipo: string;
            subtipo: string | null;
            /** Format: uuid */
            id: string;
            /** Format: date */
            data_referencia: string;
            descricao: string;
            categoria: components["schemas"]["ReferenciaItem"];
            contraparte: string;
            /** Format: decimal */
            valor: string;
            /** Format: decimal */
            valor_realizado: string | null;
            estado: string;
            situacao: string;
            /** Format: date */
            realizado_em: string | null;
            original: components["schemas"]["ReferenciaDeLancamento"] | null;
        };
        /** @description O token do link recebido no endereço novo. */
        LinkDaTrocaDeEmailRequest: {
            token: string;
        };
        /** @description O formato é do Android (Digital Asset Links), e não do sistema. */
        LinkDoApp: {
            relation: string[];
            target: components["schemas"]["AlvoDoLink"];
        };
        LiquidarSaidaRequest: {
            /**
             * Format: uuid
             * @description O que a pessoa conferiu. Se já houver outro no lugar, a decisão é recusada com 409.
             */
            prestacao_id?: string;
            /** @default  */
            justificativa: string;
        };
        LoginDoAppRequest: {
            identificador: string;
            senha: string;
            aparelho: components["schemas"]["AparelhoRequest"];
        };
        LoginDoAppResposta: {
            /** @description Mostrado uma única vez. O app o guarda no armazenamento seguro. */
            token_de_acesso: string;
            sessao: components["schemas"]["SessaoDoAplicativo"];
            usuario: components["schemas"]["Usuario"];
        };
        LoginRequest: {
            identificador: string;
            senha: string;
        };
        MarcaAcoesGerais: {
            acoes: string[];
        };
        MarcaAtor: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        MarcaConfiguracaoSaida: {
            nome_do_clube: string;
            cor_primaria: string;
            cor_secundaria: string;
            cor_acento: string;
            tema_padrao: string;
            escudo_url: string | null;
            simbolo_secundario_url: string | null;
            icones: {
                [key: string]: string | null;
            };
            temas: {
                [key: string]: {
                    [key: string]: string;
                };
            };
            avisos_contraste: components["schemas"]["AvisoDeContraste"][];
            estilos: components["schemas"]["EstiloDoClube"][];
        };
        Marcadas: {
            marcadas: number;
        };
        Meses: {
            /** @description Primeiro mês com lançamento realizado (ou o corrente), AAAA-MM */
            de: string;
            /** @description O mês corrente, AAAA-MM */
            ate: string;
        };
        /** @description O item da lista do próprio devedor: as datas são do pagamento em validação ou validado. */
        MinhaCobrancaItem: {
            /** Format: uuid */
            id: string;
            devedor: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
            situacao: string;
            tem_questionamento_aberto: boolean;
            tem_convocacao_aberta: boolean;
            /** Format: uuid */
            recorrencia_id: string | null;
            competencia: string;
            /** Format: uuid */
            cobranca_origem_id: string | null;
            /** Format: date-time */
            criada_em: string;
            /**
             * Format: date-time
             * @description Quando o pagamento foi enviado; nulo sem pagamento ou com ele rejeitado
             */
            pagamento_registrado_em: string | null;
            /**
             * Format: date
             * @description O dia em que foi pago, informado por quem pagou; nulo como o anterior
             */
            data_pagamento: string | null;
        };
        MinhasCobrancas: {
            em_aberto: components["schemas"]["QuantidadeETotal"];
            atrasadas: components["schemas"]["QuantidadeETotal"];
            em_validacao: components["schemas"]["QuantidadeETotal"];
            proxima: components["schemas"]["ProximaCobranca"] | null;
        };
        Motivo: {
            /** Format: uuid */
            id: string;
            tipo_de_decisao: string;
            texto: string;
            ativo: boolean;
            readonly acoes: string[];
        };
        MotivoOpcionalRequest: {
            /** @default  */
            motivo: string;
        };
        MotivoRequest: {
            motivo: string;
        };
        /**
         * @description * `ENTRADA` - ENTRADA
         *     * `SAIDA` - SAIDA
         * @enum {string}
         */
        NaturezaEnum: "ENTRADA" | "SAIDA";
        NomeDaCategoriaRequest: {
            nome: string;
        };
        /** @description Só o nome: o nome de usuário e o e-mail não mudam por esta rota. */
        NomeDoUsuarioRequest: {
            nome: string;
        };
        NomeRequest: {
            nome: string;
        };
        Notificacoes: {
            nao_lidas: number;
        };
        NotificacoesPagina: {
            itens: components["schemas"]["Item"][];
            tem_mais: boolean;
        };
        NovaCategoriaRequest: {
            nome: string;
            natureza: components["schemas"]["NaturezaEnum"];
        };
        NovaChavePixRequest: {
            tipo: components["schemas"]["TipoDeChavePixEnum"];
            chave: string;
            nome_recebedor: string;
            cidade: string;
            /** @default false */
            padrao: boolean;
        };
        NovaCobrancaRequest: {
            /** Format: uuid */
            categoria_id: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
            /** @default 30 */
            limite_de_inadimplencia: number;
            /** Format: uuid */
            chave_pix_id?: string | null;
            /** Format: uuid */
            devedor_id: string;
        };
        NovaEntradaRequest: {
            /** Format: uuid */
            categoria_id: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            data: string;
            origem: string;
            /** @default  */
            evidencia_texto: string;
            /** Format: binary */
            comprovante?: string | null;
        };
        NovaRecorrenciaRequest: {
            /** Format: uuid */
            categoria_id: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            dia_vencimento: number;
            mes_vencimento?: number | null;
            /** @default 5 */
            antecedencia_dias: number;
            /** @default 30 */
            limite_de_inadimplencia: number;
            /** Format: uuid */
            chave_pix_id?: string | null;
            /** Format: uuid */
            devedor_id: string;
            periodicidade: components["schemas"]["PeriodicidadeEnum"];
            /** Format: date */
            a_partir_de?: string | null;
        };
        NovaSolicitacaoGastoRequest: {
            descricao: string;
            /** Format: uuid */
            categoria_id: string;
            /** Format: uuid */
            setor_id: string;
            itens: components["schemas"]["ItemGastoRequest"][];
            /** Format: uuid */
            cotacao_id?: string | null;
            /** Format: uuid */
            aprovador_indicado_id?: string | null;
        };
        NovaSuspensaoRequest: {
            /** Format: uuid */
            diretor_id: string;
            /** Format: uuid */
            recorrencia_id?: string | null;
            /** Format: date */
            inicio: string;
            /** Format: date */
            fim?: string | null;
            justificativa: string;
        };
        NovaVersaoEntradaRequest: {
            /** @default  */
            motivo: string;
            /** Format: binary */
            arquivo?: string | null;
        };
        NovoLoteCobrancasRequest: {
            /** Format: uuid */
            categoria_id: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
            /** @default 30 */
            limite_de_inadimplencia: number;
            /** Format: uuid */
            chave_pix_id?: string | null;
            devedor_ids?: string[];
            /** @default false */
            todos_ativos_com_cargo: boolean;
        };
        NovoMotivoRequest: {
            texto: string;
            tipo_de_decisao: string;
        };
        Ocultacao: {
            /** Format: date-time */
            em: string | null;
            por: components["schemas"]["ComunicacaoPessoa"] | null;
            pela_gerencia: boolean;
            motivo: string;
        };
        Orcamento: {
            /** Format: uuid */
            solicitacao_id: string;
            situacao: string;
        };
        OrcamentoEntradaRequest: {
            descricao: string;
            /** Format: uuid */
            categoria_id: string;
            /** Format: uuid */
            setor_id: string;
            itens: components["schemas"]["ItemDoOrcamentoRequest"][];
            /** Format: uuid */
            cotacao_id?: string | null;
            /** Format: uuid */
            aprovador_indicado_id?: string | null;
        };
        PaginaCobrancas: {
            itens: components["schemas"]["CobrancaItem"][];
            tem_mais: boolean;
        };
        PaginaDeCobrancas: {
            itens: components["schemas"]["Cobranca"][];
            tem_mais: boolean;
        };
        PaginaDeComentarios: {
            itens: components["schemas"]["Comentario"][];
            tem_mais: boolean;
        };
        PaginaDeComunicados: {
            itens: components["schemas"]["Comunicado"][];
            tem_mais: boolean;
        };
        PaginaDeDocumentos: {
            itens: components["schemas"]["Documento"][];
            tem_mais: boolean;
        };
        PaginaDeEventos: {
            itens: components["schemas"]["Evento"][];
            tem_mais: boolean;
        };
        PaginaDeLancamentos: {
            itens: components["schemas"]["Lancamento"][];
            tem_mais: boolean;
        };
        PaginaDePedidos: {
            itens: components["schemas"]["PedidoDeRelatorio"][];
            tem_mais: boolean;
        };
        PaginaDoFeed: {
            fixados: components["schemas"]["Comunicado"][];
            itens: components["schemas"]["Comunicado"][];
            tem_mais: boolean;
        };
        PaginaEntradas: {
            itens: components["schemas"]["Entrada"][];
            tem_mais: boolean;
        };
        PaginaEstornos: {
            itens: components["schemas"]["EstornoItem"][];
            tem_mais: boolean;
        };
        PaginaEventos: {
            itens: components["schemas"]["EventoItem"][];
            tem_mais: boolean;
        };
        PaginaMinhasCobrancas: {
            itens: components["schemas"]["MinhaCobrancaItem"][];
            tem_mais: boolean;
        };
        PaginaSaidas: {
            itens: components["schemas"]["SaidaItem"][];
            tem_mais: boolean;
        };
        ParcelaRenegociacaoRequest: {
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
        };
        /** @description Os campos do pedido; nunca a chave do arquivo (CA-28). */
        PedidoDeRelatorio: {
            /** Format: uuid */
            id: string;
            tipo: string;
            tipo_nome: string;
            formato: string;
            parametros: {
                [key: string]: unknown;
            };
            situacao: string;
            /** Format: date-time */
            pedido_em: string;
            /** Format: date-time */
            concluido_em: string | null;
            /** Format: date-time */
            expira_em: string | null;
            disponivel: boolean;
            codigo_da_falha: string;
            /** @description baixar e pedir_de_novo */
            acoes: string[];
        };
        /** @description Só o endereço novo. O formato é conferido no serviço, que vale também para o comando do servidor. */
        PedidoDeTrocaDeEmailRequest: {
            email: string;
        };
        PedirComplementoRequest: {
            itens: components["schemas"]["ItemGastoRequest"][];
            /** @default  */
            descricao: string;
            /** Format: uuid */
            cotacao_id?: string | null;
            /** Format: uuid */
            aprovador_indicado_id?: string | null;
        };
        PedirRelatorioRequest: {
            tipo: string;
            formato: string;
            parametros?: {
                [key: string]: unknown;
            };
        };
        PendenciasDeAprovacao: {
            minha_fila: number;
            por_tipo: components["schemas"]["EmAnalisePorTipo"][];
        };
        PendenciasDeValidacao: {
            pagamentos: components["schemas"]["QuantidadeETotal"];
            entradas: components["schemas"]["QuantidadeETotal"];
        };
        /** @description As quatro seções; `notificacoes` só existe quando o alvo é quem consulta (a view a retira). */
        Perfil: {
            dados: components["schemas"]["Dados"];
            cobrancas: components["schemas"]["PaginaDeCobrancas"];
            eventos: components["schemas"]["PaginaDeEventos"];
            notificacoes?: components["schemas"]["Notificacoes"] | null;
        };
        /**
         * @description * `MENSAL` - MENSAL
         *     * `SEMANAL` - SEMANAL
         *     * `ANUAL` - ANUAL
         * @enum {string}
         */
        PeriodicidadeEnum: "MENSAL" | "SEMANAL" | "ANUAL";
        PermissoesAcoesGerais: {
            acoes: string[];
        };
        PermissoesAtor: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        /** @description Uma ação do histórico de um item. `ator` é nulo para ações do sistema. */
        PermissoesHistorico: {
            acao: string;
            ator: components["schemas"]["PermissoesAtor"] | null;
            justificativa: string;
            /** Format: date-time */
            criado_em: string;
        };
        PermissoesReferencia: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        PermissoesReferencias: {
            cargos: components["schemas"]["PermissoesReferencia"][];
            setores: components["schemas"]["PermissoesReferencia"][];
            usuarios: components["schemas"]["PermissoesReferencia"][];
        };
        /**
         * @description * `ANDROID` - Android
         *     * `IOS` - iOS
         * @enum {string}
         */
        PlataformaEnum: "ANDROID" | "IOS";
        Preferencias: {
            aviso_na_tela: boolean;
            email_informativos: boolean;
            push: boolean;
        };
        PreferenciasEntradaRequest: {
            aviso_na_tela?: boolean;
            email_informativos?: boolean;
            push?: boolean;
        };
        PresencaEntradaRequest: {
            resposta: components["schemas"]["RespostaEnum"];
        };
        Presencas: {
            vou: components["schemas"]["EventosPessoa"][];
            nao_vou: components["schemas"]["EventosPessoa"][];
            sem_resposta: components["schemas"]["EventosPessoa"][];
            minha: string | null;
        };
        PrestacaoSaida: {
            /** Format: uuid */
            id: string;
            /** Format: decimal */
            valor: string;
            descricao: string;
            registrada_por: components["schemas"]["FinanceiroPessoa"];
            /** Format: date-time */
            registrada_em: string;
            situacao: string;
            comprovante_disponivel: boolean;
            comprovante_nome: string;
            devolvida_por: components["schemas"]["FinanceiroPessoa"] | null;
            motivo_devolucao_texto: string;
            texto_devolucao: string;
            /** Format: date-time */
            devolvida_em: string | null;
        };
        PrestacoesPendentes: {
            aguardando: number;
            em_atraso: number;
            em_conferencia: number;
        };
        PreviaDoEstilo: {
            tokens: {
                [key: string]: string;
            };
            marca_no_destaque: string;
            cor_ajustada: string | null;
            sinal_parecido: string | null;
        };
        ProporcaoDeHoje: {
            saldo_livre: number;
            comprometido: number;
        };
        ProporcaoDoMes: {
            entradas: number;
            saidas: number;
        };
        /** @description O domínio confere tamanho e obrigatoriedade dos textos, para devolver a mensagem de cada campo. */
        PropostaRequest: {
            titulo: string;
            /** @default  */
            descricao: string;
            /** Format: date-time */
            inicio: string;
            local: string;
            /** Format: uuid */
            categoria_id: string;
            envolve_custo: boolean;
            /** Format: uuid */
            aprovador_indicado_id?: string | null;
        };
        ProximaCobranca: {
            /** Format: uuid */
            id: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            /** Format: date */
            vencimento: string;
        };
        ProximoEvento: {
            /** Format: uuid */
            id: string;
            titulo: string;
            /** Format: date-time */
            inicio: string;
            categoria_nome: string;
        };
        PublicarVersaoRequest: {
            /**
             * Format: binary
             * @description O APK assinado, de até 60 MB.
             */
            arquivo: string;
            novidades: string;
        };
        QuantidadeETotal: {
            quantidade: number;
            /** Format: decimal */
            total: string;
        };
        Questionamento: {
            /** Format: uuid */
            id: string;
            texto: string;
            situacao: string;
            decisao: string | null;
            decidido_por: components["schemas"]["FinanceiroPessoa"] | null;
            motivo_texto: string;
            decisao_texto: string;
            /** Format: date-time */
            aberto_em: string;
            /** Format: date-time */
            decidido_em: string | null;
        };
        QuestionarCobrancaRequest: {
            texto: string;
        };
        ReaberturaRequest: {
            justificativa: string;
            conteudo?: unknown;
        };
        ReacaoEntradaRequest: {
            tipo: string;
        };
        Reacoes: {
            contagem: {
                [key: string]: number;
            };
            minha: string | null;
            quem?: {
                [key: string]: components["schemas"]["ComunicacaoPessoa"][];
            };
        };
        Realizacao: {
            /** Format: date */
            data: string;
            motivo: string;
            por: components["schemas"]["EventosPessoa"] | null;
            /** Format: date-time */
            em: string;
        };
        RealizarRequest: {
            /** Format: date */
            data?: string | null;
            /** @default  */
            motivo: string;
        };
        Recorrencia: {
            /** Format: uuid */
            id: string;
            devedor: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            descricao: string;
            /** Format: decimal */
            valor: string;
            periodicidade: string;
            dia_vencimento: number;
            mes_vencimento: number | null;
            antecedencia_dias: number;
            limite_de_inadimplencia: number;
            /** Format: uuid */
            chave_pix_id: string;
            ativa: boolean;
            /** Format: date */
            a_partir_de: string;
            /** Format: date-time */
            criada_em: string;
            acoes: string[];
        };
        RedefinirSenhaRequest: {
            token: string;
            senha: string;
        };
        ReferenciaDeLancamento: {
            tipo: string;
            /** Format: uuid */
            id: string;
        };
        ReferenciaItem: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        ReferenciasGastos: {
            categorias_saida: components["schemas"]["ReferenciaItem"][];
            categorias_entrada: components["schemas"]["ReferenciaItem"][];
            setores: components["schemas"]["ReferenciaItem"][];
            diretores_ativos: components["schemas"]["FinanceiroPessoa"][];
            precisa_indicar_aprovador: boolean;
            aprovadores_elegiveis: components["schemas"]["FinanceiroPessoa"][];
        };
        RegistrarDevolucaoSaidaRequest: {
            /** Format: decimal */
            valor: string;
            /** Format: date */
            data?: string | null;
            /** Format: uuid */
            categoria_id?: string | null;
            /** @default  */
            origem: string;
            /** @default  */
            evidencia_texto: string;
            /** Format: binary */
            comprovante?: string | null;
        };
        RegistrarEnvioSaidaRequest: {
            /** Format: decimal */
            valor: string;
            /** Format: date-time */
            enviado_em?: string | null;
            /** Format: uuid */
            complemento_id?: string | null;
            /** Format: binary */
            comprovante?: string | null;
        };
        RegistrarEstornoRequest: {
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            justificativa: string;
        };
        RegistrarPagamentoRequest: {
            forma: components["schemas"]["FormaEnum"];
            /** Format: date */
            data_pagamento: string;
            /** Format: uuid */
            recebedor_id?: string | null;
            /** Format: binary */
            comprovante?: string | null;
        };
        RegistrarPrestacaoRequest: {
            /** Format: decimal */
            valor: string;
            /** @default  */
            descricao: string;
            /** Format: binary */
            comprovante?: string | null;
        };
        /** @description O mesmo registro, com o ID que serve de `antes` para a página seguinte. */
        RegistroDaPaginaDaMarca: {
            /** Format: uuid */
            ator_id: string | null;
            ator: components["schemas"]["MarcaAtor"] | null;
            acao: string;
            item_tipo: string;
            /** Format: uuid */
            item_id: string;
            justificativa: string;
            dados: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            criado_em: string;
            /** Format: uuid */
            id: string;
        };
        RegistroDecisaoPor: {
            por: components["schemas"]["FinanceiroPessoa"];
            motivo_texto: string;
            texto: string;
        };
        /**
         * @description * `ANDROID` - ANDROID
         * @enum {string}
         */
        RegistroDoAparelhoPlataformaEnum: "ANDROID";
        RegistroDoAparelhoRequest: {
            token_de_push: string;
            plataforma: components["schemas"]["RegistroDoAparelhoPlataformaEnum"];
        };
        /** @description Uma ação do histórico da marca. `ator` é nulo para ações do sistema. */
        RegistroHistoricoMarca: {
            /** Format: uuid */
            ator_id: string | null;
            ator: components["schemas"]["MarcaAtor"] | null;
            acao: string;
            item_tipo: string;
            /** Format: uuid */
            item_id: string;
            justificativa: string;
            dados: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            criado_em: string;
        };
        RelatorioNaTela: {
            tipo: string;
            titulo: string;
            /** @description O período ou a data, por extenso */
            parametros: string;
            resumo: components["schemas"]["ItemDoResumo"][];
            tabelas: components["schemas"]["TabelaNaTela"][];
        };
        RelatoriosPagamento: {
            forma: string;
            /** Format: date */
            data_pagamento: string;
            situacao: string;
        };
        Renegociacao: {
            /** Format: uuid */
            id: string;
            /** Format: decimal */
            valor_acordado: string;
            quantidade_parcelas: number;
            decidido_por: components["schemas"]["FinanceiroPessoa"];
            motivo_texto: string;
            decisao_texto: string;
            /** Format: date-time */
            criada_em: string;
        };
        RenegociarDividaRequest: {
            /** Format: uuid */
            motivo_id: string;
            /** @default  */
            texto: string;
            parcelas: components["schemas"]["ParcelaRenegociacaoRequest"][];
        };
        /**
         * @description * `VOU` - VOU
         *     * `NAO_VOU` - NAO_VOU
         * @enum {string}
         */
        RespostaEnum: "VOU" | "NAO_VOU";
        RestaurarMarcaEntradaRequest: {
            /** @default  */
            justificativa: string;
        };
        Resumo: {
            nao_lidas: number;
            /** Format: uuid */
            mais_recente_id: string | null;
        };
        ResumoEntradas: {
            quantidade: number;
            /** Format: decimal */
            total: string;
        };
        RetirarVersaoRequest: {
            motivo: string;
        };
        SaidaDetalhe: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            solicitacao_id: string;
            versao_aprovada: number;
            solicitante: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            /** Format: uuid */
            setor_id: string;
            setor_nome: string;
            /** Format: uuid */
            evento_id: string | null;
            descricao: string;
            /** Format: decimal */
            valor_aprovado: string;
            /** Format: decimal */
            valor_aprovado_total: string;
            /** Format: decimal */
            total_enviado: string;
            /** Format: decimal */
            total_gasto: string | null;
            /** Format: decimal */
            total_devolvido_validado: string;
            /** Format: decimal */
            total_devolvido_pendente: string;
            /** Format: decimal */
            valor_nao_reembolsado: string;
            situacao: string;
            em_atraso: boolean;
            tem_complemento_aprovado_para_enviar: boolean;
            tem_complemento_em_andamento: boolean;
            /** Format: date-time */
            primeiro_envio_em: string | null;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            atualizada_em: string;
            itens: components["schemas"]["ItemGasto"][];
            liquidacao_justificativa: string;
            liquidada_por: components["schemas"]["FinanceiroPessoa"] | null;
            /** Format: date-time */
            liquidada_em: string | null;
            /** Format: date-time */
            cancelada_em: string | null;
            cotacao: components["schemas"]["CotacaoResumo"] | null;
            envios: components["schemas"]["EnvioSaida"][];
            prestacoes: components["schemas"]["PrestacaoSaida"][];
            devolucoes: components["schemas"]["DevolucaoSaida"][];
            complementos: components["schemas"]["ComplementoSaida"][];
            complemento_a_enviar: components["schemas"]["ComplementoAEnviar"] | null;
            estorno: components["schemas"]["EstornoResumo"] | null;
            acoes: string[];
        };
        SaidaItem: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            solicitacao_id: string;
            versao_aprovada: number;
            solicitante: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            categoria_id: string;
            categoria_nome: string;
            /** Format: uuid */
            setor_id: string;
            setor_nome: string;
            /** Format: uuid */
            evento_id: string | null;
            descricao: string;
            /** Format: decimal */
            valor_aprovado: string;
            /** Format: decimal */
            valor_aprovado_total: string;
            /** Format: decimal */
            total_enviado: string;
            /** Format: decimal */
            total_gasto: string | null;
            /** Format: decimal */
            total_devolvido_validado: string;
            /** Format: decimal */
            total_devolvido_pendente: string;
            /** Format: decimal */
            valor_nao_reembolsado: string;
            situacao: string;
            em_atraso: boolean;
            tem_complemento_aprovado_para_enviar: boolean;
            tem_complemento_em_andamento: boolean;
            /** Format: date-time */
            primeiro_envio_em: string | null;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            atualizada_em: string;
        };
        Sessao: {
            usuario: components["schemas"]["Usuario"] | null;
        };
        SessaoAtualDoApp: {
            usuario: components["schemas"]["Usuario"];
            sessao: components["schemas"]["SessaoDoAplicativo"];
        };
        /** @description Uma sessão do aplicativo como o dono e o admin a veem: nunca o token, o hash nem a instalação. */
        SessaoDoAplicativo: {
            /** Format: uuid */
            id: string;
            plataforma: string;
            modelo: string;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            ultimo_uso_em: string;
            readonly atual: boolean;
        };
        Situacao: {
            situacao: string;
        };
        Solicitacao: {
            /** Format: uuid */
            id: string;
            tipo: string;
            situacao: string;
            /** Format: uuid */
            solicitante_id: string;
            /** Format: uuid */
            aprovador_indicado_id: string | null;
            numero_da_versao_atual: number;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            atualizada_em: string;
        };
        SolicitacaoGastoCriada: {
            /** Format: uuid */
            id: string;
            tipo: string;
            situacao: string;
            /** Format: uuid */
            solicitante_id: string;
            /** Format: uuid */
            aprovador_indicado_id: string | null;
            versao_atual: number;
            /** Format: decimal */
            valor: string | null;
            resumo: string;
            conteudo: {
                [key: string]: unknown;
            };
        };
        SolicitacaoLigada: {
            /** Format: uuid */
            id: string;
            situacao: string;
        };
        Suspensao: {
            /** Format: uuid */
            id: string;
            diretor: components["schemas"]["FinanceiroPessoa"];
            /** Format: uuid */
            recorrencia_id: string | null;
            /** Format: date */
            inicio: string;
            /** Format: date */
            fim: string | null;
            justificativa: string;
            situacao: string;
            /** Format: date-time */
            criada_em: string;
            /** Format: date-time */
            encerrada_em: string | null;
            acoes: string[];
        };
        TabelaNaTela: {
            /** @description Para pedir o resto dela em `tabela` */
            posicao: number;
            titulo: string;
            colunas: components["schemas"]["ColunaDoRelatorio"][];
            /** @description Até 100 por resposta, com um valor por coluna */
            linhas: (string | number | boolean | null)[][];
            a_partir_de: number;
            total_de_linhas: number;
            /** @description Muda quando qualquer linha da tabela muda: só emende partes com a mesma versão */
            versao: string;
        };
        /** @description Só `telefone`: qualquer outra chave é recusada, para ninguém mudar nome ou e-mail por esta rota. */
        Telefone: {
            telefone: string;
        };
        /** @description Só `telefone`: qualquer outra chave é recusada, para ninguém mudar nome ou e-mail por esta rota. */
        TelefoneRequest: {
            telefone: string;
        };
        TextoDoMotivoRequest: {
            texto: string;
        };
        TextoRequest: {
            texto: string;
        };
        /**
         * @description * `EMAIL` - EMAIL
         *     * `TELEFONE` - TELEFONE
         *     * `CNPJ` - CNPJ
         *     * `CPF` - CPF
         *     * `ALEATORIA` - ALEATORIA
         * @enum {string}
         */
        TipoDeChavePixEnum: "EMAIL" | "TELEFONE" | "CNPJ" | "CPF" | "ALEATORIA";
        TipoDeDecisao: {
            codigo: string;
            nome: string;
        };
        TipoDeRelatorio: {
            codigo: string;
            nome: string;
            formatos: string[];
            /** @description PERIODO, PERIODO_E_PENDENTES, MESES ou NENHUM */
            parametros: string;
            /** @description Se também abre na tela, em `relatorios/em-tela/` */
            em_tela: boolean;
        };
        TipoDeSolicitacao: {
            codigo: string;
            nome: string;
            tem_valor: boolean;
        };
        TokenRequest: {
            token: string;
        };
        /** @description O que a tela mostra a quem tem o link, antes da senha: nada sobre a conta. */
        TrocaDeEmailEmAberto: {
            exige_senha: boolean;
            /**
             * Format: email
             * @description O endereço que a conta vai passar a usar.
             */
            email_novo: string;
        };
        UploadAtivoEntradaRequest: {
            tipo: components["schemas"]["UploadAtivoEntradaTipoEnum"];
            /** Format: binary */
            arquivo: string;
        };
        /**
         * @description * `ESCUDO` - ESCUDO
         *     * `SIMBOLO_SECUNDARIO` - SIMBOLO_SECUNDARIO
         *     * `ICONE_INICIO` - ICONE_INICIO
         *     * `ICONE_APROVACOES` - ICONE_APROVACOES
         *     * `ICONE_FINANCEIRO` - ICONE_FINANCEIRO
         *     * `ICONE_EVENTOS` - ICONE_EVENTOS
         *     * `ICONE_COMUNICACAO` - ICONE_COMUNICACAO
         *     * `ICONE_RELATORIOS` - ICONE_RELATORIOS
         * @enum {string}
         */
        UploadAtivoEntradaTipoEnum: "ESCUDO" | "SIMBOLO_SECUNDARIO" | "ICONE_INICIO" | "ICONE_APROVACOES" | "ICONE_FINANCEIRO" | "ICONE_EVENTOS" | "ICONE_COMUNICACAO" | "ICONE_RELATORIOS";
        UploadCotacaoRequest: {
            /** Format: binary */
            arquivo: string;
        };
        /** @description O que a API mostra de um usuário. Os campos são declarados um a um; o modelo nunca sai como está. */
        Usuario: {
            /** Format: uuid */
            id: string;
            nome: string;
            nome_de_usuario: string;
            /** Format: email */
            email: string;
            admin: boolean;
            situacao: string;
            readonly tem_cargo: boolean;
        };
        /** @description Usuário como o admin o vê na lista e nas ações: traz papel, cargo e ações (RF-169, ADR-026). */
        UsuarioDoAdmin: {
            /** Format: uuid */
            id: string;
            nome: string;
            nome_de_usuario: string;
            /** Format: email */
            email: string;
            admin: boolean;
            situacao: string;
            readonly tem_cargo: boolean;
            readonly papel: string;
            readonly com_cargo: boolean;
            readonly anonimizado: boolean;
            readonly acoes: string[];
            /**
             * Format: date-time
             * @description Até quando o cadastro vale; nulo para quem não aguarda verificação.
             */
            readonly verificar_ate: string | null;
        };
        Versao: {
            nome: string;
            mime: string;
            tamanho: number;
            numero: number;
            motivo: string;
            enviada_por: components["schemas"]["ComunicacaoPessoa"];
            /** Format: date-time */
            enviada_em: string;
            situacao: string;
        };
        VersaoAtualDoAplicativo: {
            versao: components["schemas"]["VersaoDoAplicativo"] | null;
            atualizar: boolean;
        };
        /** @description O que qualquer pessoa que entrou vê da versão oferecida. */
        VersaoDoAplicativo: {
            /** Format: uuid */
            id: string;
            versao: string;
            codigo: number;
            novidades: string;
            /** @description Em bytes. */
            tamanho: number;
            /** Format: date-time */
            publicada_em: string;
            /** @description O caminho do arquivo neste mesmo endereço. */
            arquivo_url: string;
        };
        VersaoDoAplicativoParaAdmin: {
            /** Format: uuid */
            id: string;
            versao: string;
            codigo: number;
            novidades: string;
            /** @description Em bytes. */
            tamanho: number;
            sha256: string;
            /** @description Se é a versão oferecida agora. */
            atual: boolean;
            /** @description Falso depois de restaurar uma cópia noutra máquina: basta reenviar o mesmo arquivo. */
            arquivo_no_servidor: boolean;
            publicada_por: string;
            /** Format: date-time */
            publicada_em: string;
            retirada_por: string | null;
            /** Format: date-time */
            retirada_em: string | null;
            motivo_da_retirada: string;
        };
        VersaoInfo: {
            numero: number;
            conteudo: unknown;
            /** Format: decimal */
            valor: string | null;
            resumo: string;
            autor: components["schemas"]["AprovacoesPessoa"];
            justificativa: string;
            /** Format: date-time */
            criada_em: string;
            decisao: components["schemas"]["DecisaoInfo"] | null;
        };
        VersoesDoAplicativo: {
            itens: components["schemas"]["VersaoDoAplicativoParaAdmin"][];
            tem_mais: boolean;
        };
        VisaoDoCaixa: {
            /** Format: decimal */
            total_entradas_validadas: string;
            /** Format: decimal */
            total_saidas_liquidadas: string;
            /** Format: decimal */
            total_comprometido: string;
        };
        _Alvo: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        _Origem: {
            tipo: string;
            /** Format: uuid */
            id: string | null;
            nome: string | null;
        };
        _PermissaoDoUsuario: {
            codigo: string;
            nome: string;
            origens: components["schemas"]["_Origem"][];
        };
        _QuemGerou: {
            /** Format: uuid */
            id: string;
            nome: string;
        };
        Erro: {
            error: {
                /** @description Código estável do erro. */
                code: string;
                /** @description Mensagem para a pessoa. */
                message: string;
                /** @description Detalhes, como os campos em `VALIDATION_ERROR`; nulo se não há. */
                details: unknown;
            };
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    acesso_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AcessoAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_cadastros_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CadastroRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Situacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_cadastros_google_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CadastroGoogleDoAppRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginDoAppResposta"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_convites_consultar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_senhas_recuperar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_senhas_redefinir_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RedefinirSenhaRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_sessao_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessaoAtualDoApp"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_sessao_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginDoAppRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginDoAppResposta"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_sessao_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_sessao_google_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CredencialGoogleDoAppRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginDoAppResposta"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_verificacoes_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_app_verificacoes_reenviar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IdentificadorRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_cadastros_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CadastroRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Situacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_cadastros_google_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CadastroGoogleRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Sessao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_configuracao_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Configuracao"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_convites_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Convite"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_convites_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConviteGerado"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_convites_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                convite_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AcessoHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_convites_regenerar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                convite_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConviteGerado"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_convites_revogar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                convite_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Convite"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_convites_consultar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_senhas_recuperar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_senhas_redefinir_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RedefinirSenhaRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessao_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Sessao"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessao_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Sessao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessao_destroy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessao_google_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CredencialGoogleRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Sessao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessoes_do_aplicativo_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessaoDoAplicativo"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessoes_do_aplicativo_encerrar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                sessao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_sessoes_do_aplicativo_encerrar_todas_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Encerradas"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_telefone_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TelefoneRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Telefone"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_trocas_de_email_confirmar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConfirmacaoDaTrocaDeEmailRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_trocas_de_email_consultar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LinkDaTrocaDeEmailRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrocaDeEmailEmAberto"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_list: {
        parameters: {
            query?: {
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                /**
                 * @description * `AGUARDANDO_VERIFICACAO` - Aguardando verificação
                 *     * `ATIVO` - Ativo
                 *     * `INATIVO` - Inativo
                 */
                situacao?: "AGUARDANDO_VERIFICACAO" | "ATIVO" | "INATIVO";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_anonimizar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnonimizacaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_excluir_cadastro_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AcessoHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_nome_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeDoUsuarioRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_reenviar_verificacao_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_remover_admin_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_sessoes_do_aplicativo_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessaoDoAplicativo"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_sessoes_do_aplicativo_encerrar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                sessao_id: string;
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_sessoes_do_aplicativo_encerrar_todas_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Encerradas"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_tornar_admin_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UsuarioDoAdmin"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_usuarios_trocar_email_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PedidoDeTrocaDeEmailRequest"];
            };
        };
        responses: {
            /** @description No response body */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_verificacoes_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    acesso_verificacoes_reenviar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IdentificadorRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Muitas tentativas (`MUITAS_TENTATIVAS`). */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description O limite de tentativas não pôde ser conferido (`INDISPONIVEL`); tente de novo em alguns minutos. */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aplicativo_links: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LinkDoApp"][];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aplicativo_versao_atual: {
        parameters: {
            query?: {
                /** @description O código do aplicativo instalado. Sem ele, `atualizar` é sempre falso. */
                codigo?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VersaoAtualDoAplicativo"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aplicativo_versoes: {
        parameters: {
            query?: {
                /** @description O código da última versão recebida, para a página seguinte. */
                antes?: number;
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VersoesDoAplicativo"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aplicativo_publicar: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["PublicarVersaoRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["PublicarVersaoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VersaoDoAplicativoParaAdmin"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`). */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aplicativo_arquivo: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                versao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/vnd.android.package-archive": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aplicativo_retirar: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                versao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RetirarVersaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VersaoDoAplicativoParaAdmin"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AprovacoesAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_fila_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemDaLista"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_motivos_list: {
        parameters: {
            query?: {
                tipo_de_decisao?: string;
                todos?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Motivo"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_motivos_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovoMotivoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Motivo"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_motivos_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                motivo_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Motivo"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_motivos_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                motivo_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TextoDoMotivoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Motivo"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_motivos_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                motivo_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Motivo"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_listar: {
        parameters: {
            query?: {
                antes?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                limite?: number;
                minhas?: boolean;
                /**
                 * @description * `EM_ANALISE` - EM_ANALISE
                 *     * `RETIRADA` - RETIRADA
                 *     * `CONTESTADA` - CONTESTADA
                 *     * `RECUSADA` - RECUSADA
                 *     * `APROVADA` - APROVADA
                 *     * `EM_EXECUCAO` - EM_EXECUCAO
                 *     * `ENCERRADA` - ENCERRADA
                 *     * `CANCELADA` - CANCELADA
                 */
                situacao?: "EM_ANALISE" | "RETIRADA" | "CONTESTADA" | "RECUSADA" | "APROVADA" | "EM_EXECUCAO" | "ENCERRADA" | "CANCELADA";
                tipo?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AprovacoesPagina"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EnvioRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AprovacoesDetalhe"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_aprovar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecisaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_cancelar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CancelamentoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_contestar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContestacaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AprovacoesEdicaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AprovacoesHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_reabrir_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReaberturaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_recusar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecisaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_reenviar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConteudoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_solicitacoes_retirar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                solicitacao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Solicitacao"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_tipos_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TipoDeSolicitacao"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    aprovacoes_tipos_de_decisao_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TipoDeDecisao"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_categorias_list: {
        parameters: {
            query?: {
                todas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoCategoria"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_categorias_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeDaCategoriaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoCategoria"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_categorias_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoCategoria"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_categorias_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeDaCategoriaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoCategoria"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_categorias_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoCategoria"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comentarios_editar_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                comentario_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TextoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comentario"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comentarios_ocultar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comentario_id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MotivoOpcionalRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comentario"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comentarios_reexibir_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comentario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comentario"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_listar: {
        parameters: {
            query?: {
                antes?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                limite?: number;
                /**
                 * @description * `COMUNICADO` - COMUNICADO
                 *     * `PAUTA` - PAUTA
                 */
                tipo?: "COMUNICADO" | "PAUTA";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDoFeed"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ComunicadoEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_comentarios_retrieve: {
        parameters: {
            query?: {
                depois?: string;
                limite?: number;
            };
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeComentarios"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_comentarios_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TextoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comentario"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_desafixar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_despublicar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MotivoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_editar_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EdicaoDoComunicadoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_fixar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_reacao_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReacaoEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Reacoes"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_reacao_retirar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Reacoes"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_republicar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                comunicado_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Comunicado"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_comunicados_despublicados_retrieve: {
        parameters: {
            query?: {
                antes?: string;
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeComunicados"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_listar: {
        parameters: {
            query?: {
                antes?: string;
                arquivados?: boolean;
                categoria_id?: string;
                limite?: number;
                tipo?: string;
                titulo?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeDocumentos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["DocumentoEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoDocumento"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`). */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                documento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoDocumento"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_arquivar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                documento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoDocumento"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_arquivo_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                documento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_desarquivar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                documento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoDocumento"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_versoes_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                documento_id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": components["schemas"]["NovaVersaoEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoDocumento"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`). */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_versoes_arquivo_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                documento_id: string;
                numero: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_documentos_atas_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["AtaEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoDocumento"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`). */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    comunicacao_referencias_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComunicacaoReferencias"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_listar: {
        parameters: {
            query?: {
                antes?: string;
                ate?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                categoria_id?: string;
                de?: string;
                limite?: number;
                /**
                 * @description * `EM_APROVACAO` - EM_APROVACAO
                 *     * `PUBLICADO` - PUBLICADO
                 *     * `RECUSADO` - RECUSADO
                 *     * `REALIZADO` - REALIZADO
                 *     * `CANCELADO` - CANCELADO
                 */
                situacao?: "EM_APROVACAO" | "PUBLICADO" | "RECUSADO" | "REALIZADO" | "CANCELADO";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaEventos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PropostaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_cancelar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CancelarRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_editar_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EventosEdicaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_orcamento_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrcamentoEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_presenca_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PresencaEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Presencas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_reabrir_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["JustificativaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_realizar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                evento_id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RealizarRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_calendario_list: {
        parameters: {
            query: {
                /** @description AAAA-MM */
                mes: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CalendarioItem"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_categorias_list: {
        parameters: {
            query?: {
                todas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosCategoria"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_categorias_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EventosNomeCategoriaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosCategoria"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_categorias_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosCategoria"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_categorias_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EventosNomeCategoriaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosCategoria"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_categorias_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosCategoria"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    eventos_referencias_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EventosReferencias"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_caixa_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VisaoDoCaixa"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_categorias_list: {
        parameters: {
            query?: {
                /**
                 * @description * `ENTRADA` - ENTRADA
                 *     * `SAIDA` - SAIDA
                 */
                natureza?: "ENTRADA" | "SAIDA";
                todas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroCategoria"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_categorias_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovaCategoriaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroCategoria"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_categorias_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroCategoria"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_categorias_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_categorias_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroCategoria"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_categorias_renomear_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoria_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FinanceiroNomeCategoriaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroCategoria"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_list: {
        parameters: {
            query?: {
                todas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChavePix"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovaChavePixRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChavePix"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                chave_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChavePix"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                chave_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EditarChavePixRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChavePix"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                chave_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_marcar_padrao_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                chave_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChavePix"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_chaves_pix_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                chave_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChavePix"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_listar: {
        parameters: {
            query?: {
                antes?: string;
                ate?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                categoria_id?: string;
                de?: string;
                devedor_id?: string;
                inadimplentes?: boolean;
                limite?: number;
                /**
                 * @description * `ABERTA` - ABERTA
                 *     * `EM_VALIDACAO` - EM_VALIDACAO
                 *     * `ATRASADA` - ATRASADA
                 *     * `PAGA` - PAGA
                 *     * `ISENTA` - ISENTA
                 *     * `CANCELADA` - CANCELADA
                 *     * `PERDOADA` - PERDOADA
                 *     * `RENEGOCIADA` - RENEGOCIADA
                 *     * `ESTORNADA` - ESTORNADA
                 */
                situacao?: "ABERTA" | "EM_VALIDACAO" | "ATRASADA" | "PAGA" | "ISENTA" | "CANCELADA" | "PERDOADA" | "RENEGOCIADA" | "ESTORNADA";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaCobrancas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovaCobrancaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_cancelar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CancelarCobrancaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_estornar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegistrarEstornoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstornoCobrancaResposta"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_isentar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IsentarCobrancaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_justificar_divida_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["JustificarDividaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_manter_divida_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirDividaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_pagamentos_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["RegistrarPagamentoRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["RegistrarPagamentoRequest"];
                "application/json": components["schemas"]["RegistrarPagamentoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_pagamentos_comprovante_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
                pagamento_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_perdoar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirDividaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_questionamento_decidir_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirQuestionamentoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_questionar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["QuestionarCobrancaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_recibo_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_rejeitar_pagamento_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirPagamentoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_renegociar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenegociarDividaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_validar_pagamento_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cobranca_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirPagamentoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cobrancas_lote_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovoLoteCobrancasRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CobrancaItem"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cotacoes_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["UploadCotacaoRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["UploadCotacaoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Cotacao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`). */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_cotacoes_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cotacao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_listar: {
        parameters: {
            query?: {
                antes?: string;
                ate?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                categoria_id?: string;
                de?: string;
                limite?: number;
                /**
                 * @description * `EM_VALIDACAO` - EM_VALIDACAO
                 *     * `VALIDADA` - VALIDADA
                 *     * `REJEITADA` - REJEITADA
                 *     * `ESTORNADA` - ESTORNADA
                 */
                situacao?: "EM_VALIDACAO" | "VALIDADA" | "REJEITADA" | "ESTORNADA";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaEntradas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["NovaEntradaRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["NovaEntradaRequest"];
                "application/json": components["schemas"]["NovaEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Entrada"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entrada_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Entrada"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_comprovante_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entrada_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_estornar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entrada_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegistrarEstornoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstornoEntradaResposta"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entrada_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_rejeitar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entrada_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Entrada"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_validar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entrada_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecidirEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Entrada"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_entradas_resumo_retrieve: {
        parameters: {
            query?: {
                ate?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                categoria_id?: string;
                de?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResumoEntradas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_estornos_retrieve: {
        parameters: {
            query?: {
                /**
                 * @description * `SAIDA` - SAIDA
                 *     * `ENTRADA` - ENTRADA
                 *     * `COBRANCA` - COBRANCA
                 */
                alvo_tipo?: "SAIDA" | "ENTRADA" | "COBRANCA";
                antes?: string;
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaEstornos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_gastos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovaSolicitacaoGastoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SolicitacaoGastoCriada"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_lancamentos_retrieve: {
        parameters: {
            query?: {
                antes?: string;
                ate?: string;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                categoria_id?: string;
                de?: string;
                /**
                 * @description * `EM_ABERTO` - EM_ABERTO
                 *     * `EM_VALIDACAO` - EM_VALIDACAO
                 *     * `REALIZADO` - REALIZADO
                 *     * `ENCERRADO_SEM_VALOR` - ENCERRADO_SEM_VALOR
                 *     * `ESTORNADO` - ESTORNADO
                 */
                estado?: "EM_ABERTO" | "EM_VALIDACAO" | "REALIZADO" | "ENCERRADO_SEM_VALOR" | "ESTORNADO";
                limite?: number;
                /**
                 * @description * `COBRANCA` - COBRANCA
                 *     * `ENTRADA` - ENTRADA
                 *     * `SAIDA` - SAIDA
                 *     * `ESTORNO` - ESTORNO
                 */
                tipo?: "COBRANCA" | "ENTRADA" | "SAIDA" | "ESTORNO";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeLancamentos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_minhas_cobrancas_retrieve: {
        parameters: {
            query?: {
                antes?: string;
                limite?: number;
                /**
                 * @description * `ABERTA` - ABERTA
                 *     * `EM_VALIDACAO` - EM_VALIDACAO
                 *     * `ATRASADA` - ATRASADA
                 *     * `PAGA` - PAGA
                 *     * `ISENTA` - ISENTA
                 *     * `CANCELADA` - CANCELADA
                 *     * `PERDOADA` - PERDOADA
                 *     * `RENEGOCIADA` - RENEGOCIADA
                 *     * `ESTORNADA` - ESTORNADA
                 */
                situacao?: "ABERTA" | "EM_VALIDACAO" | "ATRASADA" | "PAGA" | "ISENTA" | "CANCELADA" | "PERDOADA" | "RENEGOCIADA" | "ESTORNADA";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaMinhasCobrancas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_pessoas_listar: {
        parameters: {
            query: {
                /**
                 * @description * `devedor` - devedor
                 *     * `recebedor` - recebedor
                 *     * `suspensao` - suspensao
                 */
                finalidade: "devedor" | "recebedor" | "suspensao";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroPessoa"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_recorrencias_list: {
        parameters: {
            query?: {
                devedor_id?: string;
                todas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Recorrencia"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_recorrencias_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovaRecorrenciaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Recorrencia"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_recorrencias_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                recorrencia_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Recorrencia"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_recorrencias_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                recorrencia_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EditarRecorrenciaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Recorrencia"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_recorrencias_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                recorrencia_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_referencias_gastos_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReferenciasGastos"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_listar: {
        parameters: {
            query?: {
                antes?: string;
                ate?: string;
                atrasadas?: boolean;
                /** @description Trecho do texto, sem diferenciar maiúscula nem acento. `%` e `_` valem como texto. */
                busca?: string;
                categoria_id?: string;
                de?: string;
                evento_id?: string;
                limite?: number;
                pendentes_envio?: boolean;
                pendentes_prestacao?: boolean;
                setor_id?: string;
                /**
                 * @description * `AGUARDANDO_ENVIO` - AGUARDANDO_ENVIO
                 *     * `RECURSO_ENVIADO` - RECURSO_ENVIADO
                 *     * `EM_CONFERENCIA` - EM_CONFERENCIA
                 *     * `LIQUIDADA` - LIQUIDADA
                 *     * `CANCELADA` - CANCELADA
                 *     * `ESTORNADA` - ESTORNADA
                 */
                situacao?: "AGUARDANDO_ENVIO" | "RECURSO_ENVIADO" | "EM_CONFERENCIA" | "LIQUIDADA" | "CANCELADA" | "ESTORNADA";
                solicitante_id?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaSaidas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SaidaDetalhe"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_complementos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PedirComplementoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComplementoCriado"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_devolucoes_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["RegistrarDevolucaoSaidaRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["RegistrarDevolucaoSaidaRequest"];
                "application/json": components["schemas"]["RegistrarDevolucaoSaidaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Entrada"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_devolver_prestacao_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DevolverPrestacaoRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SaidaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_envios_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["RegistrarEnvioSaidaRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["RegistrarEnvioSaidaRequest"];
                "application/json": components["schemas"]["RegistrarEnvioSaidaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SaidaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_envios_comprovante_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                envio_id: string;
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_estornar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegistrarEstornoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstornoSaidaResposta"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_liquidar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["LiquidarSaidaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SaidaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_prestacoes_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["RegistrarPrestacaoRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["RegistrarPrestacaoRequest"];
                "application/json": components["schemas"]["RegistrarPrestacaoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SaidaDetalhe"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_saidas_prestacoes_comprovante_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                prestacao_id: string;
                saida_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_suspensoes_list: {
        parameters: {
            query?: {
                diretor_id?: string;
                todas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Suspensao"][];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_suspensoes_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NovaSuspensaoRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Suspensao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_suspensoes_encerrar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                suspensao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Suspensao"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    financeiro_suspensoes_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                suspensao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FinanceiroHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    health_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Health"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Health"];
                };
            };
        };
    };
    marca_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MarcaConfiguracaoSaida"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AtualizarMarcaEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MarcaConfiguracaoSaida"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MarcaAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_ativos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["UploadAtivoEntradaRequest"];
                "application/x-www-form-urlencoded": components["schemas"]["UploadAtivoEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AtivoUploadSaida"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Tipo de conteúdo do corpo não aceito pela rota (`UNSUPPORTED_MEDIA_TYPE`). */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_ativos_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ativo_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/png": string;
                    "image/webp": string;
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_estilos_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstiloDaGestao"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_estilos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EstiloEntradaRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstiloDaGestao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_estilos_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                estilo_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstiloDaGestao"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_estilos_editar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                estilo_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EstiloEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstiloDaGestao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_estilos_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                estilo_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstiloDaGestao"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_estilos_previa_retrieve: {
        parameters: {
            query: {
                base: string;
                cor: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreviaDoEstilo"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_historico_retrieve: {
        parameters: {
            query?: {
                antes?: string;
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HistoricoDaMarca"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    marca_restaurar_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RestaurarMarcaEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MarcaConfiguracaoSaida"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_retrieve: {
        parameters: {
            query?: {
                antes?: string;
                limite?: number;
                nao_lidas?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificacoesPagina"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_ler_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notificacao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Item"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_aparelhos_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegistroDoAparelhoRequest"];
            };
        };
        responses: {
            /** @description No response body */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_ler_todas_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Marcadas"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_preferencias_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Preferencias"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_preferencias_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PreferenciasEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Preferencias"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    notificacoes_resumo_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Resumo"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_acoes_gerais: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PermissoesAcoesGerais"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_cargos_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_cargos_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_cargos_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_cargos_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PermissoesHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_cargos_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_cargos_renomear_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_catalogo_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Catalogo"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_concessoes_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Concessao"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_concessoes_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConcessaoEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Concessao"];
                };
            };
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Concessao"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_concessoes_revogar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                concessao_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Concessao"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_minhas_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoUsuario"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_referencias: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PermissoesReferencias"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_setores_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_setores_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_setores_desativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_setores_historico_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PermissoesHistorico"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_setores_reativar_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_setores_renomear_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NomeRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CargoOuSetorComAcoes"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_usuarios_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoUsuarioParaAdmin"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_usuario_acesso_total: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoUsuarioParaAdmin"];
                };
            };
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoUsuarioParaAdmin"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    permissoes_usuarios_classificacao_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassificacaoEntradaRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetalheDoUsuarioParaAdmin"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_dashboard_retrieve: {
        parameters: {
            query?: {
                /** @description AAAA-MM; padrão, o corrente */
                mes?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Dashboard"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_em_tela: {
        parameters: {
            query: {
                /** @description A primeira linha, com `tabela` */
                a_partir_de?: number;
                /** @description AAAA-MM-DD, ou AAAA-MM em MESES */
                ate?: string;
                /** @description AAAA-MM-DD, ou AAAA-MM em MESES */
                de?: string;
                /** @description AAAA-MM, no lugar de `de` e `ate` */
                mes?: string;
                /** @description Só em PERIODO_E_PENDENTES */
                so_pendentes?: boolean;
                /** @description A `posicao` de uma tabela */
                tabela?: number;
                /** @description O código do tipo */
                tipo: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RelatorioNaTela"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_pedidos_listar: {
        parameters: {
            query?: {
                /** @description ID do último pedido da página anterior */
                antes?: string;
                /** @description De 1 a 50; padrão 20 */
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDePedidos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_pedidos_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PedirRelatorioRequest"];
            };
        };
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PedidoDeRelatorio"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_pedidos_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                pedido_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PedidoDeRelatorio"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_pedidos_arquivo_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                pedido_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "text/csv": string;
                    "application/zip": string;
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_pedidos_repetir_create: {
        parameters: {
            query?: never;
            header?: {
                /** @description UUID gerado pelo cliente para o envio. Repetir o envio com a mesma chave não cria outro registro. A mesma chave com outra rota ou outro conteúdo recebe 409 (`CHAVE_DE_IDEMPOTENCIA_REUTILIZADA`). Vale por 48 horas. */
                "Idempotency-Key"?: string;
            };
            path: {
                pedido_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PedidoDeRelatorio"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Conflito com o que já existe. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Regra de negócio violada pela situação atual do item. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_meu_perfil: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Perfil"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_perfil_retrieve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Perfil"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_perfil_cobrancas_retrieve: {
        parameters: {
            query?: {
                /** @description ID do último item da página anterior */
                antes?: string;
                /** @description De 1 a 50; padrão 10 */
                limite?: number;
            };
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeCobrancas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_perfil_eventos_retrieve: {
        parameters: {
            query?: {
                /** @description ID do último item da página anterior */
                antes?: string;
                /** @description De 1 a 50; padrão 10 */
                limite?: number;
            };
            header?: never;
            path: {
                usuario_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeEventos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_minhas_cobrancas: {
        parameters: {
            query?: {
                /** @description ID do último item da página anterior */
                antes?: string;
                /** @description De 1 a 50; padrão 10 */
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeCobrancas"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_meus_eventos: {
        parameters: {
            query?: {
                /** @description ID do último item da página anterior */
                antes?: string;
                /** @description De 1 a 50; padrão 10 */
                limite?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginaDeEventos"];
                };
            };
            /** @description Entrada inválida (`VALIDATION_ERROR`). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Item inexistente ou fora do alcance de quem pede (`NOT_FOUND`). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
    relatorios_tipos_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TipoDeRelatorio"][];
                };
            };
            /** @description Sem credencial válida (`NOT_AUTHENTICATED`). */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Sem permissão (`PERMISSION_DENIED`, ou `CSRF_FAILED` na escrita com o cookie do site). */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
            /** @description Erro inesperado (`INTERNAL_ERROR`); o detalhe fica só no log. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Erro"];
                };
            };
        };
    };
}
