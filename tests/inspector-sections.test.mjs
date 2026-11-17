import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutSectionDefaults,normalizeLayoutSections,setLayoutSection,expandLayoutSections,allLayoutSectionsExpanded,relevantLayoutSections} from '../src/inspector-sections.js';

test('layout inspector defaults prioritize arrangement and spacing, without hiding advanced controls permanently',()=>{
 assert.deepEqual(normalizeLayoutSections(null),layoutSectionDefaults);
 assert.equal(layoutSectionDefaults.arrange,true);
 assert.equal(layoutSectionDefaults.spacing,true);
 assert.equal(layoutSectionDefaults.padding,false);
 assert.equal(layoutSectionDefaults.alignment,false);
});

test('stored inspector preferences are validated and do not inject arbitrary keys',()=>{
 assert.deepEqual(normalizeLayoutSections('{"arrange":false,"padding":true,"invalid":true,"spacing":"yes"}'),{
  arrange:false,alignment:false,spacing:true,padding:true,
 });
 assert.deepEqual(normalizeLayoutSections('{broken'),layoutSectionDefaults);
 assert.deepEqual(normalizeLayoutSections([true,false]),layoutSectionDefaults);
});

test('layout inspector can expand all or return to a compact view',()=>{
 const expanded=expandLayoutSections();
 assert.equal(allLayoutSectionsExpanded(expanded),true);
 assert.equal(allLayoutSectionsExpanded(layoutSectionDefaults),false);
 assert.equal(setLayoutSection(expanded,'padding',false).padding,false);
 assert.deepEqual(setLayoutSection(layoutSectionDefaults,'__proto__',true),layoutSectionDefaults);
});

test('irrelevant alignment/wrap controls do not compete with core flow editing',()=>{
 assert.deepEqual(relevantLayoutSections('flow'),{alignment:false,gridTracks:false,wrap:false});
 assert.deepEqual(relevantLayoutSections('row'),{alignment:true,gridTracks:false,wrap:true});
 assert.deepEqual(relevantLayoutSections('grid'),{alignment:true,gridTracks:true,wrap:false});
});
