export function onRequest() {
  return Response.json({error:'disabled'},{status:410,headers:{'Cache-Control':'no-store'}});
}
