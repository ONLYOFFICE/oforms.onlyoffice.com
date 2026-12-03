#!/usr/bin/env bash
set -euo pipefail
id=${1:-}
case "$id" in
  E18Y5OI4JS5NAJ|E3OQ4LKWZZXBRX) echo 'Legacy/test CloudFront is not a production v2 target' >&2; exit 1 ;;
esac
[[ $id =~ ^E[A-Z0-9]+$ ]] || { echo 'Configure the new PROD_V2_CF_ID before merging' >&2; exit 1; }
result=$(aws cloudfront get-distribution --id "$id" --output text --no-cli-pager --query \
  '[Distribution.Status,Distribution.DomainName,Distribution.DistributionConfig.Aliases.Quantity,Distribution.DistributionConfig.Origins.Items[?Id==`templates-pages`].DomainName | [0],Distribution.DistributionConfig.Origins.Items[?Id==`templates-api-v2`].CustomOriginConfig.HTTPPort | [0],Distribution.DistributionConfig.Origins.Items[?Id==`templates-api-v2`].CustomOriginConfig.OriginProtocolPolicy | [0]]')
read -r status domain aliases pages port protocol extra <<< "$result"
if [[ $status != Deployed || ! $domain =~ ^d[a-z0-9]+\.cloudfront\.net$ || $aliases != 0 || \
      $pages != content-templates.onlyoffice.com.s3.us-west-2.amazonaws.com || \
      $port != 40004 || $protocol != http-only || -n $extra ]]; then
  echo 'CloudFront is not the expected deployed parallel production target' >&2
  exit 1
fi
printf '%s\n' "$domain"
