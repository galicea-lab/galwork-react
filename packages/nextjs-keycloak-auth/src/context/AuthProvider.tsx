import { createContext, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthValuesType, UserDataType } from './types';
import { clearAllAuthRelatedStorage, TAuthToken, getAuthTokens, storeAuthTokens, buildAuthConfig }
  from '../configs/auth';
import defaultKeycloakConfig, { KeycloakConfig } from '../configs/keycloak';
import { parseJwt } from '../utils/jwt';
import { userFromJwt } from '../utils/user';

/* 2026-11-29: odświeżanie tokenu w tle było zawodne w dwóch miejscach:
 *  - budzik ustawiano na `exp - 60 s`, a po wybudzeniu sprawdzano
 *    `exp < now + 60 s` - przy wybudzeniu dokładnie w terminie warunek był
 *    fałszywy, odświeżenie nie następowało, a nowy budzik już się nie
 *    uzbrajał (sesja ginęła po cichu, bez żadnego zdarzenia w konsoli),
 *  - każde niepowodzenie (sieć, 5xx, restart Keycloaka) kończyło się
 *    natychmiastowym wylogowaniem, bez ponowienia.
 * Teraz: margines i termin liczone są z tego samego punktu odniesienia,
 * budzik uzbraja się po KAŻDEJ zmianie tokenu, a chwilowe błędy odświeżania
 * mają ponowienie z rosnącym odstępem. Wylogowanie tylko przy odpowiedzi
 * 400/401 z Keycloaka (invalid_grant/invalid_client/unauthorized_client),
 * czyli gdy sesji naprawdę już nie ma. */
const REFRESH_MARGIN_SECONDS = 90;
const RETRY_BASE_MS = 15_000;
const RETRY_MAX_MS = 5 * 60_000;

/** `exp` z tokenu (sekundy) albo null, gdy tokenu nie da się odczytać. */
function jwtExpSeconds(token: string | null | undefined): number | null {
  if (!token) return null;
  try {
    const decoded = parseJwt(token);
    return decoded && typeof decoded.exp === 'number' ? decoded.exp : null;
  } catch {
    return null;
  }
}

/** Ile sekund zostało tokenowi access (null = niezależne od zegara). */
function tokenRemainingSeconds(token: TAuthToken | null): number | null {
  if (!token?.access_token) return null;
  const exp = jwtExpSeconds(token.access_token);
  if (exp !== null) return exp - Date.now() / 1000;
  if (token.expires_at) return token.expires_at / 1000 - Date.now() / 1000;
  if (token.expires_in) return token.expires_in;
  return null;
}

/* 2026-11-29: `refreshToken` w kontekście - aplikacje mogą odświeżyć token
 * na żądanie (np. axios po 401) i ponowić żądanie, zamiast wylogowywać
 * użytkownika, gdy budzik w tle nie zdążył (uśpiony laptop, karta w tle). */
const defaultAuthContext: AuthValuesType = {
  user: null,
  loading: true,
  authToken: null,
  refreshToken: async () => null,
  setUser: () => null,
  setAuthToken: () => null,
  setLoading: () => null,
  logout: () => Promise.resolve(),
};

export const AuthContext = createContext(defaultAuthContext);

type AuthProps = {
  children: ReactNode;
  /** Zob. LoginPage/LoginButton - musi być ten sam obiekt, który dostają
   * one, inaczej odświeżanie tokenu (refreshToken poniżej) trafia w zły
   * realm/client (bug: wcześniej AuthProvider zawsze używał domyślnego
   * keycloakConfig z configs/keycloak.ts, niezależnie od tego, co
   * faktycznie skonfigurował konsument biblioteki). */
  keycloakConfig?: KeycloakConfig;
};

