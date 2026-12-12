import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test as setup } from '@playwright/test';
import { ACCOUNTS, API, stateFile, type Role } from './helpers';

// One sign-in per role and run keeps the suite under the server's sign-in limit.
for (const role of Object.keys(ACCOUNTS) as Role[]) {
  setup(`as ${role}`, async ({ request, baseURL }) => {
    const { email, password } = ACCOUNTS[role];
    const response = await request.post(`${API}/auth/login`, { data: { email, password } });
    expect(response.status(), await response.text()).toBe(200);
    const { token } = await response.json();

    mkdirSync('.auth', { recursive: true });
    writeFileSync(
      stateFile(role),
      JSON.stringify({
        cookies: [],
        origins: [{ origin: baseURL, localStorage: [{ name: 'banklens_api_token', value: token }] }],
      })
    );
  });
}
