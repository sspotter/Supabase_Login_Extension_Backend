import { SignJWT, jwtVerify } from 'jose';

const JWT_SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY || 'default_fallback_change_me';
const encodedSecret = new TextEncoder().encode(JWT_SECRET);

console.log("[JWT] Initialized. Secret length:", JWT_SECRET?.length || 0, "Fallback used:", JWT_SECRET === 'default_fallback_change_me');

export interface SessionPayload {
    userId: string;
    sessionId: string;
    tokenVersion: number;
    email: string;
}

/**
 * Signs a custom JWT for the extension session
 */
export async function signSessionToken(payload: SessionPayload): Promise<string> {
    return await new SignJWT({ ...payload })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('30d') // Sessions last 30 days
        .sign(encodedSecret);
}

/**
 * Verifies the custom JWT and returns the payload
 */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
    try {
        const { payload } = await jwtVerify(token, encodedSecret, {
            algorithms: ['HS256'],
        });
        return payload as any as SessionPayload;
    } catch (error) {
        console.error('JWT verification failed:', error);
        return null;
    }
}
