import assert from 'node:assert/strict';
import {test} from 'node:test';
import {snapshotThumbnail} from '../src/resource-thumbnail.js';

test('resource preview renders a bounded original and safe managed class declarations with inline precedence',()=>{
 const element={kind:'snapshot',w:290,h:103,snapshot:{tag:'section',attrs:{class:'hs-style-frame'},styles:{},children:[
  {tag:'div',attrs:{class:'hs-style-inner'},styles:{width:'50%','border-radius':'17px'},children:[{text:'Readable art'}]}
 ]}};
 const url=snapshotThumbnail(element,{},[],{
  'hs-style-frame':{'background-color':'#fff','background-image':'url(https://example.invalid/logo.png)'},
  'hs-style-inner':{'background-color':'#ccc','border-radius':'99px'}
 });
 const svg=decodeURIComponent(url.split(',').slice(1).join(','));
 assert.match(svg,/width:290px;height:103px;background-color:#fff/);
 assert.match(svg,/background-color:#ccc;border-radius:17px;width:50%/);
 assert.match(svg,/Readable art/);
 assert.doesNotMatch(svg,/https?:\/\/example\.invalid|99px/);
});
