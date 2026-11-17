import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,newPage,createNode} from '../src/model.js';
import {siteFiles} from '../src/export.js';
import {zipBytes,crc32} from '../src/zip.js';
test('standalone export has clean pages, resources and escaped content',()=>{
 const p=newProject();p.pages.push(newPage('关于','about.html'));p.pages[0].nodes.push(createNode('button',{href:'about.html'}),createNode('image'),createNode('text',{text:'<script>alert(1)</script>'}));
 const f=siteFiles(p);assert.ok(f['index.html']);assert.ok(f['about.html']);assert.ok(f['style.css']);assert.ok(f['site.js']);
 assert.ok(f['index.html'].includes('&lt;script&gt;'));assert.ok(!f['index.html'].includes('contenteditable'));assert.ok(!f['index.html'].includes('selected'));assert.ok(f['index.html'].includes('about.html'));assert.ok(f['index.html'].includes('assets/landscape.svg'));
});
test('zip has standard headers, UTF8 filenames and CRC32',()=>{
 assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
 const z=zipBytes({'你好.txt':'hello'});const v=new DataView(z.buffer);assert.equal(v.getUint32(0,true),0x04034b50);assert.equal(v.getUint16(6,true),0x800);assert.equal(v.getUint32(z.length-22,true),0x06054b50);
});
