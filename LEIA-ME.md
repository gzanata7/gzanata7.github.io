# App da ZV Acomodações (Google Play e App Store)

Este ramo (`app-lojas`) guarda o app das lojas. O site continua no ramo `zv-site`.

## O que o app tem
- **Imóveis**: fotos, favoritos salvos no celular, compartilhar e reservar com desconto pelo WhatsApp.
- **Guia do hóspede**: chegada e Wi-Fi, regras, saída, dicas da região e emergências. Funciona sem internet.
- **Lembrete do check-in**: notificação no celular na véspera da chegada.
- **Proprietário**: entrada na área do proprietário do site (calendário e bloqueio de datas).
- **Contato**: WhatsApp, ligação, e-mail, Instagram e avaliação no Google.

## Como atualizar o conteúdo sem publicar o app de novo
O app lê `https://www.zvacomodacoes.com.br/app/dados.json`. Mudou imóvel, foto, regra ou dica?
Edite esse arquivo no site (e a cópia em `www/dados.json`). Os celulares pegam a novidade ao abrir o app.

## Montagem automática
A cada envio para este ramo, o GitHub monta:
- **App Android**: APK de teste (instala direto no Android) e AAB (arquivo da Google Play).
- **App iPhone (conferência)**: confere se o projeto do iPhone compila.
Os arquivos ficam em *Actions* > última execução > *Artifacts*.

## Falta (depende da conta da ZV nas lojas)
1. Número D-U-N-S da ZV.
2. Conta Google Play Console (organização) e Apple Developer (organização).
3. Assinatura do app Android (chave de envio) e certificados da Apple.
4. Textos, imagens da loja e política de privacidade.
