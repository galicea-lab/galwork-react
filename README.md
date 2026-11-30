# galwork-react
Components for reactjs
Część projektu galwork

## Instalacja

Pakiety `@galicea-lab/*` są publikowane w publicznym rejestrze npm
**code.galicea.org**. Do instalacji nie jest potrzebny token ani konto.

> Na npmjs.org są tylko stare wersje tych pakietów (np.
> `nextjs-keycloak-auth@0.1.25`) i nie są aktualizowane. Bez poniższej
> konfiguracji menedżer pakietów pobierze je z npmjs.org albo zgłosi
> „No candidates found”.

Wystarczy jednorazowo powiązać scope `@galicea-lab` z rejestrem
w katalogu projektu.

**npm, pnpm, Yarn 1** – plik `.npmrc`:

```ini
@galicea-lab:registry=https://code.galicea.org/api/packages/galicea/npm/
```

**Yarn 2+ (Berry)** – plik `.yarnrc.yml` (Yarn 2+ nie czyta `.npmrc`):

```yaml
npmScopes:
  galicea-lab:
    npmRegistryServer: "https://code.galicea.org/api/packages/galicea/npm/"

# Yarn >= 4.10 domyślnie wstrzymuje wersje młodsze niż 24 h
npmPreapprovedPackages:
  - "@galicea-lab/*"
```

Potem instalacja jak zwykle, np.:

```sh
npm install @galicea-lab/nextjs-keycloak-auth
# lub
yarn add @galicea-lab/nextjs-keycloak-auth
```
