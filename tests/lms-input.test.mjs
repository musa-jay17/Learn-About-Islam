import test from 'node:test';import assert from 'node:assert/strict';import {readProgramme} from '../lib/lms-input.mjs';import {programmeQuestions} from '../lib/application-form.mjs';
test('content publishing preserves every full 2027 programme name',()=>{for(const title of Object.keys(programmeQuestions)){const f=new FormData();f.set('program',title);assert.equal(readProgramme(f),title)}});
