// SQLite's datetime('now') retorna UTC no formato "YYYY-MM-DD HH:MM:SS", sem
// sufixo de fuso. O parser nativo do JS interpreta esse formato (sem "T") como
// horario LOCAL, o que causa comparacoes erradas quando o fuso local != UTC.
// Esta funcao converte explicitamente para um Date correto (UTC).
function paraDataUtc(sqliteDatetime) {
  if (!sqliteDatetime) return null;
  return new Date(sqliteDatetime.replace(' ', 'T') + 'Z');
}

module.exports = { paraDataUtc };
