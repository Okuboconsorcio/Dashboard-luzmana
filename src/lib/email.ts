import "server-only";
import nodemailer from "nodemailer";

/**
 * Aviso por e-mail dos chamados (SMTP do Google, a mesma conta que já envia
 * os avisos da empresa), com o visual da Luzmana.
 *
 * Nenhum aviso por e-mail derruba o que a pessoa estava fazendo: se o envio
 * falhar, o chamado é aberto/respondido do mesmo jeito e a tela avisa.
 *
 * Variáveis (no .env.local e na Vercel):
 *   EMAIL_SMTP_USUARIO  conta que envia
 *   EMAIL_SMTP_SENHA    "senha de app" do Google (myaccount.google.com/apppasswords)
 *   EMAIL_REMETENTE     opcional; padrão "Painel Luzmana <EMAIL_SMTP_USUARIO>"
 *   PAINEL_URL          opcional; padrão https://painel.luzmana.com.br
 */

export type ResultadoEmail = { enviado: boolean; motivo?: string };

export function urlDoPainel(): string {
  return (process.env.PAINEL_URL || "https://painel.luzmana.com.br").replace(/\/$/, "");
}

export async function enviarEmail(dados: {
  para: string;
  assunto: string;
  titulo: string;
  linhas: { rotulo: string; valor: string }[];
  mensagem?: string;
  botao?: { texto: string; url: string };
}): Promise<ResultadoEmail> {
  // Tira aspas e espaços que às vezes vêm junto quando o valor é colado na Vercel.
  const limpo = (v?: string) => v?.trim().replace(/^["']|["']$/g, "");
  const usuario = limpo(process.env.EMAIL_SMTP_USUARIO);
  const senha = limpo(process.env.EMAIL_SMTP_SENHA);
  if (!usuario || !senha) return { enviado: false, motivo: "e-mail ainda não configurado no servidor" };
  if (!dados.para?.includes("@")) return { enviado: false, motivo: "destinatário sem e-mail" };

  try {
    const transporte = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: { user: usuario, pass: senha.replace(/\s+/g, "") },
    });
    await transporte.sendMail({
      from: process.env.EMAIL_REMETENTE || `Painel Luzmana <${usuario}>`,
      to: dados.para,
      subject: dados.assunto,
      text: [
        dados.titulo,
        "",
        ...dados.linhas.map((l) => `${l.rotulo}: ${l.valor}`),
        "",
        dados.mensagem ?? "",
        "",
        dados.botao?.url ?? "",
      ]
        .join("\n")
        .trim(),
      html: montarHtml(dados),
    });
    return { enviado: true };
  } catch (erro) {
    return { enviado: false, motivo: erro instanceof Error ? erro.message : String(erro) };
  }
}

function esc(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** HTML simples, com tabelas e estilo em linha (é o que os leitores de e-mail aceitam). */
function montarHtml(d: Parameters<typeof enviarEmail>[0]): string {
  const linhas = d.linhas
    .map(
      (l) => `<tr>
        <td style="padding:6px 0;color:#5c5c58;font-size:13px;width:140px;vertical-align:top">${esc(l.rotulo)}</td>
        <td style="padding:6px 0;color:#0b0b0b;font-size:14px;font-weight:600">${esc(l.valor)}</td>
      </tr>`
    )
    .join("");

  const mensagem = d.mensagem
    ? `<div style="margin-top:18px;padding:14px 16px;background:#f6f6f4;border-left:3px solid #1f4fe0;border-radius:6px;color:#1a1a1a;font-size:14px;line-height:1.55;white-space:pre-line">${esc(d.mensagem)}</div>`
    : "";

  const botao = d.botao
    ? `<a href="${esc(d.botao.url)}" style="display:inline-block;margin-top:24px;background:#1f4fe0;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px">${esc(d.botao.texto)}</a>`
    : "";

  return `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:0;background:#f6f6f4;font-family:Outfit,Segoe UI,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f4;padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e2de;border-radius:14px;overflow:hidden">
        <tr><td style="background:#0b0b0b;padding:18px 24px">
          <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:-0.2px">Luzmana</span>
          <span style="color:#8fa8ff;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;margin-left:8px">Painel interno</span>
        </td></tr>
        <tr><td style="padding:26px 24px 28px">
          <p style="margin:0;color:#1f4fe0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase">Chamados</p>
          <h1 style="margin:6px 0 18px;color:#0b0b0b;font-size:20px;line-height:1.3">${esc(d.titulo)}</h1>
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">${linhas}</table>
          ${mensagem}
          ${botao}
        </td></tr>
        <tr><td style="padding:14px 24px;border-top:1px solid #e2e2de;color:#898781;font-size:11px">
          Aviso automático do Painel Luzmana. Responda pelo painel, não por este e-mail.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}
