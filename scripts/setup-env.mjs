#!/usr/bin/env node
import crypto from "node:crypto";

const password = process.argv[2];

if (!password) {
  console.error('Uso: node scripts/setup-env.mjs "tu-contraseña-segura"');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString("hex");
const derived = crypto.scryptSync(password, salt, 64).toString("hex");
const authPasswordHash = `${salt}:${derived}`;
const sessionSecret = crypto.randomBytes(32).toString("hex");
const iosShortcutToken = crypto.randomBytes(24).toString("base64url");

console.log("# Copia estas variables en tu archivo .env.local y en Vercel:\n");
console.log(`AUTH_PASSWORD_HASH="${authPasswordHash}"`);
console.log(`SESSION_SECRET="${sessionSecret}"`);
console.log(`IOS_SHORTCUT_TOKEN="${iosShortcutToken}"`);
console.log('WEBAUTHN_RP_ID="localhost"');
console.log('WEBAUTHN_ORIGIN="http://localhost:3000"');
