// Using native fetch (Node.js 18+)

const BASE_URL = 'http://localhost:3000';

async function testAdminUpdate() {
    console.log('--- Testing Admin User Update ---');

    try {
        // 1. Fetch users
        console.log('1. Fetching users list...');
        const getRes = await fetch(`${BASE_URL}/api/admin/users`);
        if (!getRes.ok) {
            console.error('❌ Failed to fetch users:', await getRes.text());
            return;
        }
        const users = await getRes.json();

        if (users.length === 0) {
            console.log('⚠️ No users found in database. Please register a user first.');
            return;
        }

        const targetUser = users[0];
        console.log(`✅ Found ${users.length} users. Using user: ${targetUser.email} (${targetUser.id})`);

        // 2. Attempt update
        console.log('2. Attempting PATCH update (toggling is_active)...');
        const updatePayload = {
            userId: targetUser.id,
            updates: {
                is_active: !targetUser.is_active
            }
        };

        const patchRes = await fetch(`${BASE_URL}/api/admin/users`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatePayload)
        });

        const patchData = await patchRes.json();

        if (patchRes.ok) {
            console.log('✅ Update successful!');
            console.log('Result:', JSON.stringify(patchData, null, 2));
        } else {
            console.error(`❌ Update failed with status ${patchRes.status}`);
            console.error('Error details:', JSON.stringify(patchData, null, 2));
        }

    } catch (err) {
        console.error('❌ Network error:', err.message);
    }
}

testAdminUpdate();
