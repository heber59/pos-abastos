#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

candidate=${1:-}
[[ $# == 1 && $candidate =~ ^[0-9a-f]{40}$ ]] || fail 'Indica el SHA completo de main.'
[[ $EUID == 0 ]] || fail 'Ejecuta este script con sudo.'

repo=https://github.com/heber59/pos-abastos.git
config=/etc/pos-abastos/pos.env
state=/opt/pos-abastos-releases
backups=/var/backups/pos-abastos
recovery=$state/needs-recovery
install -d -m 0700 "$state" "$backups"
exec 9>"$state/deploy.lock"
flock -w 60 9 || fail 'Ya hay un despliegue en ejecución.'
[[ ! -e $recovery ]] || fail "Resuelve el despliegue anterior antes de continuar. Consulta $recovery."

assert_main() {
  local tip
  tip=$(git ls-remote --exit-code "$repo" refs/heads/main) || fail 'No se pudo consultar main.'
  [[ ${tip%%$'\t'*} == "$candidate" ]] || fail 'El commit solicitado ya no es el último de main.'
}

assert_main
mapfile -t tags < <(sed -n 's/^POS_IMAGE_TAG=sha-\([0-9a-f]\{40\}\)$/\1/p' "$config")
[[ ${#tags[@]} == 1 ]] || fail "Define exactamente un POS_IMAGE_TAG=sha-<commit-completo> en $config."
previous=${tags[0]}

repo_cache=$state/repository.git
if [[ ! -d $repo_cache ]]; then
  git init --bare --quiet "$repo_cache"
fi

stage_compose() {
  local revision=$1 directory=$state/$1
  if [[ -f $directory/ready ]]; then
    return
  fi
  git --git-dir="$repo_cache" fetch --quiet --no-tags --depth=1 "$repo" "$revision"
  mkdir -p "$directory"
  git --git-dir="$repo_cache" show "$revision:compose.yaml" > "$directory/compose.yaml"
  git --git-dir="$repo_cache" show "$revision:compose.production.yaml" > "$directory/compose.production.yaml"
  touch "$directory/ready"
}

compose() {
  local revision=$1
  shift
  POS_IMAGE_TAG="sha-$revision" docker compose -p pos-abastos --env-file "$config" \
    -f "$state/$revision/compose.yaml" -f "$state/$revision/compose.production.yaml" "$@"
}

postgres() {
  compose "$previous" exec -T postgres sh -ec 'exec "$@" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' sh "$@"
}

migration_ledger() {
  postgres psql -XAtq -v ON_ERROR_STOP=1 -c \
    'SELECT filename, sha256 FROM public.pos_schema_migrations ORDER BY filename COLLATE "C"'
}

postgres_config() {
  compose "$1" config --format json | python3 -c '
import json, sys
project = json.load(sys.stdin)
service = project["services"]["postgres"]
volume_names = {volume.get("source") for volume in service.get("volumes", []) if volume["type"] == "volume"}
network_names = service.get("networks", {})
service["volume_definitions"] = {name: project["volumes"][name] for name in volume_names}
service["network_definitions"] = {name: project["networks"][name] for name in network_names}
print(json.dumps(service, sort_keys=True))
'
}

http_ok() {
  local status
  status=$(curl --fail --silent --show-error --max-time 20 --output /dev/null --write-out '%{http_code}' "$1") &&
    [[ $status == 200 ]]
}

health() {
  local local_endpoint
  local_endpoint=$(compose "$1" port web 3000) || return
  [[ $local_endpoint =~ ^127\.0\.0\.1:[0-9]+$ ]] || return 1
  http_ok "http://$local_endpoint/api/health" && http_ok "$public_origin/api/health"
}

stage_compose "$previous"
stage_compose "$candidate"
compose "$candidate" config --quiet
previous_postgres=$(postgres_config "$previous")
candidate_postgres=$(postgres_config "$candidate")
[[ -n $previous_postgres && $previous_postgres == "$candidate_postgres" ]] ||
  fail 'El candidato cambia la configuración de PostgreSQL. Planifica ese cambio de forma manual.'
postgres_container=$(compose "$previous" ps -q postgres)
[[ -n $postgres_container ]] || fail 'No hay PostgreSQL activo para respaldar.'
expected_hash=$(compose "$previous" config --hash postgres)
active_hash=$(docker inspect --format '{{index .Config.Labels "com.docker.compose.config-hash"}}' "$postgres_container")
[[ -n $active_hash && $expected_hash == "postgres $active_hash" ]] ||
  fail 'La configuración de PostgreSQL activo diverge de pos.env o Compose. Revisa el servidor.'
public_origin=$(compose "$candidate" config --format json |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["services"]["api"]["environment"]["POS_PLATFORM_WEB_BASE"])')
[[ $public_origin =~ ^https://[A-Za-z0-9.-]+$ ]] ||
  fail "Define POS_PLATFORM_WEB_BASE con el origen HTTPS público en $config."

if [[ $previous == "$candidate" ]] && health "$previous"; then
  printf 'La versión sha-%s ya está sana en producción.\n' "$candidate"
  exit 0
fi

compose "$candidate" pull api web
before=$(migration_ledger)
backup="$backups/$(date -u +%Y%m%dT%H%M%SZ)-${previous:0:12}-${candidate:0:12}.dump"
backup_tmp=$(mktemp "$backups/.backup.XXXXXX")
trap 'rm -f -- "$backup_tmp"' EXIT
postgres pg_dump --format=custom --exclude-table-data=public.sale_transfer_photos > "$backup_tmp"
compose "$previous" exec -T postgres pg_restore --list < "$backup_tmp" >/dev/null
mv -- "$backup_tmp" "$backup"
printf 'Respaldo PostgreSQL previo al cambio: %s\n' "$backup"
assert_main

printf 'Anterior: sha-%s\nCandidata: sha-%s\nRespaldo: %s\n' "$previous" "$candidate" "$backup" > "$recovery"
if compose "$candidate" up -d --no-build --pull never --wait --wait-timeout 180 web api &&
  health "$candidate"; then
  config_tmp=$(mktemp "${config}.XXXXXX")
  trap 'rm -f -- "$backup_tmp" "$config_tmp"' EXIT
  sed "s/^POS_IMAGE_TAG=sha-$previous$/POS_IMAGE_TAG=sha-$candidate/" "$config" > "$config_tmp"
  mv -- "$config_tmp" "$config"
  rm -- "$recovery"
  printf 'Producción sana en sha-%s.\n' "$candidate"
  exit 0
fi

compose "$candidate" ps -a || true
if db_jobs=$(compose "$candidate" ps -q --status running database-roles migrate) && [[ -z $db_jobs ]] &&
  after=$(migration_ledger) && [[ $before == "$after" ]] &&
  compose "$previous" up -d --no-build --no-deps --pull never --wait --wait-timeout 180 api web &&
  health "$previous"; then
  rm -- "$recovery"
  fail "El despliegue falló. Se recuperó sha-$previous y se conservó el respaldo."
fi
compose "$candidate" stop web api || printf 'No se pudo detener la aplicación. Revisa sus servicios.\n' >&2
fail "El despliegue falló y requiere intervención. Consulta $recovery."
