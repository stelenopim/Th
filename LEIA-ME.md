# Card musical do Last.fm para Telegram

Digite o @ do bot e um espaço em qualquer conversa. O bot oferece a música em reprodução no perfil público do Last.fm ou a última registrada. Toque em **Com capa** ou **Sem capa** para enviar. Para reencontrar uma faixa entre as recentes que aparecem no perfil, escreva parte do título ou do artista depois do @.

Exemplo de legenda para uma pessoa que já registrou 45 reproduções da faixa.

```text
The Manuscript ∙ 45 ♫
Taylor Swift
#chatgpt #pop #singer_songwriter
```

## Publicar pelo celular, sem copiar tokens

1. Abra o [@BotFather](https://t.me/BotFather). Use `/newbot` para criar o bot e escolher seu nome e @ de usuário. Se já criou seu bot para este projeto, abra-o por `/mybots`.
2. No painel do bot, ative **Serverless**. Extraia este ZIP para ter acesso aos módulos de texto.
3. Em **Serverless → Database**, cole o conteúdo de `tgcloud/schema.js`, salve e aplique a criação da tabela `lastfm_profiles`.
4. Em **Serverless → Library**, crie os quatro módulos da tabela abaixo, na ordem indicada. Cole o conteúdo do arquivo correspondente em cada um e salve.
5. Em **Serverless → Handlers**, adicione os tipos de atualização `message` e `inline_query`. Cole em cada um o arquivo de mesmo nome e salve.
6. No chat do BotFather, envie `/setinline`, escolha o bot e use `Compartilhar minha música do Last.fm` como texto de sugestão.

| Ordem | Módulo na Library do BotFather | Arquivo no ZIP |
| --- | --- | --- |
| 1 | `html` | `tgcloud/lib/html.js` |
| 2 | `lastfm` | `tgcloud/lib/lastfm.js` |
| 3 | `artwork` | `tgcloud/lib/artwork.js` |
| 4 | `card` | `tgcloud/lib/card.js` |

Os dois arquivos de entrada são `tgcloud/handlers/message.js` e `tgcloud/handlers/inline_query.js`. O Telegram oferece o módulo `sdk`, o acesso à Bot API e o banco de dados. A publicação pelo painel usa a sessão do proprietário no Telegram. [Telegram Serverless](https://core.telegram.org/bots/serverless/#on-the-go-with-botfather) · [Modo inline](https://core.telegram.org/bots/inline)

## Usar pela primeira vez

No privado do bot, envie `/lastfm meu_usuario`, substituindo `meu_usuario` pelo nome do perfil público desejado. O botão **Escolher conversa** abre o seletor de chats. Você também pode digitar o @ do bot seguido de um espaço diretamente na conversa. Cada pessoa escolhe seu próprio perfil.

Use `/atualizar` no privado para preparar o card de novo, inclusive se uma consulta inline demorar. Para trocar de perfil, repita `/lastfm`. O comando `/desvincular` remove do banco o vínculo e o último card salvo.

## O que entra no card

- **Contagem.** O número é extraído do cabeçalho da página da faixa na biblioteca do perfil ou da linha que corresponde à faixa na lista de faixas do artista. Não se usa um total agregado de outra seção. Uma reprodução em andamento só afeta o número quando o Last.fm a inclui no histórico. Se o total exato estiver indisponível, o seletor indica **sem contagem disponível** e o card omite o número.
- **Hashtags.** O bot usa até três tags públicas da faixa, na ordem em que aparecem. Espaços e hífens viram sublinhados. Se faltarem tags, o card usa as que estiverem disponíveis.
- **Capa.** O bot procura o original do álbum no Last.fm. Quando o Last.fm inclui um ID da faixa no Spotify, consulta também as imagens públicas daquela faixa. Compara as dimensões lidas dos próprios bytes, dá preferência ao JPEG original em caso de empate e rejeita respostas acima de 5.000.000 bytes, sem dimensões válidas ou sem estrutura inicial JPEG e marcador de fim. A inspeção não decodifica a imagem integralmente nem prova que o Telegram obterá os mesmos bytes. A arte aparece acima da legenda. Quando só há texto disponível, aparece **Sem capa**. [Foto inline na Bot API](https://core.telegram.org/bots/api#inlinequeryresultphoto) · [Spotify oEmbed](https://developer.spotify.com/documentation/embeds/reference/oembed)
- **Conversão de imagem.** Quando precisa converter uma imagem em JPEG, o bot pode enviar a URL pública da imagem ao wsrv.nl. A conversão mantém as proporções e evita ampliar os pixels. Você pode ouvir em qualquer aplicativo que registre suas reproduções no Last.fm. [Formatos de imagem](https://wsrv.nl/docs/format)
- **Origem dos dados.** O bot lê as páginas públicas do Last.fm, sem login e sem chave de desenvolvedor. O resultado depende dos dados que o site deixa visíveis e da estrutura dessas páginas. A API oficial do Last.fm exige uma chave. [Last.fm track.getInfo](https://www.last.fm/api/show/track.getInfo)
- **Atualização e privacidade.** Cada consulta usa o ID de quem chamou o bot. O banco guarda um perfil e o último card preparado por pessoa. O card pode ser reutilizado por 12 segundos. Snapshots inválidos, antigos ou de outro perfil são descartados; falhas de persistência são registradas sem impedir a resposta já construída. Para a mesma faixa e a mesma arte, capa e tags podem ser reaproveitadas por até seis horas. A resposta inline tem cache pessoal de até três segundos.

## Verificação da revisão — 7 de dezembro de 2026

Execute `node verification/run.mjs` (Node.js 18+). O verificador copia os módulos reais para um diretório temporário e fornece respostas HTTP e operações de banco simuladas. As imagens são arquivos JPEG de teste reais. Nenhum módulo de teste ou dependência externa deve ser publicado no Telegram: somente `tgcloud/`.

A revisão confrontou o uso das interfaces com a [Bot API 10.5](https://core.telegram.org/bots/api#inlinequeryresultphoto) e a [documentação do SDK Serverless](https://core.telegram.org/bots/serverless/#http). O SDK documenta a leitura incremental de `res.body`, utilizada na inspeção das capas.

Limitações: o Last.fm não pôde ser acessado para conferir a estrutura HTML e a contagem pessoal ao vivo. Não foi realizado deploy, migração ou envio real ao Telegram. As verificações locais não comprovam conformidade integral do runtime, latência sob carga nem a disponibilidade externa das URLs. O comportamento de conversão continua dependente de wsrv.nl. A verificação de JPEG não é uma decodificação completa.
