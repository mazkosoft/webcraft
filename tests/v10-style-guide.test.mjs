import test from 'node:test';
import assert from 'node:assert/strict';
import {createGuideProgress,normalizeCreationProgress,nextStyleLesson} from '../src/guided-creation-model.js';
test('verified style actions are restored and require every prior native action',()=>{
 const saved={...createGuideProgress('index.html'),phase:'styles',styleTrail:['draw','paint','save','sync','unknown','draw']};
 const restored=normalizeCreationProgress(saved,['index.html']);
 assert.deepEqual(restored.styleTrail,['draw','paint','save','sync']);
 assert.equal(nextStyleLesson(restored.styleTrail),'original');
 assert.equal(nextStyleLesson(['draw','paint','save','original','layers','sync','drop','live']),null);
});
