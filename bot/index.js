require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const GROQ_KEY = process.env.GROQ_API_KEY;
const TOKEN_PASSWORD = process.env.TOKEN_PASSWORD || '';
const EMAIL_USER = process.env.EMAIL_USER || '';
const EMAIL_PASS = process.env.EMAIL_PASS || '';

if (!BOT_TOKEN || !GROQ_KEY) {
  console.error('Missing required .env variables BOT_TOKEN or GROQ_API_KEY');
  process.exit(1);
}

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const USERS_DIR = path.join(DATA_DIR, 'users');
const LOG_FILE = path.join(DATA_DIR, 'logs.json');
const TOKENS_FILE = path.join(DATA_DIR, 'tokens.json');
const FAV_ICON = path.join(ROOT, 'favicon.ico');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(USERS_DIR)) fs.mkdirSync(USERS_DIR);
if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, JSON.stringify([]));
if (!fs.existsSync(TOKENS_FILE)) fs.writeFileSync(TOKENS_FILE, JSON.stringify([]));

const userFile = (id) => path.join(USERS_DIR, `${id}.json`);
const loadUserMemory = (id) => fs.existsSync(userFile(id)) ? JSON.parse(fs.readFileSync(userFile(id))) : [];
const saveUserMemory = (id, mem) => fs.writeFileSync(userFile(id), JSON.stringify(mem.slice(-50), null, 2));
const appendLog = (entry) => {
  const logs = JSON.parse(fs.readFileSync(LOG_FILE));
  logs.push(entry);
  fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2));
};
const readTokens = () => JSON.parse(fs.readFileSync(TOKENS_FILE));
const writeTokens = (arr) => fs.writeFileSync(TOKENS_FILE, JSON.stringify(arr, null, 2));

let mailer = null;
if (EMAIL_USER && EMAIL_PASS) {
  mailer = nodemailer.createTransport({ service: 'gmail', auth: { user: EMAIL_USER, pass: EMAIL_PASS } });
}

function genToken(len = 12) { return crypto.randomBytes(len).toString('hex').toUpperCase(); }
function createTokenRecord() {
  const token = genToken(6);
  const expires = Date.now() + 10 * 60 * 1000;
  const all = readTokens();
  all.push({ token, expires });
  writeTokens(all);
  return { token, expires };
}
function consumeToken(token) {
  const all = readTokens();
  const idx = all.findIndex(t => t.token === token);
  if (idx === -1) return false;
  const rec = all[idx];
  if (Date.now() > rec.expires) { all.splice(idx,1); writeTokens(all); return false; }
  all.splice(idx,1); writeTokens(all); return true;
}

setInterval(() => {
  try { fs.writeFileSync(LOG_FILE, JSON.stringify([])); console.log('[Auto] Logs cleared'); }
  catch(e){ console.error(e); }
}, 10 * 60 * 1000);

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

bot.onText(/^\/help$/i, (msg) => {
  bot.sendMessage(msg.chat.id, 'Commands: /help, /ping, /officialwebsite, /setlanguage <lang>, /clearlogs, /verifytoken <token>');
});
bot.onText(/^\/ping$/i, (msg) => bot.sendMessage(msg.chat.id, '🏓 Pong!'));
bot.onText(/^\/officialwebsite$/i, (msg) => bot.sendMessage(msg.chat.id, '🌐 https://synex-ai-telegram.vercel.app/'));
bot.onText(/^\/setlanguage(?:\s+(.+))?$/i, (msg, match) => {
  const lang = match && match[1] ? match[1].trim() : null;
  if (!lang) return bot.sendMessage(msg.chat.id, 'Usage: /setlanguage <language>');
  const uid = String(msg.from.id);
  const uf = userFile(uid);
  let data = {};
  if (fs.existsSync(uf)) data = JSON.parse(fs.readFileSync(uf));
  data.lang = lang;
  fs.writeFileSync(uf, JSON.stringify(data, null, 2));
  bot.sendMessage(msg.chat.id, `✅ Language set to ${lang}`);
});

