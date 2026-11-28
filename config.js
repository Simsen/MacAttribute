// MacAttribute.app runtime configuration.
// clientId: Application (client) ID of a multi-tenant Entra app registration
//   (SPA platform, redirect URI = the site URL). Leave empty to let each admin
//   enter their own Client ID in the app (stored in their browser).
// tenantId: "organizations" for multi-tenant sign-in, or a tenant GUID/domain.
window.MACATTRIBUTE_CONFIG = {
  clientId: "",
  tenantId: "organizations",
};
