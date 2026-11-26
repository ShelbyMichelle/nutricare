import { createRemoteJWKSet, jwtVerify } from "jose";

const googleJwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

export type GoogleProfile = {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

function requireGoogleClientId(): string {
  const clientId =
    process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  if (!clientId) {
    throw new Error(
      "Google sign-in is not configured. Set GOOGLE_CLIENT_ID or NEXT_PUBLIC_GOOGLE_CLIENT_ID.",
    );
  }

  return clientId;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  const clientId = requireGoogleClientId();

  const { payload } = await jwtVerify(idToken, googleJwks, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
  });

  if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
    throw new Error("Invalid Google credential");
  }

  if (payload.email_verified === false) {
    throw new Error("Google email is not verified");
  }

  return {
    sub: payload.sub,
    email: payload.email,
    email_verified: payload.email_verified as boolean | undefined,
    name: typeof payload.name === "string" ? payload.name : undefined,
    picture: typeof payload.picture === "string" ? payload.picture : undefined,
  };
}

export async function verifyGoogleAccessToken(
  accessToken: string,
): Promise<GoogleProfile> {
  requireGoogleClientId();

  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Invalid Google credential");
  }

  const profile = (await response.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (typeof profile.sub !== "string" || typeof profile.email !== "string") {
    throw new Error("Invalid Google credential");
  }

  if (profile.email_verified === false) {
    throw new Error("Google email is not verified");
  }

  return {
    sub: profile.sub,
    email: profile.email,
    email_verified: profile.email_verified,
    name: profile.name,
    picture: profile.picture,
  };
}

export async function verifyGoogleCredential(input: {
  id_token?: string;
  access_token?: string;
}): Promise<GoogleProfile> {
  if (input.id_token) {
    return verifyGoogleIdToken(input.id_token);
  }
  if (input.access_token) {
    return verifyGoogleAccessToken(input.access_token);
  }
  throw new Error("Either id_token or access_token is required");
}
