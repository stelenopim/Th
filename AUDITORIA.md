# Auditoria de conformidade — 7 de dezembro de 2026

Base inspecionada: 7d28b9194e008350a88c6c9952fb7be97c9bc43e.

| Achado | Correção no código | Limite |
| --- | --- | --- |
| Scraping HTML de Last.fm e Spotify | Parser e caminhos de scraping removidos. Apenas user.getRecentTracks e track.getInfo na API oficial. | API real ainda não exercitada. |
| Capas, Spotify e conversão wsrv.nl | Módulo de imagens, resultados de foto e fixtures antigos removidos. | A licença Last.fm exclui artwork; card agora textual. |
| Atribuição e uso público | Links de perfil, faixa e licença, botão textual e bloqueio por configuração. | Forma de atribuição e uso público exigem aprovação escrita real. O booleano não é prova de aprovação. |
| Dados pessoais no banco | Sem novas gravações pessoais; tabela antiga marcada para remoção; exclusão individual disponível. | Migração, cópias antigas e infraestrutura não inspecionadas; não se afirma criptografia em repouso. |
| Chamadas em excesso | Reserva atômica global de 10 s; até dois métodos por consulta; 429 respeita Retry-After; erro de chave suspende por 24 h. | Limite conservador escolhido para esta revisão, não cota oficial; não cobre múltiplas implantações nem garante escalabilidade. |
| Cache e limite de licença | Nenhum cache persistente de dados pessoais; corpo textual aceito até 262144 unidades UTF-16. | Conformidade com política de cache dos cabeçalhos HTTP e limite de 100 MB de distribuição não demonstrada. |
| Credenciais | Configuração pública vazia e bloqueio de consultas até configuração. | Não há confirmação de armazenamento de segredo no ambiente efetivo. |
| Dependabot | Arquivo recém-adicionado possui package-ecosystem vazio e não monitora dependências válidas. | Removido por ausência de dependências externas e workflows; não era evidência de banimento. |

Fontes normativas:
- https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies
- https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference
- https://www.last.fm/tr/api/tos — versão oficial acessível; cláusulas 2.6, 2.7, 4.2, 4.3.4, 4.4, 5.1.8.
- https://www.last.fm/it/api/show/track.getInfo
- https://www.last.fm/ru/api/show/user.getRecentTracks
- https://telegram.org/tos/bot-developers — cláusulas 4.2–4.5.
- https://core.telegram.org/bots/serverless/
- https://core.telegram.org/bots/api#inlinequeryresultarticle

Resultado local: 12 casos aprovados com Node.js 22.16, SQLite real em memória e SDK/HTTP simulados. Não há execução autenticada, aprovação Last.fm, verificação real de headers ou deploy. A revisão não certifica conformidade integral nem elimina a possibilidade de suspensão de contas. Não habilitar em produção até resolver os pontos pendentes. A mudança de experiência é explícita: não existe vínculo persistente nem retorno automático ao digitar só o @.
