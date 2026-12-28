// Jarvis Finance · conversa com a IA (Claude, da Anthropic).
// A chave da API fica só aqui, no segredo ANTHROPIC_API_KEY. Esta função não lê os lançamentos: o app executa as ferramentas e devolve cada resultado.
//
// Segredos (Supabase > Edge Functions > Secrets):
//   ANTHROPIC_API_KEY  obrigatório
//   IA_EMAILS          obrigatório: e-mails ou ids liberados, separados por vírgula. Crie a conta no app ANTES de liberar o e-mail.
//   IA_MODELO          opcional, padrão claude-opus-5-6
//   IA_LIMITE_DIA      opcional, padrão 60 perguntas por dia e por pessoa
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { FERRAMENTAS, SISTEMA } from "./ferramentas.ts";

const CHAVE = Deno.env.get("ANTHROPIC_API_KEY") || "";
const MODELO = Deno.env.get("IA_MODELO") || "claude-opus-5-6";
const LIMITE = Math.max(1, parseInt(Deno.env.get("IA_LIMITE_DIA") || "60", 10) || 60);
const LIBERADOS = (Deno.env.get("IA_EMAILS") || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
const MAX_BYTES = 400_000;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" } });

type Bloco = Record<string, unknown> & { type: string };
type Mensagem = { role: "user" | "assistant"; content: string | Bloco[] };
// imagens e arquivos ficam de fora: o app só manda texto e resultado de ferramenta
const PODE = { user: ["text", "tool_result"], assistant: ["text", "thinking", "redacted_thinking", "tool_use", "fallback"] };

function validas(x: unknown): x is Mensagem[] {
  return Array.isArray(x) && x.length > 0 && x.length <= 90 && x[0]?.role === "user" && x[x.length - 1]?.role === "user" &&
    x.every((m) => m && (m.role === "user" || m.role === "assistant") && (
      (typeof m.content === "string" && m.content.length > 0 && m.content.length <= 8000) ||
      (Array.isArray(m.content) && m.content.length > 0 && m.content.length <= 60 && m.content.every((b: Bloco) => b && PODE[m.role as "user" | "assistant"].includes(b.type) && (b.type !== "tool_result" || typeof b.content === "string")))));
}

// Se o modelo reserva assumiu no meio, o raciocínio e as ferramentas do primeiro modelo não voltam na conversa
function limpar(content: Bloco[]): Bloco[] {
  let ultimo = -1;
  content.forEach((b, i) => { if (b.type === "fallback") ultimo = i; });
  return ultimo < 0 ? content : content.filter((b, i) => i >= ultimo || b.type === "text" || b.type === "fallback");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES) return json({ erro: "grande", mensagem: "Conversa longa demais. Comece uma nova." }, 413);

  const { data: u } = await sb.auth.getUser((req.headers.get("authorization") || "").replace(/^Bearer /i, ""));
  if (!u?.user) return json({ erro: "login" }, 401);
  const id = u.user.id, email = (u.user.email || "").toLowerCase();
  // fechado por padrão: sem lista, ninguém usa (cada pergunta tem custo)
  if (!CHAVE || !LIBERADOS.length) return json({ ok: false, motivo: "sem-servidor", erro: "sem-servidor" });
  if (!LIBERADOS.includes(id) && !(email && LIBERADOS.includes(email))) return json({ erro: "nao-autorizada" }, 403);

  let corpo: { acao?: string; mensagens?: unknown };
  try {
    const texto = await req.text();
    if (texto.length > MAX_BYTES) return json({ erro: "grande", mensagem: "Conversa longa demais. Comece uma nova." }, 413);
    corpo = JSON.parse(texto);
  } catch { return json({ erro: "corpo" }, 400); }

  if (corpo.acao === "status") {
    const { data, error } = await sb.rpc("ia_consumir", { p_user: id, p_limite: LIMITE, p_tipo: "ver" });
    if (error) { console.error("ia_consumir", error.message); return json({ ok: false, motivo: "sem-servidor" }); }
    return json({ ok: true, motivo: "", modelo: MODELO, restante: data });
  }

  if (!validas(corpo.mensagens)) return json({ erro: "formato", mensagem: "Não entendi o pedido." }, 400);
  const mensagens = corpo.mensagens, fim = mensagens[mensagens.length - 1];
  // pergunta nova desconta do limite; continuação (resultado de ferramenta) tem limite próprio, 10 vezes maior
  const nova = typeof fim.content === "string" || !fim.content.some((b) => b.type === "tool_result");
  const { data: resta, error } = await sb.rpc("ia_consumir", { p_user: id, p_limite: LIMITE, p_tipo: nova ? "pergunta" : "passo" });
  if (error) { console.error("ia_consumir", error.message); return json({ erro: "sem-servidor" }); }
  if (resta < 0) return json({ erro: "limite" });

  try {
    const cliente = new Anthropic({ apiKey: CHAVE, timeout: 120_000, maxRetries: 1 });
    // deno-lint-ignore no-explicit-any
    const r: any = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      system: SISTEMA,
      tools: FERRAMENTAS,
      messages: mensagens,
      // deno-lint-ignore no-explicit-any
    } as any);
    if (r.stop_reason === "schema_enforcement_failed") return json({ erro: "ia", mensagem: "A IA respondeu fora do formato. Tente de novo." });
    return json({ content: limpar(r.content), stop_reason: r.stop_reason, restante: resta });
  } catch (e) {
    // o registro leva só o tipo do erro, nunca a conversa
    if (e instanceof Anthropic.APIError) console.error("anthropic", e.status, e.name, e.requestID ?? "");
    else console.error("ia", (e as Error).name);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) return json({ erro: "sem-servidor" });
    if (e instanceof Anthropic.RateLimitError) return json({ erro: "ia", mensagem: "A IA está ocupada agora. Tente em um minuto." });
    if (e instanceof Anthropic.BadRequestError) return json({ erro: "ia", mensagem: "Não consegui continuar esta conversa. Comece uma nova." });
    return json({ erro: "ia", mensagem: "A IA não respondeu. Tente de novo." });
  }
});
