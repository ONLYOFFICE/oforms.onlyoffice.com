#!/usr/bin/env bash
set -euo pipefail
url=${1:?API origin required}
revision=${2:?expected revision required}
[[ $revision =~ ^[0-9a-f]{40}$ ]] || exit 1
for ((attempt=1; attempt<=15; attempt++)); do
    if actual=$(curl -fsS --connect-timeout 2 --max-time 4 "$url/api/healthz") &&
       [[ $actual == "{\"revision\":\"$revision\"}" ]]; then
        exit 0
    fi
    sleep 2
done
echo 'API health check did not return the expected deployment revision' >&2
exit 1
