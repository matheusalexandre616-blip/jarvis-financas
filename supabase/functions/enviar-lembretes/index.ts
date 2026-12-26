// Jarvis Finanças · envia por Web Push os lembretes que chegaram na hora marcada.
// Chamado a cada 10 minutos pelo pg_cron. Os lembretes são calculados pelo app a partir dos lançamentos.
// Com { "teste": true } e o token de um usuário logado, manda uma notificação de teste para os aparelhos dele.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
import { VAPID_PRIVADA } from "./segredo.ts"; // não vai para o repositório

const VAPID_PUBLICA = "BHLbG1KP5Hm7PS6W2tjJ1cMcnnsUz9ThsCYJbF7F12-MAsAv4b4lCCi41pXILoJeg5JhVtn4VShZUhsQ-TPdDRE";
webpush.setVapidDetails("https://jarvis-financas-xp13.onrender.com", VAPID_PUBLICA, VAPID_PRIVADA);

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type" } });

type Inscricao = { id: number; user_id: string; endpoint: string; p256dh: string; auth: string };

async function enviar(sub: Inscricao, carga: Record<string, string>): Promise<boolean> {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(carga), { TTL: 6 * 3600, urgency: "high", topic: carga.tag ? carga.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) : undefined });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await sb.from("push_inscricoes").delete().eq("id", sub.id); // aparelho saiu
    console.error("push falhou", code, (e as Error).message);
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  let corpo: Record<string, unknown> = {};
  try { corpo = await req.json(); } catch { /* sem corpo */ }

  if (corpo.teste) {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    const { data: u } = await sb.auth.getUser(token);
    if (!u?.user) return json({ erro: "login necessário" }, 401);
    const { data: subs } = await sb.from("push_inscricoes").select("*").eq("user_id", u.user.id);
    let ok = 0;
    for (const s of subs || []) if (await enviar(s, { titulo: "Jarvis", corpo: "Notificações pelo servidor funcionando. Vou avisar às 10h dos vencimentos, mesmo com o app fechado.", tag: "teste-servidor", ir: "config" })) ok++;
    return json({ aparelhos: (subs || []).length, enviados: ok });
  }

  const agora = new Date();
  // lembrete que passou da hora há mais de 6 horas não sai mais (evita aviso fora de hora)
  await sb.from("lembretes").update({ enviado_em: agora.toISOString(), resultado: "expirado" }).is("enviado_em", null).lt("enviar_em", new Date(agora.getTime() - 6 * 3600e3).toISOString());
  const { data: devidos, error } = await sb.from("lembretes").select("*").is("enviado_em", null).lte("enviar_em", agora.toISOString()).order("enviar_em").limit(300);
  if (error) return json({ erro: error.message }, 500);
  if (!devidos?.length) return json({ enviados: 0 });

  const usuarios = [...new Set(devidos.map((l) => l.user_id))];
  const { data: subs } = await sb.from("push_inscricoes").select("*").in("user_id", usuarios);
  let total = 0;
  for (const l of devidos) {
    const meus = (subs || []).filter((s) => s.user_id === l.user_id);
    let ok = 0;
    for (const s of meus) if (await enviar(s, { titulo: l.titulo, corpo: l.corpo, tag: l.tag, ir: l.ir })) ok++;
    total += ok;
    await sb.from("lembretes").update({ enviado_em: new Date().toISOString(), resultado: meus.length ? `${ok}/${meus.length}` : "sem aparelho" }).eq("id", l.id);
  }
  return json({ lembretes: devidos.length, enviados: total });
});
