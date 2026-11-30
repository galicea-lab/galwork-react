
Example:

### __app.tsx:

```
import Home from 'src/components/Home'

// import { AuthProvider } from 'src/context/AuthContext'
import { AuthProvider } from '@galicea/nextjs-keycloak-auth'

type ExtendedAppProps = AppProps & {
  Component: NextPage
}


const App = (props: ExtendedAppProps) => {

  return (
<AuthProvider
  keycloak={{
    url: process.env.NEXT_PUBLIC_KEYCLOAK_URL,
    realm: process.env.NEXT_PUBLIC_KEYCLOAK_REALM,
    clientId: process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID,
  }}
>
....
    <Home />
</AuthProvider>  )
}

export default App
```

### pages/login/index.tsx

```
import { LoginPage } from '@galicea/nextjs-keycloak-auth';

const Login = () => {
  return <LoginPage />;

}

export default Login
```

### package.json:

```
"dependencies": {
    "@galicea/nextjs-keycloak-auth": "^0.1.5",
...
```

<!-- 2026-10-28: dokumentacja powrotu po logowaniu i stylów Tailwinda -->
### Powrót po logowaniu (`returnTo`)

Stronę logowania wywołuj z miejscem powrotu, np. `/login?returnTo=%2Ftasks`
(helper: `buildLoginHref(router.asPath)`). Po udanym logowaniu `LoginPage`
przechodzi pod `returnTo`, a gdy go brak - na `/`. Przy błędzie zostaje na
ekranie logowania z komunikatem. Przyjmowane są tylko ścieżki względne
(`/...`), więc parametru nie da się użyć do przekierowania na obcą domenę.

### Odświeżanie tokenu

`AuthProvider` sam pilnuje ważności tokenu access (Keycloak domyślnie 5 min):

- harmonogram odświeżania ustawia się na `exp - 90 s` i **uzbraja się od nowa
  po każdym odświeżeniu** (także gdy token wymieniło inne miejsce, np. axios
  po odpowiedzi 401);
- odświeżenie dzieje się też po powrocie do karty (`focus`/`visibilitychange`),
  jeśli token jest już blisko końca — okno w tle może opóźnić budzik;
- odświeżenie jest **jedno naraz** (budzik, start aplikacji i 401 nie wymieniają
  tego samego `refresh_token` dwa razy — przy rotacji tokenów w Keycloaku
  drugie żądanie kończy się `invalid_grant`);
- błąd przejściowy (sieć, 5xx, restart Keycloaka) nie wylogowuje: odświeżenie
  jest ponawiane z odstępem 15 s, 30 s, 60 s … do 5 min; wylogowanie następuje
  dopiero przy odpowiedzi 400/401 z Keycloaka (sesja naprawdę wygasła).

Tokenu można też odświeżyć na żądanie — `useAuth().refreshToken()` zwraca nowy
token (albo `null`, gdy sesji już nie ma). Aplikacje używają tego w interceptorze
axios: odpowiedź 401 → `refreshToken()` → ponowienie żądania z nowym tokenem:

```ts
const auth = useAuth();
const token = await auth.refreshToken(); // { access_token, refresh_token, ... } | null
```

### Tailwind

Komponenty używają klas Tailwinda - dodaj dist biblioteki do `content`
w `tailwind.config.js` aplikacji:

```
'./node_modules/@galicea-lab/nextjs-keycloak-auth/dist/**/*.{js,mjs}'
```
