const fs = require("fs");
const path = require("path");

const OWNERS = ["628971441361@s.whatsapp.net"];

module.exports = {
  name: "status",
  execute: async ({ sender, m, sock, from }) => {
    const dbPath = path.join(__dirname, "..", "db.json");
    let db = {};
    try { db = JSON.parse(fs.readFileSync(dbPath, "utf-8")); } catch { db = {}; }
    if (!db.users) db.users = {};

    const id = sender || m.key?.participant || m.key?.remoteJid || from;
    if (!db.users[id]) db.users[id] = { coin: 0, diamond: 0, hit: 0, xp: 0, level: 1 };
    let u = db.users[id];
    if (u.diamond === undefined) u.diamond = 0;
    if (u.xp === undefined) u.xp = 0;
    if (u.level === undefined) u.level = 1;
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

    const level = u.level, xp = u.xp, need = 100 * level;
    const name = (m.pushName || "USER").toUpperCase();

    const senderNumber = String(id).split("@")[0].replace(/[^0-9]/g, "");
    const isOwner = OWNERS.some(n => {
      const ownerNum = n.replace(/[^0-9]/g, "");
      return String(id) === n || senderNumber === ownerNum || senderNumber.endsWith(ownerNum.slice(-9)) || ownerNum.endsWith(senderNumber.slice(-9));
    }) || name.includes("ERIK_STYN") || name.includes("ERIK SR");
    const title = (u.title && u.title !== "FREE USER" ? u.title : (isOwner ? "OWNER" : "FREE USER")).toUpperCase();

    const text =
      "*# PROFILE STATUS*\n\n" +
      "*•Name:* " + name + "\n" +
      "*•Level:* " + level + " (" + xp + " / " + need + " EXP)\n" +
      "*•Coin:* " + u.coin + "\n" +
      "*•Diamond:* " + u.diamond + "\n" +
      "*•Title:* " + title + "\n" +
      "*•Chat:* " + u.hit + "\n" +
      "_Powered By Erik Styn_";

    await sock.sendMessage(from, { text }, { quoted: m });
  }
};
