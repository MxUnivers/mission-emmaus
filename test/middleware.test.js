import test from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../src/models/User.js';
import { Video } from '../src/models/Video.js';
import { announce, liveEvents } from '../src/services/live.js';

test('password is hashed by the save middleware',async()=>{
  const user=new User({email:'test@example.org',password:'a-long-password'});
  await User.schema.s.hooks.execPre('save',user,[]);
  assert.notEqual(user.password,'a-long-password');
  assert.equal(await user.comparePassword('a-long-password'),true);
});
test('video save middleware derives the thumbnail',async()=>{
  const video=new Video({title:{fr:'Essai'},videoUrl:'https://www.youtube.com/watch?v=abcdefghijk'});
  await Video.schema.s.hooks.execPre('save',video,[]);
  assert.match(video.thumbnail,/abcdefghijk/);
});
test('publication is broadcast to local listeners',()=>{
  let received;
  const listener=data=>{received=data;};
  liveEvents.once('publication',listener);
  announce('event','123');
  assert.deepEqual(received,{type:'event',id:'123'});
});
