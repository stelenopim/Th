# Instalação e condições de operação

Não publique a versão anterior, que acessava HTML e imagens. A revisão usa a API oficial do Last.fm. A autorização de uso público e do formato de atribuição deve ser obtida por escrito antes de habilitar o serviço, nos termos das cláusulas 2.7 e 4.2. Não use comercialmente ou para pesquisa sem a autorização aplicável.

1. Consulte [os termos da API](https://www.last.fm/api/tos), [as instruções do Serverless](https://core.telegram.org/bots/serverless/) e [os termos para desenvolvedores](https://telegram.org/tos/bot-developers). Contato Last.fm: partners@last.fm.
2. Confirme com Last.fm a adequação do uso sem cache persistente, a apresentação do botão de atribuição, os limites de volume e as condições de uso público. Obtenha uma [chave própria](https://www.last.fm/api/account/create).
3. Complete a política de privacidade com identidade e contato do operador e configure-a no BotFather. Em uma cópia privada, ou diretamente no painel, preencha `config.js` com a chave, sem alterar o arquivo público. Mantenha `publicUseApproved: false` até obter as autorizações e sanar os pontos pendentes.
4. Publique somente os módulos de `tgcloud/`. Aplique a migração para criar `lastfm_limits`; caso exista o banco anterior, confirme a remoção da tabela descontinuada `lastfm_profiles` e trate eventuais cópias antigas conforme as obrigações de exclusão. A remoção do código não apaga o banco já implantado.
5. Ative o inline no BotFather. No privado use `/lastfm seu_usuario aceito` para obter o botão de consulta, ou use `@seu_bot seu_usuario aceito` no campo de mensagem. É possível acrescentar termos de busca. O card não usa capas. Digitar apenas o @ não consulta automaticamente um perfil.

Não publique chaves nem tokens no GitHub. Não existe deploy automatizado. Teste primeiro no ambiente autenticado: o SDK documenta o comando `tgcloud run` para executar localmente escrito código na plataforma sem publicar, além de `push` e `migrate` para publicação e migração.

Verificação local: `node verification/run.mjs`, Node.js 22.13 ou posterior. O verificador usa SQLite local e simula HTTP e SDK. Nenhuma autorização ou integração real é inferida desses testes.
