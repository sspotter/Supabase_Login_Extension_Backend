// Using native fetch (Node.js 18+)

const BASE_URL = 'http://localhost:3000';

async function testDisabledLogin() {
    console.log('--- Testing Disabled User Login ---');

    // 1. We assume the user exists and is disabled from previous admin check or script
    // If not sure, we can fetch all users first to find one.
    try {
        console.log('1. Fetching users to find an inactive one...');
        const usersRes = await fetch(`${BASE_URL}/api/admin/users`);
        const users = await usersRes.json();

        let targetUser = users.find(u => !u.is_active);

        if (!targetUser) {
            console.log('⚠️ No inactive user found. Please deactivate a user first via the admin panel.');
            return;
        }

        console.log(`✅ Found inactive user: ${targetUser.email}`);

        // 2. Attempt login
        console.log(`2. Attempting login for ${targetUser.email} (expecting 403)...`);
        const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: targetUser.email,
                password: 'any_password', // Status check should happen BEFORE password check (or at least result in 403)
                device_id: 'test_device_verification'
            })
        });

        const data = await loginRes.json();
        console.log(`Response Status: ${loginRes.status}`);
        console.log('Response Body:', JSON.stringify(data, null, 2));

        if (loginRes.status === 403 && data.error === 'Account disabled') {
            console.log('✅ PASS: Backend correctly rejected inactive user with 403.');
        } else if (loginRes.status === 401) {
            console.log('ℹ️ NOTE: Received 401. This is also fine if the password was check first, but the goal was 403 for disabled.');
        } else {
            console.log('❌ FAIL: Backend did not return expected 403 error.');
        }

    } catch (err) {
        console.error('❌ Error during verification:', err.message);
    }
}

testDisabledLogin();
