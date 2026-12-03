import {test} from 'node:test';
import assert from 'node:assert/strict';

test('language URLs, saved browser choice, browser language and fallback work independently of lottery preference',async()=>{
  globalThis.location={hostname:'localhost',pathname:'/'};
  const values=new Map([['mongmongi.lottery','powerball']]);
  globalThis.localStorage={getItem:key=>values.get(key)};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{language:'ko-KR'}});
  const {initialLanguage}=await import('../app/global.js');
  assert.equal(initialLanguage(),'ko');
  values.set('mongmongi.language','en');
  assert.equal(initialLanguage(),'en');
  location.pathname='/ko/';
  assert.equal(initialLanguage(),'ko');
  location.pathname='/';
  values.delete('mongmongi.language');
  navigator.language='de-DE';
  assert.equal(initialLanguage(),'en');
  assert.equal(values.get('mongmongi.lottery'),'powerball');
});
