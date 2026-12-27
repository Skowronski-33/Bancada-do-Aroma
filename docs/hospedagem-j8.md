# Hospedando o Bancada do Aroma em um celular Android (Samsung Galaxy J8)

Guia para rodar o backend direto no celular via Termux, mantendo ele sempre no ar,
com IP fixo na rede e backup diário na nuvem.

## 1. Preparar o aparelho

No J8, desative a otimização de bateria para o Termux:

> Configurações > Apps > Termux > Bateria > Sem restrições
> (em alguns modelos: Configurações > Cuidado do dispositivo > Bateria > restrições de apps)

Deixe o celular sempre carregando e, em Opções do desenvolvedor, ative "Permanecer ativo"
(mantém a tela ligada com o carregador conectado — não é obrigatório, mas ajuda a notar
problemas visualmente).

## 2. Instalar o Termux

Instale o **Termux** e o **Termux:Boot** pela [F-Droid](https://f-droid.org/) — não pela
Play Store, que distribui uma versão antiga e sem atualizações.

Abra o Termux:Boot uma vez (só para ele criar a pasta `~/.termux/boot`) e depois rode:

```bash
termux-setup-storage
pkg update && pkg upgrade -y
pkg install -y nodejs git sqlite cronie openssh termux-api rclone
```

## 3. Trazer o projeto para o celular

```bash
git clone https://github.com/Skowronski-33/bancada-do-aroma ~/bancada-do-aroma
cd ~/bancada-do-aroma/backend
npm install
```

## 4. Testar manualmente

```bash
node server.js
```

Confirme que o servidor sobe sem erro e que está ouvindo em `0.0.0.0` (não em
`localhost`), para aceitar conexões de outros aparelhos na rede. Pare com `Ctrl+C`.

## 5. Deixar o servidor sempre no ar

O script [`scripts/termux/start-servidor.sh`](../scripts/termux/start-servidor.sh) já faz
o wake-lock e sobe o servidor em segundo plano. Para rodar manualmente:

```bash
cd ~/bancada-do-aroma
chmod +x scripts/termux/start-servidor.sh
./scripts/termux/start-servidor.sh
```

Para ele subir sozinho sempre que o celular reiniciar ou religar:

```bash
mkdir -p ~/.termux/boot
cp scripts/termux/start-servidor.sh ~/.termux/boot/start-servidor.sh
chmod +x ~/.termux/boot/start-servidor.sh
```

Feche e reabra o Termux (ou reinicie o celular) e confirme com:

```bash
ps aux | grep node
tail -f ~/servidor.log
```

## 6. Reservar o IP do celular no roteador

Entre na página de administração do roteador (geralmente `192.168.0.1` ou
`192.168.1.1`), encontre o J8 na lista de dispositivos conectados e configure uma
**reserva de IP (DHCP reservation)** pelo endereço MAC do aparelho. Assim o endereço do
servidor nunca muda (ex.: `http://192.168.0.50:3000`).

## 7. Acesso fora de casa (opcional)

Para acessar o sistema fora da rede Wi-Fi de casa, instale o **Tailscale** (ou
Cloudflare Tunnel) no celular servidor e nos aparelhos que vão acessar — cria uma rede
privada entre eles sem precisar abrir portas no roteador.

## 8. Backup diário automático

```bash
rclone config
# escolha "Google Drive", nomeie o remote como "gdrive" e autorize a conta

chmod +x scripts/termux/backup.sh
sv-enable crond
crontab -e
```

Dentro do editor do `crontab`, adicione a linha (roda todo dia às 3h da manhã):

```
0 3 * * * ~/bancada-do-aroma/scripts/termux/backup.sh
```

Os backups ficam em `~/backups` (últimos 7 dias) e também na pasta `BancadaDoAroma` do
Google Drive configurado.

## Checklist rápido

- [ ] Termux e Termux:Boot instalados pela F-Droid
- [ ] Otimização de bateria desativada para o Termux
- [ ] `node server.js` roda sem erro, ouvindo em `0.0.0.0`
- [ ] `start-servidor.sh` copiado para `~/.termux/boot/`
- [ ] Testado reiniciar o celular e o servidor voltar sozinho
- [ ] IP do celular reservado no roteador
- [ ] `rclone config` feito e `backup.sh` agendado no cron
