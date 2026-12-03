const ITERATIONS = 100_000;

/** Stored apart from the user so no list of users ever carries it. `id` is the user's id. */
export interface Credential {
  id: string;
  salt: string;
  hash: string;
}

export async function createCredential(userId: string, password: string): Promise<Credential> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { id: userId, salt, hash: await derive(password, salt) };
}

export async function matches(credential: Credential, password: string): Promise<boolean> {
  return (await derive(password, credential.salt)) === credential.hash;
}

async function derive(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
