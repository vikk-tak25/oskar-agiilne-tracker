const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const tempDir = mkdtempSync(path.join(os.tmpdir(), 'kanban-tracker-'));
const tempDataFile = path.join(tempDir, 'stories.json');
const seedFile = path.join(__dirname, '..', 'data', 'stories.json');

writeFileSync(tempDataFile, readFileSync(seedFile, 'utf8'), 'utf8');
process.env.STORY_DATA_FILE = tempDataFile;

const app = require('../src/server');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(tempDir, { recursive: true, force: true });
});

async function request(url, options = {}) {
  const response = await fetch(`${baseUrl}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  return { response, body };
}

test('GET /api/stories returns seeded backlog', async () => {
  const { response, body } = await request('/api/stories');

  assert.equal(response.status, 200);
  assert.equal(Array.isArray(body), true);
  assert.equal(body.length, 4);
  assert.deepEqual(body.filter((story) => story.status === 'todo').map((story) => story.id), [1, 3, 4]);
});

test('story lifecycle endpoints work', async () => {
  const createdPayload = {
    title: 'Lisa test-story',
    description: 'Testib REST API elutsüklit.',
    status: 'todo',
    points: 2,
    acceptanceCriteria: ['Story saab luua.'],
  };

  const created = await request('/api/stories', {
    method: 'POST',
    body: JSON.stringify(createdPayload),
  });

  assert.equal(created.response.status, 201);
  assert.equal(created.body.title, createdPayload.title);

  const updated = await request(`/api/stories/${created.body.id}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...createdPayload,
      title: 'Uuendatud test-story',
      status: 'doing',
      points: 3,
      acceptanceCriteria: ['Muudetud story.'],
    }),
  });

  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.status, 'doing');
  assert.equal(updated.body.points, 3);

  const statusChanged = await request(`/api/stories/${created.body.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'done' }),
  });

  assert.equal(statusChanged.response.status, 200);
  assert.equal(statusChanged.body.status, 'done');

  const comment = await request(`/api/stories/${created.body.id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ text: 'Kommentaari test.' }),
  });

  assert.equal(comment.response.status, 201);
  assert.equal(comment.body.text, 'Kommentaari test.');
  assert.match(comment.body.createdAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);

  const deleted = await request(`/api/stories/${created.body.id}`, {
    method: 'DELETE',
  });

  assert.equal(deleted.response.status, 204);
});

test('PATCH /api/stories/reorder persists backlog order', async () => {
  const beforeReorder = await request('/api/stories');
  const backlogIds = beforeReorder.body.filter((story) => story.status === 'todo').map((story) => story.id);
  const reversed = [...backlogIds].reverse();

  const reordered = await request('/api/stories/reorder', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds: reversed }),
  });

  assert.equal(reordered.response.status, 200);
  assert.deepEqual(reordered.body.filter((story) => story.status === 'todo').map((story) => story.id), reversed);

  const reset = await request('/api/stories/reorder', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds: backlogIds }),
  });

  assert.equal(reset.response.status, 200);
  assert.deepEqual(reset.body.filter((story) => story.status === 'todo').map((story) => story.id), backlogIds);
});

test('PATCH /api/stories/reorder rejects duplicate story IDs', async () => {
  const beforeReorder = await request('/api/stories');
  const backlogIds = beforeReorder.body.filter((story) => story.status === 'todo').map((story) => story.id);
  const duplicateIds = [backlogIds[0], backlogIds[0], ...backlogIds.slice(1)];

  const response = await request('/api/stories/reorder', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds: duplicateIds }),
  });

  assert.equal(response.response.status, 400);
  assert.match(response.body.error, /korduvaid/i);
});

test('DELETE /api/stories/:id/comments/:commentId removes a comment', async () => {
  const created = await request('/api/stories', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Kommentaari kustutuse test',
      description: 'Testib kommentaari kustutamist.',
      status: 'todo',
      points: 1,
      acceptanceCriteria: ['Kommentaar lisatakse.'],
    }),
  });

  assert.equal(created.response.status, 201);

  const comment = await request(`/api/stories/${created.body.id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ text: 'Kustutatav kommentaar.' }),
  });

  assert.equal(comment.response.status, 201);

  const deleted = await request(`/api/stories/${created.body.id}/comments/${comment.body.id}`, {
    method: 'DELETE',
  });

  assert.equal(deleted.response.status, 204);
});
