#!/usr/bin/env bash
# Publish this checkout to GitHub Pages. Safe to rerun after a partial publish.
set -euo pipefail
cd "$(dirname "$0")/.."
repo=JohnMcGue/bazaar-keywords
url=https://johnmcgue.github.io/bazaar-keywords/
api="repos/$repo"
login=$(gh api user --jq .login)
if [[ "${login,,}" != johnmcgue ]]; then
    echo "Expected the JohnMcGue GitHub account. Active account is $login." >&2
    exit 1
fi
if [[ "$(git branch --show-current)" != main || -n "$(git status --porcelain)" ]]; then
    echo "Publish the committed version from a clean main branch." >&2
    exit 1
fi
if ! git remote get-url origin >/dev/null 2>&1; then
    gh repo create "$repo" --public --source=. --remote=origin --homepage "$url" \
        --description "Keyword concentration across heroes, items and skills in The Bazaar"
fi
case "$(git remote get-url --push origin)" in
    "https://github.com/$repo"|"https://github.com/$repo.git"|"git@github.com:$repo.git") ;;
    *) echo "Unexpected origin. Expected $repo." >&2; exit 1 ;;
esac
if [[ "$(gh api "$api" --jq .visibility)" != public ]]; then
    echo "The target repository must be public." >&2
    exit 1
fi
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin main
if [[ "$(gh api "$api" --jq .has_pages)" != true ]]; then
    gh api --method POST "$api/pages" -f 'source[branch]=main' -f 'source[path]=/docs' --silent
elif [[ "$(gh api "$api/pages" --jq '.source.branch + .source.path')" != main/docs ]]; then
    echo "Pages is already configured with a different source." >&2
    exit 1
fi
echo "Waiting for Pages at $url"
for attempt in {1..36}; do
    status=$(gh api "$api/pages" --jq .status)
    if [[ "$status" == errored ]]; then
        gh api "$api/pages/builds/latest" --jq .error >&2
        exit 1
    fi
    if [[ "$status" == built ]] && curl --fail --silent --location "${url}data/snapshot.js" | cmp -s docs/data/snapshot.js - \
        && curl --fail --silent --location "$url" | cmp -s docs/index.html -; then
        echo "Verified $url"
        exit 0
    fi
    sleep 5
done
echo "The site has not yet served this revision. Check https://github.com/$repo/actions" >&2
exit 1
