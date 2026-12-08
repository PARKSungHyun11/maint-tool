import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // Source and native signing artifacts must not be exposed to the LAN by default.
    host: "127.0.0.1",
    allowedHosts: ["terminal.local", "localhost"],
    fs: {
      strict: true,
      deny: [
        ".env", ".env.*", "**/.git/**", "**/*.{crt,pem,key,p8,p12,pfx,jks,keystore,mobileprovision}",
        "**/release/**", "**/ios/**", "**/android/**", "**/supabase/**",
      ],
    },
  },
});
