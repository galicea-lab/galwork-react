import { UserDataType } from '../context/types';

/* 2026-11-10: jedno źródło danych użytkownika z tokenu Keycloak - dla
 * logowania (kod i login.gov.pl), wczytania zapisanych tokenów i odświeżenia.
 * - roles: role realmu + role klienta `clientId` (resource_access),
 * - groups: claim `groups` z tokenu (mapper "Group Membership"), bez zmian
 *   formatu - z pełną ścieżką ("/kandydaci") albo bez, zależnie od mappera;
 *   brak mappera = pusta lista (nie role realmu),
 * - email: claim `email`, a gdy go brak - `preferred_username`. */
export const userFromJwt = (jwt: Record<string, any> | null | undefined, clientId: string): UserDataType | null => {
  if (!jwt) return null;
  const realmRoles: string[] = jwt.realm_access?.roles || [];
  const clientRoles: string[] = jwt.resource_access?.[clientId]?.roles || [];
  const username: string = jwt.preferred_username || '';
  return {
    username,
    email: jwt.email || username,
    roles: Array.from(new Set([...realmRoles, ...clientRoles])),
    groups: Array.isArray(jwt.groups) ? jwt.groups.filter((g: unknown): g is string => typeof g === 'string') : [],
  };
};
