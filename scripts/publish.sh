#!/usr/bin/env bash
# Uploads dist/ to the site bucket and refreshes CloudFront. Used by the deploy
# and by the DocSpace sync, which rebuilds every page after new catalogs land.
#
#   AWS_BUCKET_URL=s3://bucket CF_DISTRIBUTION_ID=… scripts/publish.sh
#
# CF_DISTRIBUTION_ID may list several IDs, space-separated: every distribution in
# front of the bucket, as when a new one is tested beside the live one.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${AWS_BUCKET_URL:?}" "${CF_DISTRIBUTION_ID:?}"

# Hashed, so immutable. No --delete: a page cached at the edge until the invalidation
# below lands, or a tab opened before it, still asks for the previous bundle.
aws s3 sync dist "$AWS_BUCKET_URL" --exclude "*" --include "assets/*" \
  --cache-control "public, max-age=31536000, immutable"

# Pages: browsers revalidate (ETag, so a 304 when unchanged); CloudFront keeps them
# until the invalidation below. --delete removes the pages of templates that left the room.
aws s3 sync dist "$AWS_BUCKET_URL" --delete --exclude "assets/*" \
  --cache-control "public, max-age=0, must-revalidate, s-maxage=31536000"

# One wildcard path counts as one invalidation (1000 free a month).
for distribution in $CF_DISTRIBUTION_ID; do
  aws cloudfront create-invalidation --distribution-id "$distribution" --paths "/*" >/dev/null
done

# Bundles older than 30 days: no page and no open tab still points at them.
bucket=${AWS_BUCKET_URL#s3://}
prefix=${bucket#*/}
[ "$prefix" = "$bucket" ] && prefix="" || prefix="${prefix%/}/"
cutoff=$(date -u -d "30 days ago" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v-30d +%Y-%m-%dT%H:%M:%SZ)
current=$(ls dist/assets)
aws s3api list-objects-v2 --bucket "${bucket%%/*}" --prefix "${prefix}assets/" \
  --query "Contents[?LastModified<'$cutoff'].Key" --output text |
  tr '\t' '\n' |
  while read -r key; do
    [ -n "$key" ] && [ "$key" != None ] || continue
    grep -qxF "${key##*/}" <<<"$current" || aws s3 rm "s3://${bucket%%/*}/$key"
  done
