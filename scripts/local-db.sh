#!/bin/sh
# Manage the self-contained local PostgreSQL cluster used for development.
# Binaries come from @embedded-postgres/linux-x64 (installed as a devDependency),
# so no system PostgreSQL installation or sudo is required.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
BIN="$ROOT/node_modules/@embedded-postgres/linux-x64/native/bin"
DATA="$ROOT/.local-db/data"
LOG="$ROOT/.local-db/postgres.log"
PWFILE="$ROOT/.local-db/pwfile"
PORT=${LOCAL_DB_PORT:-5432}
HOST=${LOCAL_DB_HOST:-127.0.0.1}
USER_NAME=${LOCAL_DB_USER:-haven}
PASSWORD=${LOCAL_DB_PASSWORD:-haven_local}

mkdir -p "$ROOT/.local-db"

# npm 11 may skip the platform package's postinstall; restore required symlinks.
ensure_symlinks() {
  SCRIPT="$ROOT/node_modules/@embedded-postgres/linux-x64/scripts/hydrate-symlinks.js"
  if [ -f "$SCRIPT" ]; then node "$SCRIPT" >/dev/null 2>&1 || true; fi
}

init() {
  if [ -f "$DATA/PG_VERSION" ]; then
    echo "Local database already initialised at $DATA"
    return 0
  fi
  printf '%s\n' "$PASSWORD" > "$PWFILE"
  chmod 600 "$PWFILE"
  "$BIN/initdb" -D "$DATA" -U "$USER_NAME" \
    --auth-local=trust --auth-host=scram-sha-256 --pwfile="$PWFILE"
  rm -f "$PWFILE"
  echo "Local database initialised (user: $USER_NAME)."
}

start_db() {
  if [ ! -f "$DATA/PG_VERSION" ]; then init; fi
  "$BIN/pg_ctl" -D "$DATA" -l "$LOG" -o "-p $PORT -h $HOST" start
  echo "PostgreSQL ready at $HOST:$PORT (log: $LOG)"
}

case "${1:-status}" in
  init) ensure_symlinks; init ;;
  start) ensure_symlinks; start_db ;;
  stop) "$BIN/pg_ctl" -D "$DATA" stop -m fast ;;
  restart)
    "$BIN/pg_ctl" -D "$DATA" stop -m fast 2>/dev/null || true
    ensure_symlinks
    start_db
    ;;
  status) "$BIN/pg_ctl" -D "$DATA" status ;;
  *)
    echo "Usage: npm run db:<init|start|stop|restart|status>" >&2
    exit 1
    ;;
esac
