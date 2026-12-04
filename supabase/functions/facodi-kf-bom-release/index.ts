Deno.serve(() => new Response(
  JSON.stringify({ ok: false, success: false, code: 'integration_suspended', message: 'Odoo/KF integration suspended' }),
  { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
));
