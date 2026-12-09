/**
 * Configuração do Supabase (veja o README, passo 3).
 * A chave "anon/publishable" é pública por design: quem protege os dados são as regras (RLS) do banco.
 * NUNCA coloque aqui a chave "service_role".
 */

const SUPABASE_URL = "https://zwnauuiwqdsjlurwptvd.supabase.co"
const SUPABASE_ANON_KEY = "sb_publishable_BDuyMF6se8kd1Xf_ykQtpQ_pLF6Zxcr"

/**
 * Verificação contra robôs na janela de login (Cloudflare Turnstile): a "chave do site" do widget criado na Cloudflare.
 * É pública, como a chave acima. Vazia: o site não mostra a verificação (e ela precisa estar desligada no Supabase).
 * A chave SECRETA do Turnstile nunca entra aqui: vai só no painel do Supabase (Authentication > Bot and Abuse Protection).
 */
const TURNSTILE_SITEKEY = "0x4AAAAAAGnj5OioxjWLEtSz"
