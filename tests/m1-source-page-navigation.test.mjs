import test from 'node:test';
import assert from 'node:assert/strict';
import {planSourcePageSelection,planSourceFileSelection} from '../src/source-page-navigation.js';

const site={entry:'index.html',files:[
 {path:'index.html'},{path:'about.html'},{path:'works.html'},
 {path:'assets/site.css'},{path:'assets/logo.svg'},{path:'scripts/main.js'}
]};

test('M1 page chooser opens the matching HTML code when viewing the active page',()=>{
 const plan=planSourcePageSelection(site,'index.html','about.html');
 assert.deepEqual(plan,{entry:'about.html',file:'about.html',pageChanged:true,fileChanged:true});
});

test('M1 page chooser preserves intentionally selected shared stylesheet or script',()=>{
 for(const file of ['assets/site.css','scripts/main.js']){
  const plan=planSourcePageSelection(site,file,'works.html');
  assert.deepEqual(plan,{entry:'works.html',file,pageChanged:true,fileChanged:false});
 }
});

test('M1 file chooser switches the visual canvas only when selecting a project HTML page',()=>{
 assert.deepEqual(planSourceFileSelection(site,'about.html'),
  {entry:'about.html',file:'about.html',pageChanged:true,fileChanged:true});
 assert.deepEqual(planSourceFileSelection(site,'assets/site.css'),
  {entry:'index.html',file:'assets/site.css',pageChanged:false,fileChanged:true});
 assert.deepEqual(planSourceFileSelection({...site,entry:'works.html'},'works.html'),
  {entry:'works.html',file:'works.html',pageChanged:false,fileChanged:true});
});

test('M1 page navigation refuses filenames outside project, including spoofed HTML paths',()=>{
 for(const invalid of ['not-there.html','../index.html','/index.html',null]){
  assert.throws(()=>planSourcePageSelection(site,'index.html',invalid));
  assert.throws(()=>planSourceFileSelection(site,invalid));
 }
 assert.throws(()=>planSourcePageSelection(site,'index.html','assets/site.css'));
});

test('M1 page navigation makes no selection changes for the current HTML entry',()=>{
 const plan=planSourcePageSelection(site,'index.html','index.html');
 assert.equal(plan.pageChanged,false);assert.equal(plan.fileChanged,false);
});
