# Publikacja na GitHub

- Forgejo: https://code.galicea.org/labc/galwork-react
- GitHub: https://github.com/galicea-lab/galwork-react

Forgejo jest jedynym źródłem prawdy. GitHub jest jednokierunkowym mirror
wydań — nikt nie commituje tam ręcznie.

## Przepływ

1. Praca i commity trafiają do Forgejo. Push na `main` tylko weryfikuje
   znaczniki AI i buduje projekt — nic nie publikuje.
2. Wydanie powstaje wyłącznie przez tag `v*` na commicie, który ma już
   przejrzane komentarze AI i aktualną wersję w `package.json`.
3. Forgejo Actions uruchamia `npm ci`, `check:ai:release`, build oraz
   `scripts/public-export.mjs`.
4. Wyeksportowane drzewo jest commitowane w dedykowanym klonie repo GitHub
   i pushowane na `main`.
5. Ten sam tag uruchamia publikację pakietów do npm
   (`.forgejo/workflows/publish-npm.yml`).

## Komentarze AI

- Znacznik `AI RRRR-MM-DD` służy do audytu i code review.
- `forgejo:begin/end` nie jest potrzebne. Opcjonalne `AI-BEGIN`/`AI-END`
  stosuj tylko wtedy, gdy musisz dokładnie wyznaczyć blok kodu bez komentarza.
- Przed tagiem `npm run check:ai:release` musi przejść. Oznacza to, że każdy
  komentarz AI został usunięty, przeniesiony do `docs/internal/` albo
  przepisany przez programistę jako zwykły komentarz publiczny.
- W trakcie developmentu `npm run check:ai` tylko waliduje format i daty.

## Konfiguracja Forgejo

Sekrety:

- `GITHUB_MIRROR_TOKEN` — fine-grained PAT z `contents: write` tylko dla
  `galicea-lab/galwork-react`.
- `NPM_TOKEN` — granularny token npm z prawem publikacji i obejściem 2FA
  dla CI. Forgejo nie korzysta z OIDC/trusted publishing npm.

Docelowe repo GitHub musi istnieć i mieć gałąź `main`. Push wykonuje bot;
włącz ochronę gałęzi i nie pozwalaj na bezpośrednie commity ludzi.

## Wymagania przed pierwszym wydaniem

- Usunięty lub przejrzany znacznik `AI` `2026-10-15` w
  `packages/rjsf-widgets/src/theme.tsx`.
- Dodane sekrety `GITHUB_MIRROR_TOKEN` i `NPM_TOKEN` w Forgejo.
- Tag `v*` utworzony dopiero po code review. `.github/workflows` nie jest
  częścią mirrora; publikacja npm odbywa się z Forgejo.
