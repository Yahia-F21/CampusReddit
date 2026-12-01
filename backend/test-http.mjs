// Run against a fresh local DEMO server: node test-http.mjs. This intentionally creates/removes demo records.
import assert from 'node:assert/strict';
const base = process.env.TEST_API || 'http://localhost:5000/api';
async function call(path, method = 'GET', token, body, status = 200) { const headers = {}; if (token)
    headers.Authorization = `Bearer ${token}`; if (body)
    headers['Content-Type'] = 'application/json'; const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined }); const data = await r.json(); assert.equal(r.status, status, `${method} ${path}: ${JSON.stringify(data)}`); return data; }
const health = await call('/health');
assert.equal(health.demo, true, 'Only run against a local demo server');
const [owner, student] = await call('/demo/users');
const a = (await call('/demo/login', 'POST', null, { userId: owner.id })).token;
const b = (await call('/demo/login', 'POST', null, { userId: student.id })).token;
const community = await call('/communities', 'POST', a, { name: 'Study' + Date.now().toString().slice(-10), description: 'HTTP smoke test' }, 201);
const id = community._id;
assert.equal(community.isModerator, true);
await call(`/communities/${id}/membership`, 'PUT', null, null, 401);
const joins = await Promise.all([call(`/communities/${id}/membership`, 'PUT', b), call(`/communities/${id}/membership`, 'PUT', b)]);
assert.equal(joins[1].memberCount, 2);
assert.equal((await call(`/communities/${id}/membership`, 'DELETE', b)).memberCount, 1);
const web = (await call('/communities', 'GET', a)).find(c => c.slug === 'webdevelopment');
const posts = (await call(`/communities/${web._id}/posts`)).items;
const spam = posts.find(p => p.title.startsWith('Spam:'));
assert.ok(spam, 'Restart fresh memory demo before running this test');
await call(`/communities/${web._id}/moderation/post/${spam._id}`, 'DELETE', b, null, 403);
await call(`/communities/${web._id}/moderation/post/${spam._id}`, 'DELETE', a);
assert.ok(!(await call(`/communities/${web._id}/posts`)).items.some(p => p._id === spam._id));
console.log('HTTP smoke checks passed. Restart the memory server to restore demo data.');
