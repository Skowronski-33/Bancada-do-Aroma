#!/data/data/com.termux/files/usr/bin/bash
#
# Backup diário do banco SQLite do Bancada do Aroma para o Google Drive via rclone.
#
# Pré-requisitos (executar uma vez, manualmente):
#   pkg install -y rclone cronie
#   rclone config     # criar um remote chamado "gdrive" apontando para o Google Drive
#   sv-enable crond
#   crontab -e        # adicionar: 0 3 * * * ~/bancada-do-aroma/scripts/termux/backup.sh
#
# Ajuste os caminhos e o nome do remote conforme o seu ambiente.

PROJETO_DIR="$HOME/bancada-do-aroma/backend"
BANCO="$PROJETO_DIR/database.sqlite"
BACKUP_DIR="$HOME/backups"
REMOTE="gdrive:BancadaDoAroma"
LOG_FILE="$HOME/backup.log"
DATA=$(date +%Y-%m-%d_%H%M)

mkdir -p "$BACKUP_DIR"

if [ ! -f "$BANCO" ]; then
  echo "$(date '+%Y-%m-%d %H:%M:%S') - banco não encontrado em $BANCO, backup abortado" >> "$LOG_FILE"
  exit 1
fi

COPIA_FILE="$BACKUP_DIR/backup-$DATA.sqlite"
cp "$BANCO" "$COPIA_FILE"

rclone copy "$COPIA_FILE" "$REMOTE" >> "$LOG_FILE" 2>&1

if [ $? -eq 0 ]; then
  echo "$(date '+%Y-%m-%d %H:%M:%S') - backup enviado: $COPIA_FILE" >> "$LOG_FILE"
else
  echo "$(date '+%Y-%m-%d %H:%M:%S') - FALHA ao enviar backup para o Drive" >> "$LOG_FILE"
fi

# mantém só os últimos 7 dias de backup local (o histórico fica no Drive)
find "$BACKUP_DIR" -type f -mtime +7 -delete
