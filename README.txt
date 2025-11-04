synex-ai-complete
=================
Contents:
- bot/        -> Telegram bot (Node.js). Deploy to Render.
- token-web/  -> static token generator (deploy to Vercel or static host)
- dashboard/  -> static dashboard (deploy to Vercel or static host)

Deployment:
1. Deploy bot/ to Render. Fill bot/.env with BOT_TOKEN, GROQ_API_KEY, TOKEN_PASSWORD, optional EMAIL_USER/EMAIL_PASS.
2. Deploy token-web/ to Vercel (or any static host). Enter Bot API base in UI.
3. Deploy dashboard/ to Vercel. Enter Bot API base and use it to view logs or clear logs via token.

Notes:
- Tokens are stored in bot/data/tokens.json; one-time use, 10-minute expiry.
- Replace bot/favicon.ico with your real icon if desired.
