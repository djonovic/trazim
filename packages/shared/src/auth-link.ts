export type AuthLink = {
  tokenHash?: string;
  type?: string;
  code?: string;
  accessToken?: string;
  refreshToken?: string;
};

/** Reads a Supabase magic-link redirect (`?token_hash=` or `#access_token=`). */
export function readAuthLink(url: string | null): AuthLink {
  if (!url) return {};
  const hash = url.split("#")[1] ?? "";
  return {
    tokenHash: param(url, "token_hash"),
    type: param(url, "type"),
    code: param(url, "code"),
    accessToken: param(hash, "access_token"),
    refreshToken: param(hash, "refresh_token"),
  };
}

function param(url: string, key: string) {
  const match = url.match(new RegExp(`(?:^|[?&#])${key}=([^&#]*)`));
  if (!match?.[1]) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
