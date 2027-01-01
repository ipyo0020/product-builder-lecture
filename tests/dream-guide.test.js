import test from 'node:test';
import assert from 'node:assert/strict';
import {dreamGuide} from '../app/dream-guide.js';

for(const code of ['ko','en']) test('Private dream worksheet '+code,()=>{
  const guide=dreamGuide(code);
  assert.ok(guide.title && guide.description);
  assert.equal((guide.html.match(/<textarea /g)||[]).length,4);
  for(let i=0;i<4;i++){
    assert.ok(guide.html.includes('for="dream-note-'+i+'"'));
    assert.ok(guide.html.includes('id="dream-note-'+i+'"'));
    assert.ok(guide.html.includes('aria-describedby="hint-'+i+'"'));
  }
  assert.doesNotMatch(guide.html,/<form|action=|<iframe|https?:\/\//);
  assert.ok(guide.html.includes('/'+code+'/dictionary/'));
  assert.ok(guide.html.includes('/'+code+'/#home'));
  assert.equal(guide.script,'<script type="module" src="/app/dream-worksheet.js"></script>');
});
