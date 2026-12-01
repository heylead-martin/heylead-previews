/* Per-person page scoping. Login itself is handled by Cloudflare Access
 * (previews.heylead.com), which verifies the email. auth.js reads the verified
 * email from /cdn-cgi/access/get-identity and applies the "allow" list below.
 * Emails not listed here (and not matching a domain rule) are treated as full
 * access, because Access already restricts who can sign in at all.
 */
window.PREVIEWS_AUTH = {
  sessionKey: "heylead_previews_identity_v1",
  scoped: [
    {
      domains: ["oculogica.com"],
      allow: ["/oculogica", "/snap", "/snap-v2"]
    }
  ]
};
