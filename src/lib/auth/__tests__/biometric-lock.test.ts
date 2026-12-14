import { describe, expect, it } from "vitest";
import {
  createBiometricUnlockToken,
  shouldAllowPasswordLogin,
} from "../biometric-lock";
import { verifyToken } from "../session";

describe("biometric-lock", () => {
  it("permite login por contraseña solo sin Passkeys o con ALLOW_PASSWORD_FALLBACK", () => {
    expect(shouldAllowPasswordLogin(0, false)).toBe(true);
    expect(shouldAllowPasswordLogin(1, false)).toBe(false);
    expect(shouldAllowPasswordLogin(3, false)).toBe(false);
    expect(shouldAllowPasswordLogin(1, true)).toBe(true);
  });

  it("genera y verifica un token HMAC válido para desbloqueo biométrico", async () => {
    const secret = "test-secret-for-biometric-unlock";
    const { token, unlockedUntil } = await createBiometricUnlockToken(
      secret,
      300
    );

    expect(unlockedUntil).toBeGreaterThan(Math.floor(Date.now() / 1000));
    const parsed = await verifyToken<{ type: string; exp: number }>(
      token,
      secret
    );
    expect(parsed?.type).toBe("bio_unlock");
    expect(parsed?.exp).toBe(unlockedUntil);
  });
});
