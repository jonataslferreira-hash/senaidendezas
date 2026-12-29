import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../src/room.js';
import { Classroom } from '../src/network.js';

test('enquete encerra se o último participante sem voto sair', () => {
  const room = new Room('123456');
  const a = room.join({name:'Ana'}), b = room.join({name:'Bia'});
  Object.assign(room.data, {phase:'poll', votes:{[a.id]:0}});
  room.disconnect(b.id);
  assert.equal(room.data.phase, 'poll-results');
});

test('acerto da pergunta atual fica oculto até a revelação', () => {
  let now = 10000;
  const room = new Room('123456', null, () => now);
  const a = room.join({name:'Ana'});
  room.control('quiz');
  room.control('start-quiz');
  now += 3100;
  room.tick();
  room.answer(a.id, {choice:room.questions[0].correct, questionIndex:0});
  assert.equal(room.snapshot(a.id).quizRanking[0].correct, 0);
  room.reveal();
  assert.equal(room.snapshot(a.id).quizRanking[0].correct, 1);
});

test('sala envia apenas o slide atual e não repete fotos ou listas inalteradas', () => {
  const session = new Classroom(() => {}, () => {});
  const room = session.room = new Room('123456');
  const {id} = room.join({name:'Ana'});
  const player = room.data.players[0];
  Object.assign(player, {accountPhoto:'foto-teste',googleUserId:'id-privado'});
  const messages = [];
  session.connections.set(id, {open:true,incremental:true,send:msg=>messages.push(msg)});
  session.broadcast();
  assert.equal(messages[0].lesson.slides[1].model, undefined);
  assert.equal(messages[1].profiles[0].accountPhoto,'foto-teste');
  assert.ok(!JSON.stringify(messages).includes('id-privado'));
  messages.length = 0;
  session.broadcast();
  assert.deepEqual(messages[0].profiles, []);
  assert.equal(messages[0].state.ranking, undefined);
  assert.ok(!JSON.stringify(messages).includes('foto-teste'));
  session.control('slide',1);
  assert.equal(messages[1].slide.model,'hdd');
  player.accountPhoto = 'nova';
  session.broadcast();
  assert.equal(messages.at(-1).profiles[0].accountPhoto,'nova');
  session.end();
});