export const AuthProvider = ({ children, keycloakConfig }: AuthProps) => {
  /* 2026-11-10: zależność od wartości, nie od obiektu - aplikacje
   * przekazują keycloakConfig jako literał, nowy przy każdym renderze, co
   * zmieniało refreshToken i ponownie uruchamiało initAuth (loading=true). */
  const realmUrl = (keycloakConfig ?? defaultKeycloakConfig).keycloak;
  const clientId = (keycloakConfig ?? defaultKeycloakConfig).keycloak_client;
  const authConfig = useMemo(
    () => buildAuthConfig({ keycloak: realmUrl, keycloak_client: clientId }),
    [realmUrl, clientId],
  );
  const [user, setUser] = useState<UserDataType | null>(null);
  const [loading, setLoading] = useState<boolean>(defaultAuthContext.loading);
  const [authToken, setAuthTokenState] = useState<TAuthToken | null>(null);

  // Ref umożliwiający stabilność refreshToken niezależnie od zmian stanu authToken
  const authTokenRef = useRef(authToken);
  const refreshInFlight = useRef<Promise<TAuthToken | null> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryDelay = useRef(0);
  /* 2026-11-29: ponowienie po chwilowym błędzie. Trzymane w ref, żeby
   * `refreshToken` (i budzik) nie zależały od kolejności deklaracji. */
  const scheduleRetryRef = useRef<() => void>(() => {});

  // Stabilizowana funkcja setAuthToken
  const setAuthToken = useCallback((token: TAuthToken | null) => {
    /* 2026-11-10: ref aktualizowany synchronicznie razem ze stanem.
     * Wcześniej nigdy nie był ustawiany, więc refreshToken zawsze widział
     * brak refresh_token i wylogowywał - zamiast odświeżenia minutę przed
     * wygaśnięciem tokenu. Synchronicznie, bo initAuth woła refreshToken
     * zaraz po setAuthToken, przed ponownym renderem. */
    authTokenRef.current = token;
    setAuthTokenState(token);
    if (token) {
      storeAuthTokens(token);
    } else {
      clearAllAuthRelatedStorage();
    }
  }, []);

  // Stabilizowana funkcja logout
  const handleLogout = useCallback(() => {
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    retryDelay.current = 0;
    setUser(null);
    setAuthToken(null);
    setLoading(false);
  }, [setAuthToken]);

  const scheduleRetry = useCallback(() => {
    scheduleRetryRef.current();
  }, []);

  // Stabilizowana funkcja refreshToken (jedno odświeżenie naraz - budzik, init i 401)
  const refreshToken = useCallback(async () => {
    if (refreshInFlight.current) return refreshInFlight.current;

    const run = (async (): Promise<TAuthToken | null> => {
      const token = authTokenRef.current;
      if (!token?.refresh_token) {
        console.warn('No refresh token available, logging out.');
        handleLogout();
        return null;
      }

      let response: Response;
      try {
        response = await fetch(authConfig.tokenEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            client_id: authConfig.clientId,
            refresh_token: token.refresh_token,
          }),
        });
      } catch (err) {
        // sieć, CORS, restart przeglądarki z odciętym Keycloakiem - ponów, nie wylogowuj
        console.warn('Token refresh request failed (network):', err);
        scheduleRetry();
        return null;
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        if (response.status === 400 || response.status === 401) {
          // invalid_grant/invalid_client - refresh_token wygasł albo sesja została unieważniona
          console.error('Refresh token rejected:', response.status, errorText);
          handleLogout();
          return null;
        }
        console.warn('Temporary token refresh failure:', response.status, errorText);
        scheduleRetry();
        return null;
      }

      let refreshed: TAuthToken;
      try {
        refreshed = (await response.json()) as TAuthToken;
      } catch (err) {
        console.warn('Token refresh response is not JSON:', err);
        scheduleRetry();
        return null;
      }
      if (!refreshed?.access_token) {
        console.warn('Token refresh response without access_token.');
        scheduleRetry();
        return null;
      }

      // 2026-11-10: gdy odpowiedź nie zawiera nowego refresh_token, zostaje dotychczasowy.
      const newToken: TAuthToken = { ...refreshed, refresh_token: refreshed.refresh_token || token.refresh_token };
      retryDelay.current = 0;
      setAuthToken(newToken);
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }

      // 2026-11-10: dane użytkownika jak przy logowaniu (utils/user.ts).
      const userData = userFromJwt(parseJwt(newToken.access_token), authConfig.clientId);
      if (userData) setUser(userData);
      return newToken;
    })();

    refreshInFlight.current = run.finally(() => {
      refreshInFlight.current = null;
    });
    return refreshInFlight.current;
  }, [handleLogout, setAuthToken, authConfig, scheduleRetry]);

  // Ponowienie odświeżenia z rosnącym odstępem (bez wylogowywania).
  useEffect(() => {
    scheduleRetryRef.current = () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryDelay.current = retryDelay.current ? Math.min(retryDelay.current * 2, RETRY_MAX_MS) : RETRY_BASE_MS;
      const delay = retryDelay.current;
      retryTimer.current = setTimeout(() => {
        retryTimer.current = null;
        void refreshToken();
      }, delay);
    };
    return () => {
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }
    };
  }, [refreshToken]);

  // Inicjalizacja autentykacji (uruchamia się raz)
  useEffect(() => {
    const initAuth = async () => {
      setLoading(true);
      const stored = getAuthTokens();

      if (!stored?.access_token) {
        setLoading(false);
        return;
      }

      try {
        // 2026-11-10: wcześniej groups=[] i bez ról klienta - menu zależne
        // od grup różniło się po przeładowaniu strony.
        const userData = userFromJwt(parseJwt(stored.access_token), authConfig.clientId);
        if (userData) setUser(userData);
        setAuthToken(stored);

        /* 2026-11-29: token wygasły w momencie wejścia do aplikacji.
         * Jest refresh_token - wymieniamy go (sesja trwa dalej); nie ma go
         * (np. login.gov.pl) - kończymy logowanie zamiast pokazywać martwą
         * sesję. Margines większy niż stary 30 s, żeby uniknąć wyścigu
         * z pierwszym żądaniem API. */
        const remaining = tokenRemainingSeconds(stored);
        if (remaining !== null && remaining <= 0 && !stored.refresh_token) {
          handleLogout();
          return;
        }
        if (remaining === null || remaining <= REFRESH_MARGIN_SECONDS) {
          await refreshToken();
        }
      } catch (e) {
        console.error('Error initializing authentication or parsing tokens:', e);
        handleLogout();
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, [refreshToken, handleLogout, setAuthToken, authConfig]);

  /* 2026-11-29: harmonogram odświeżania uzbraja się przy każdej zmianie
   * access_token (logowanie, odświeżenie, wczytanie z sessionStorage) i po
   * wybudzeniu odświeża natychmiast, jeśli token jest już blisko końca.
   * Gdy token wymieniło inne miejsce (np. axios po 401), nowy token ustawi
   * kolejny budzik. */
  useEffect(() => {
    if (!authToken?.access_token) return;
    const remaining = tokenRemainingSeconds(authToken);
    if (remaining === null) return;

    const margin = Math.min(REFRESH_MARGIN_SECONDS, Math.max(remaining / 2, 1));
    if (remaining <= margin) {
      const timer = setTimeout(() => {
        void refreshToken();
      }, 500);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      void refreshToken();
    }, (remaining - margin) * 1000);
    return () => clearTimeout(timer);
  }, [authToken?.access_token, refreshToken]);

  // Karta w tle, uśpiony laptop: po powrocie do karty odśwież token, jeśli już blisko końca.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onWake = () => {
      const remaining = tokenRemainingSeconds(authTokenRef.current);
      if (remaining !== null && remaining <= REFRESH_MARGIN_SECONDS) {
        void refreshToken();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onWake();
    };
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshToken]);

  const value = useMemo<AuthValuesType>(
    () => ({
      user,
      loading,
      authToken,
      refreshToken,
      setUser,
      setAuthToken,
      setLoading,
      logout: handleLogout,
    }),
    [user, loading, authToken, refreshToken, setUser, setLoading, setAuthToken, handleLogout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
