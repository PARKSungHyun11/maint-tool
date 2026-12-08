const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export async function handleDeleteAccount(request, admin) {
  const reply = (body, status) => Response.json(body, { status, headers: cors });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get('Authorization') || '');
  if (!match) return reply({ error: 'Unauthorized' }, 401);
  let body;
  try { body = await request.json(); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (body?.confirm !== true) return reply({ error: 'Confirmation required' }, 400);
  try {
    const { data, error } = await admin.auth.getUser(match[1]);
    if (error || !data?.user) return reply({ error: 'Unauthorized' }, 401);
    // Never accept a user ID from the client; delete only the verified token owner.
    const result = await admin.auth.admin.deleteUser(data.user.id);
    if (result.error) return reply({ error: 'Account deletion failed' }, 500);
    return reply({ deleted: true }, 200);
  } catch { return reply({ error: 'Account deletion unavailable' }, 503); }
}
