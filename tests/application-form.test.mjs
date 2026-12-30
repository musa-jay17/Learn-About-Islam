import test from 'node:test';
import assert from 'node:assert/strict';
import {collectAnswers,validateAnswers,programmeQuestions,formSections,documentChecklist} from '../lib/application-form.mjs';
const now=new Date('2026-12-30T12:00:00Z');
function valid(program='Diploma in Islamic Studies'){
 const f=new FormData();
 for(const field of [...formSections.flatMap(s=>s.fields),...programmeQuestions[program]])if(field.required)f.set(field.name,field.type==='select'?field.options[0]:'Example');
 f.set('program',program);f.set('dateOfBirth','2000-01-01');f.set('age','26');f.set('message',Array(100).fill('knowledge').join(' '));f.set('applicantSignature','Sample Student');f.set('signatureDate','2026-12-30');
 documentChecklist.forEach((_,i)=>f.set('document'+i,'Pending'));return f;
}
test('all four programme-specific forms validate and preserve their answers',()=>{
 for(const p of Object.keys(programmeQuestions)){const f=valid(p);const fields=programmeQuestions[p];for(const field of fields){if(field.type==='checkboxes')field.options.slice(0,2).forEach(o=>f.append(field.name,o));else if(!field.required)f.set(field.name,field.type==='select'?field.options[0]:'Example answer')}
 const a=collectAnswers(f);assert.equal(validateAnswers(a,now),'');for(const field of fields)assert.deepEqual(a[field.name],field.type==='checkboxes'?field.options.slice(0,2):f.get(field.name));}
});
test('checkbox arrays survive submission and inactive questions and official fields are ignored',()=>{const f=valid('Certificate in Arabic Language');f.append('learningSettings','Masjid');f.append('learningSettings','Self-learning');f.set('grammarDetails','Inactive answer');f.set('admissionDecision','Admitted');const a=collectAnswers(f);assert.deepEqual(a.learningSettings,['Masjid','Self-learning']);assert.equal(a.grammarDetails,undefined);assert.equal(a.admissionDecision,undefined)});
test('age, guardian consent and word count are validated on the server',()=>{const a=collectAnswers(valid());assert.match(validateAnswers({...a,dateOfBirth:'2010-01-01',age:'16'},now),/17 or above/);assert.match(validateAnswers({...a,age:'27'},now),/match/);assert.match(validateAnswers({...a,dateOfBirth:'2009-01-01',age:'17'},now),/guardian/);assert.match(validateAnswers({...a,message:'too short'},now),/100–200/);assert.match(validateAnswers({...a,document0:''},now),/checklist/);assert.match(validateAnswers({...a,dateOfBirth:'2000-02-31'},now),/valid date/)});