bot.onText(/^\/clearlogs$/i, (msg) => {
  bot.sendMessage(msg.chat.id, 'To clear logs: open your token web page and generate a one-time token, then run /verifytoken <TOKEN>.');
});

bot.onText(/^\/verifytoken\s+(\S+)$/i, (msg, match) => {
  const chatId = msg.chat.id;
  const token = match[1].trim();
  if (!token) return bot.sendMessage(chatId, 'Provide a token: /verifytoken <token>');
  const ok = consumeToken(token);
  if (!ok) return bot.sendMessage(chatId, '❌ Invalid or expired token.');
  try { fs.writeFileSync(LOG_FILE, JSON.stringify([])); } catch(e){ console.error(e); }
  bot.sendMessage(chatId, '✅ Logs cleared.');
  if (mailer) {
    mailer.sendMail({ from: EMAIL_USER, to: [EMAIL_USER], subject: 'SynexAI Logs Cleared', text: `Logs cleared by ${msg.from.username || msg.from.id}` }, (err)=>{ if(err) console.error(err); });
  }
});

bot.on('message', async (msg) => {
  const text = (msg.text || '').trim();
  if (!text) return;
  if (text.startsWith('/')) return;
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  appendLog({ ts: new Date().toISOString(), user: msg.from.username || userId, text });
  const memory = loadUserMemory(userId);
  memory.push({ role: 'user', content: text });
  const recent = memory.slice(-10);
  try {
    const payload = { model: 'llama-3.1-8b-instant', messages: [ { role: 'system', content: 'You are SynexAI, created by prmgvyt. Reply concisely.' }, ...recent, { role: 'user', content: text } ], max_tokens:400, temperature:0.7 };
    const resp = await axios.post('https://api.groq.com/openai/v1/chat/completions', payload, { headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type':'application/json' } });
    const aiReply = resp.data?.choices?.[0]?.message?.content || resp.data?.output || '⚠️ No response.';
    await bot.sendMessage(chatId, aiReply);
    recent.push({ role: 'assistant', content: aiReply });
    saveUserMemory(userId, recent);
    appendLog({ ts: new Date().toISOString(), user: 'SynexAI', text: aiReply });
  } catch (err) {
    console.error('Groq API error:', err?.response?.data || err?.message || err);
    try { await bot.sendMessage(chatId, '🚫 Error connecting to Groq API.'); } catch(e){}
  }
});

const app = express();
app.use(cors());
app.use(express.json());

app.get('/favicon.ico', (req, res) => {
  const icon = FAV_ICON;
  if (fs.existsSync(icon)) return res.sendFile(icon);
  res.status(404).end();
});

app.post('/api/gentoken', (req, res) => {
  const pwd = req.body?.password;
  if (!TOKEN_PASSWORD) return res.status(403).json({ error: 'Token generation disabled' });
  if (!pwd || pwd !== TOKEN_PASSWORD) return res.status(403).json({ error: 'Invalid password' });
  const rec = createTokenRecord();
  if (mailer && EMAIL_USER) {
    mailer.sendMail({ from: EMAIL_USER, to: [EMAIL_USER], subject: 'SynexAI Token Generated', text: `Token: ${rec.token}\nExpires: ${new Date(rec.expires).toISOString()}` }, (err)=>{ if(err) console.error(err); });
  }
  res.json({ token: rec.token, expiresIn: 600 });
});

app.post('/api/clearlogs', (req, res) => {
  const token = req.body?.token;
  if (!token) return res.status(400).json({ error: 'token required' });
  const ok = consumeToken(token);
  if (!ok) return res.status(403).json({ error: 'invalid_or_expired_token' });
  try { fs.writeFileSync(LOG_FILE, JSON.stringify([])); } catch(e){ console.error(e); }
  return res.json({ ok: true });
});

app.get('/api/logs', (req, res) => {
  const logs = JSON.parse(fs.readFileSync(LOG_FILE));
  res.json(logs);
});
app.get('/api/users', (req, res) => {
  const users = fs.readdirSync(USERS_DIR).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json',''));
  res.json(users);
});
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => console.log(`Bot API listening on ${PORT}`));
