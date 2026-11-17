import test from 'node:test';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {renderSourceHTML} from '../src/source-project.js';

test('injected editor canvas receives usable layout gap geometry code',()=>{
 const html=renderSourceHTML('<!doctype html><html><body><main></main></body></html>',{},'http://127.0.0.1:4173');
 const embedded=html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];
 assert.ok(embedded,'the iframe must contain an editor script');
 assert.match(embedded,/function layoutGapHandles\s*\(/,'new helper must be included in the iframe');
 assert.match(embedded,/function installDOMCanvas\s*\(/,'original canvas editor must remain');
 assert.doesNotThrow(()=>new Script(embedded),'serialized editor code must remain syntactically valid');
});
