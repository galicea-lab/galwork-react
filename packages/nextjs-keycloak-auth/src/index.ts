export { AuthProvider } from "./context/AuthProvider";
export type { TAuthConfig } from "./configs/auth";
// obsługa miejsca powrotu po logowaniu (?returnTo=...)
export { RETURN_TO_PARAM, sanitizeReturnPath, buildLoginHref } from "./configs/auth";
export { default as keycloakConfig } from "./configs/keycloak";
export type { KeycloakConfig } from "./configs/keycloak";
export { useAuth } from "./hooks/useAuth";
// 2026-11-10: dla aplikacji, które same odczytują token (np. po login.gov.pl).
export { userFromJwt } from "./utils/user";
export { default as LoginButton } from "./components/LoginButton";
export { default as LogoutButton } from "./components/LogoutButton";
export { default as LoginPage } from "./components/LoginPage";
export * from "./api/keycloak";
