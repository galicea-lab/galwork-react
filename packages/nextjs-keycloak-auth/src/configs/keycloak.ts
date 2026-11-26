export type KeycloakConfig = {
  keycloak : string,
  keycloak_client : string,
};

let keycloakConfig: KeycloakConfig =
{
  keycloak : 'https://login.galwork.net/realms/galwork',
  keycloak_client : 'transmem',
};

export default keycloakConfig
