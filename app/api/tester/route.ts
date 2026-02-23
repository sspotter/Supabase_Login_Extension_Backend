import { NextResponse } from 'next/server';

export async function GET() {
    return NextResponse.json({
        status: 'success',
        message: 'Backend is reachable!',
        timestamp: new Date().toISOString(),
        auth_required: false,
        environment: process.env.NODE_ENV
    });
}
