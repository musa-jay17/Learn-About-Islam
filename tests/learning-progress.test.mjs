import test from'node:test';import assert from'node:assert/strict';import{learningProgress}from'../lib/learning-progress.mjs';
test('material progress reaches 100 percent independently of assignments and announcements',()=>{
 const content=[{id:1,type:'note'},{id:2,type:'video'},{id:3,type:'material'},{id:4,type:'assignment'},{id:5,type:'announcement'}];
 const saved=[{contentId:1,completed:true},{contentId:4,completed:true},{contentId:999,completed:true}];
 const partial=learningProgress(content,saved);assert.equal(partial.total,3);assert.equal(partial.completed.size,1);assert.equal(partial.percentage,33);
 const full=learningProgress(content,[...saved,{contentId:2,completed:true},{contentId:3,completed:true}]);assert.equal(full.completed.size,3);assert.equal(full.percentage,100);
});
test('empty material sets, unchecked lessons and duplicate saved entries cannot inflate progress',()=>{
 assert.equal(learningProgress([{id:1,type:'assignment'}],[{contentId:1,completed:true}]).percentage,0);
 const p=learningProgress([{id:2,type:'audio'},{id:3,type:'note'}],[{contentId:2,completed:true},{contentId:2,completed:true},{contentId:3,completed:false}]);assert.equal(p.completed.size,1);assert.equal(p.percentage,50);
});
