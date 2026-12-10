import test from 'node:test';
import assert from 'node:assert/strict';
import { modelCameraKey, saveModelCamera, loadModelCamera } from '../src/model-camera-state.js';

test('a chave de câmera do modelo é estável por modelo, independente do slide', () => {
  assert.equal(modelCameraKey({ type: 'model', model: 'ssd' }), 'builtin:ssd');
  assert.equal(modelCameraKey({ type: 'model', model: 'cpu' }), 'builtin:cpu');
  assert.equal(modelCameraKey({ type: 'model', model: 'custom', customModel: { name: 'MeuRobô', assetId: 'asset-123e4567-e89b-12d3-a456-426655440000', data: 'abc' } }), 'custom:asset-123e4567-e89b-12d3-a456-426655440000');
  // Modelo próprio sem assetId (colado no rascunho): cai para nome:tamanho, ainda assim estável
  assert.equal(modelCameraKey({ type: 'model', model: 'custom', customModel: { name: 'MeuRobô', data: 'abcd' } }), 'custom:MeuRobô:4');
  assert.equal(modelCameraKey({ type: 'text' }), '');
  assert.equal(modelCameraKey(null), '');
});

test('câmera salva é recuperada no mesmo dispositivo (posição e alvo)', () => {
  const key = 'test:roundtrip-' + Date.now();
  assert.equal(loadModelCamera(key), null);
  saveModelCamera(key, { x: 6.4, y: 6.2, z: 7.6 }, { x: 0, y: 0.25, z: 0 });
  const saved = loadModelCamera(key);
  assert.ok(saved);
  assert.deepEqual(saved.position, [6.4, 6.2, 7.6]);
  assert.deepEqual(saved.target, [0, 0.25, 0]);
});

test('chave vazia nunca devolve câmera', () => {
  assert.equal(loadModelCamera(''), null);
  saveModelCamera('', { x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: 0 });
  assert.equal(loadModelCamera(''), null);
});
