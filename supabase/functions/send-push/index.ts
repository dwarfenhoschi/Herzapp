// Sends a Web Push notification for a kiss, hug or lick to the partner's phone.
// verify_jwt = true: the gateway has already checked the caller's token.
import postgres from 'npm:postgres@3.4.5'
import webpush from 'npm:web-push@3.6.7'

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const MESSAGES: Record<string, (name: string) => string> = {
  kiss: (n) => `💋 ${n} schickt dir einen Kuss!`,
  hug: (n) => `🤗 ${n} umarmt dich ganz fest!`,
  lick: (n) => `👅 ${n} schleckt dich ab!`,
}

function callerId(req: Request): string | null {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  try {
    const payload = JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

let vapidReady = false
async function setupVapid() {
  if (vapidReady) return
  const rows = await sql`select name, value from private.app_secrets where name in ('vapid_public_key', 'vapid_private_key')`
  const keys = Object.fromEntries(rows.map((r) => [r.name, r.value]))
  webpush.setVapidDetails('https://dwarfenhoschi.github.io/Herzapp/', keys.vapid_public_key, keys.vapid_private_key)
  vapidReady = true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const uid = callerId(req)
  if (!uid) return json({ error: 'unauthorized' }, 401)

  let eventId: string
  try {
    eventId = String((await req.json()).event_id)
  } catch {
    return json({ error: 'bad request' }, 400)
  }

  const [ev] = await sql`
    select e.type, e.to_user, s.display_name as from_name, r.push_subscription
    from public.connection_events e
    join public.profiles s on s.id = e.from_user
    join public.profiles r on r.id = e.to_user
    where e.id = ${eventId} and e.from_user = ${uid}`
  if (!ev) return json({ error: 'not found' }, 404)
  if (!ev.push_subscription) return json({ sent: false, reason: 'no_subscription' })

  await setupVapid()
  const payload = JSON.stringify({ title: 'Mäuschen & Herz', body: MESSAGES[ev.type](ev.from_name), tag: `connection-${eventId}`, url: './#/' })
  try {
    await webpush.sendNotification(ev.push_subscription, payload, { TTL: 60 * 60 * 24, urgency: 'high' })
    return json({ sent: true })
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) {
      await sql`update public.profiles set push_subscription = null where id = ${ev.to_user}`
      return json({ sent: false, reason: 'subscription_expired' })
    }
    return json({ sent: false, reason: 'push_failed', status }, 502)
  }
})
