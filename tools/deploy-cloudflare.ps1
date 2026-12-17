# Put Deckly online (Cloudflare Pages, project "deckly"): uploads app/ + functions/ (the /api/ai function).
# Run from anywhere: powershell -ExecutionPolicy Bypass -File tools\deploy-cloudflare.ps1
# Only changed files are uploaded again. The first time, run "npx wrangler@4 login" first.
Set-Location (Split-Path $PSScriptRoot -Parent)
npx --yes wrangler@4 pages deploy app --project-name deckly --branch main --commit-dirty=true
