import test from 'node:test';
import assert from 'node:assert/strict';
import {handleCollaboration} from '../cloudflare/collaboration-worker.js';

test('convite preserva o link quando o serviço de e-mail não responde',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('timeout');});
  const request=new Request('https://example.org/collaboration/invite',{method:'POST',body:JSON.stringify({
    documentId:'12345678-1234-1234-1234-123456789abc',email:'teste@example.org',role:'viewer'
  })});
  const response=await handleCollaboration(request,{RESEND_API_KEY:'test',INVITE_FROM:'test@example.org',SITE_URL:'https://example.org/'},{},{},
    async()=>({token:'abc',title:'Teste',email:'teste@example.org'}));
  assert.deepEqual(await response.json(),{sent:false,link:'https://example.org/?invite=abc',reason:'email_delivery_unconfirmed'});
});
