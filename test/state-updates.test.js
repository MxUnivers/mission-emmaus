import test from 'node:test';
import assert from 'node:assert/strict';
import { canReceiveState, stateResource, isPublicContentResource } from '../src/services/stateUpdates.js';

test('les listes diffusées respectent les droits de gestion', () => {
  assert.equal(stateResource('/api/auth/register'), 'users');
  assert.equal(stateResource('/api/newsletter/123/notes'), 'newsletter');
  assert.equal(stateResource('/api/appointments/123/status'), 'requests');
  assert.equal(stateResource('/api/gallery/folders/123/image-order'), 'gallery');
  assert.equal(stateResource('/api/notifications/read'), null);
  assert.equal(stateResource('/api/auth/login'), null);
  for (const resource of ['users','newsletter','requests','programs','pages']) {
    assert.equal(canReceiveState('superadmin', resource), true);
    assert.equal(canReceiveState('visitor', resource), false);
  }
  assert.equal(canReceiveState('support', 'newsletter'), true);
  assert.equal(canReceiveState('support', 'users'), false);
  assert.equal(canReceiveState('editor', 'programs'), true);
  assert.equal(canReceiveState('editor', 'newsletter'), false);
  assert.equal(canReceiveState('admin', '__proto__'), false);
  assert.equal(isPublicContentResource('gallery'), true);
  for(const resource of ['users','newsletter','messages','__proto__'])
    assert.equal(isPublicContentResource(resource), false);
});
