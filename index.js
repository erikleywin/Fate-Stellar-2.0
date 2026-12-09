const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const fs = require("fs");
const path = require("path");
const pino = require("pino");

// ISI NOMOR WA BOT KAMU DI SINI, TANPA + , TANPA SPASI
const PAIRING_NUMBER = "628971441361";

const commands = {};
const commandsPath = path.join(__dirname, "plugins");
if (!fs.existsSync(commandsPath)) fs.mkdirSync(commandsPath);
fs.readdirSync(commandsPath).forEach(file => {
  if (file.endsWith(".js")) {
    try {
      const cmd = require(path.join(commandsPath, file));
      if (cmd.name && typeof cmd.execute === "function") {
        commands[cmd.name] = cmd;
        console.log(`Loaded: ${cmd.name}`);
      }
    } catch (e) { console.log(`Gagal load ${file}:`, e.message); }
  }
});

const dbPath = path.join(__dirname, "db.json");
if (!fs.existsSync(dbPath)) fs.writeFileSync(dbPath, JSON.stringify({ users: {}, stats: {} }, null, 2));
function loadDb() {
  try { return JSON.parse(fs.readFileSync(dbPath, "utf-8")); }
  catch { return { users: {}, stats: {} }; }
}
function saveDb(db) { fs.writeFileSync(dbPath, JSON.stringify(db, null, 2)); }

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("session");
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    auth: state,
    browser: ["Fate Stellar 2.0", "Chrome", "2.0.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  // ===== PAIRING CODE =====
  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(PAIRING_NUMBER);
        console.log("=================================");
        console.log("PAIRING CODE KAMU: " + code);
        console.log("=================================");
      } catch (e) {
        console.log("Gagal minta pairing code:", e.message);
      }
    }, 3000);
  }

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "close") {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) startBot();
    } else if (connection === "open") {
      console.log("Fate Stellar 2.0 Connected!");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;

    const from = m.key.remoteJid;
    const sender = m.key.participant || m.key.remoteJid;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || "";

    try {
      let db = loadDb();
      if (!db.users) db.users = {};
      if (!db.users[sender]) db.users[sender] = { coin: 0, diamond: 0, hit: 0, xp: 0, level: 1 };
      let u = db.users[sender];
      if (u.hit === undefined) u.hit = 0;
      if (u.xp === undefined) u.xp = 0;
      if (u.level === undefined) u.level = 1;
      if (u.coin === undefined) u.coin = 0;
      if (u.diamond === undefined) u.diamond = 0;
      if (m.pushName) u.name = m.pushName;
      u.hit += 1;

      let dapatExp = (8 + Math.floor(Math.random() * 8)) + Math.min(10, Math.floor(text.length / 20));
      u.xp += dapatExp;
      let need = 100 * u.level;
      while (u.xp >= need) {
        u.xp -= need;
        u.level += 1;
        need = 100 * u.level;
        await sock.sendMessage(from, {
          text: "*LEVEL UP!*\n\n• *Nama:* @" + sender.split("@")[0] + " naik ke *Level " + u.level + "*\n• *EXP sekarang:* *" + u.xp + "/" + need + " EXP*",
          mentions: [sender]
        });
      }
      if (!db.stats) db.stats = {};
      db.stats.totalPesan = (db.stats.totalPesan || 0) + 1;
      saveDb(db);
    } catch {}

    if (!text.startsWith(".")) return;
    const args = text.slice(1).trim().split(/\s+/);
    const cmdName = args.shift().toLowerCase();
    const command = commands[cmdName];
    if (!command) return;

    try {
      await command.execute({ m, sock, from, sender, args, text: args.join(" ") });
    } catch (e) {
      console.log("Error command:", e);
      await sock.sendMessage(from, { text: `Error: ${e.message}` }, { quoted: m });
    }
  });
}

startBot();
