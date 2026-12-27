#!/data/data/com.termux/files/usr/bin/bash
#
# Sobe o servidor do Bancada do Aroma dentro do Termux.
# Usado tanto para subir manualmente quanto pelo Termux:Boot (inicialização automática).
#
# Instalação do boot automático:
#   mkdir -p ~/.termux/boot
#   cp scripts/termux/start-servidor.sh ~/.termux/boot/start-servidor.sh
#   chmod +x ~/.termux/boot/start-servidor.sh
#
# Ajuste o caminho abaixo se o projeto estiver em outro lugar no celular.

PROJETO_DIR="$HOME/bancada-do-aroma/backend"
LOG_FILE="$HOME/servidor.log"

# Impede que o Android suspenda o Termux em segundo plano
termux-wake-lock

cd "$PROJETO_DIR" || {
  echo "Pasta do backend não encontrada em $PROJETO_DIR" >> "$LOG_FILE"
  exit 1
}

# Sobe o servidor em segundo plano, sobrevivendo ao fechamento do Termux
nohup node server.js >> "$LOG_FILE" 2>&1 &

echo "$(date '+%Y-%m-%d %H:%M:%S') - servidor iniciado (PID $!)" >> "$LOG_FILE"
