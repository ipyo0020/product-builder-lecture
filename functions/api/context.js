export function onRequestGet({request, env}) {
  const country = request.cf?.country;
  return Response.json({country:/^[A-Z]{2}$/.test(country ?? '') ? country : null,
    liveLottery:env.LOTTERY_LIVE === 'true'}, {headers:{'Cache-Control':'no-store'}});
}
