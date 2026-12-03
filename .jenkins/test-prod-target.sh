#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export AWS_LOG="$tmp/aws.log"
mkdir -p "$tmp/bin"
cat > "$tmp/bin/aws" <<'MOCK'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$AWS_LOG"
printf '%s\n' "$CF_FIXTURE"
MOCK
chmod +x "$tmp/bin/aws"
export PATH="$tmp/bin:$PATH"
export CF_FIXTURE='Deployed dnew123.cloudfront.net 0 content-templates.onlyoffice.com.s3.us-west-2.amazonaws.com 40004 http-only'
for id in E18Y5OI4JS5NAJ E3OQ4LKWZZXBRX invalid ''; do
    if bash .jenkins/verify-prod-target.sh "$id" >/dev/null 2>&1; then
        printf 'accepted invalid target: %s\n' "$id" >&2; exit 1
    fi
done
[[ ! -e "$AWS_LOG" ]]
[[ $(bash .jenkins/verify-prod-target.sh ENEW123) == dnew123.cloudfront.net ]]
for fixture in 'InProgress dnew123.cloudfront.net 0 content-templates.onlyoffice.com.s3.us-west-2.amazonaws.com 40004 http-only' 'Deployed dnew123.cloudfront.net 1 content-templates.onlyoffice.com.s3.us-west-2.amazonaws.com 40004 http-only' 'Deployed dnew123.cloudfront.net 0 content-templates.onlyoffice.com.s3.us-west-2.amazonaws.com 40002 http-only' 'Deployed dnew123.cloudfront.net 0 wrong.s3.us-west-2.amazonaws.com 40004 http-only'; do
    if CF_FIXTURE="$fixture" bash .jenkins/verify-prod-target.sh ENEW123 >/dev/null 2>&1; then
        printf 'accepted mismatching distribution: %s\n' "$fixture" >&2; exit 1
    fi
done
printf 'prod target checks passed\n'
