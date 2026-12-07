# Descrição técnica de tratamento de dados

Esta descrição deve ser completada pelo operador com sua identidade, contato, base legal, política aplicável e informações de infraestrutura antes da publicação.

A consulta usa o nome Last.fm voluntariamente fornecido, a expressão de busca e dados públicos de faixas recentes. O usuário deve solicitar a consulta ao próprio perfil e declarar consentimento. A declaração não comprova a titularidade da conta Last.fm. Nome, faixa e artista são enviados à API oficial. O card pode conter contagem pessoal, tags, link do perfil e da faixa; se enviado, será visível aos destinatários. Telegram e Last.fm processam dados conforme seus próprios termos.

O código atual não cria registros pessoais persistentes nem armazena respostas da API. O banco ativo conserva somente um prazo global de limitação de consultas. O modo inline solicita cache zero ao Telegram; isso não prova ausência de registros na infraestrutura. Mensagens já compartilhadas não são apagadas por este bot.

Se houver implantação anterior, a tabela de perfis deve ser removida por migração e as cópias antigas tratadas pelo operador. O comando privado /desvincular exclui a linha da conta solicitante na tabela antiga, se existente, do banco ativo. O operador precisa confirmar os demais requisitos de exclusão, retenção e segurança da infraestrutura.
