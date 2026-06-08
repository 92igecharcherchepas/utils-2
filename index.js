const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require('discord.js');

const fs = require('fs');
require('dotenv').config();

// ─── FICHIERS JSON ────────────────────────────────────────────────────────────

const FILES = {
  core:    './data.json',
  bl:      './data_bl.json',
  nobl:    './data_nobl.json',
  wet:     './data_wet.json',
  wl:      './data_wl.json',
  config:  './data_config.json',
  badword: './data_badword.json',
  invites: './data_invites.json',
};

function readJSON(path, defaults) {
  if (!fs.existsSync(path)) return { ...defaults };
  try {
    const d = JSON.parse(fs.readFileSync(path, 'utf8'));
    return { ...defaults, ...d };
  } catch { return { ...defaults }; }
}

function writeJSON(path, data) {
  fs.writeFileSync(path, JSON.stringify(data, null, 2));
}

// ─── CORE DATA ────────────────────────────────────────────────────────────────

const CORE_DEFAULTS = {
  sysPlusUsers: [], sysUsers: [], ownerUsers: [],
  logs: { owner: null, sys: null, clear: null, renew: null, mod: null, suggest: null },
  warns: {}, roleLimits: {},
  antiEveryChannels: [], antiChannelChannels: [], antiLinkChannels: [],
  antiRoleChannels: [], antiRankChannels: [], blackRankChannels: [],
  antiEveryEnforced: true, antibotEnabled: true, nodeRankRoles: []
};

let coreData = readJSON(FILES.core, CORE_DEFAULTS);
if (!coreData.warns) coreData.warns = {};
if (!coreData.roleLimits) coreData.roleLimits = {};
if (!coreData.sysPlusUsers) coreData.sysPlusUsers = [];
if (!coreData.logs.suggest) coreData.logs.suggest = null;
['antiEveryChannels','antiChannelChannels','antiLinkChannels','antiRoleChannels','antiRankChannels','blackRankChannels','nodeRankRoles'].forEach(k => { if (!coreData[k]) coreData[k] = []; });
if (typeof coreData.antiEveryEnforced !== 'boolean') coreData.antiEveryEnforced = true;
if (typeof coreData.antibotEnabled !== 'boolean') coreData.antibotEnabled = true;

const sysPlusUsers       = new Set(coreData.sysPlusUsers);
const sysUsers           = new Set(coreData.sysUsers);
const ownerUsers         = new Set(coreData.ownerUsers);
const logs               = coreData.logs;
const warns              = coreData.warns;
const roleLimits         = coreData.roleLimits;
const antiEveryChannels  = new Set(coreData.antiEveryChannels);
const antiChannelChannels= new Set(coreData.antiChannelChannels);
const antiLinkChannels   = new Set(coreData.antiLinkChannels);
const antiRoleChannels   = new Set(coreData.antiRoleChannels);
const antiRankChannels   = new Set(coreData.antiRankChannels);
const blackRankChannels  = new Set(coreData.blackRankChannels);
const nodeRankRoles      = new Set(coreData.nodeRankRoles);
let antiEveryEnforced    = coreData.antiEveryEnforced;
let antibotEnabled       = coreData.antibotEnabled;

function saveCore() {
  writeJSON(FILES.core, {
    sysPlusUsers: [...sysPlusUsers], sysUsers: [...sysUsers], ownerUsers: [...ownerUsers],
    logs, warns, roleLimits,
    antiEveryChannels: [...antiEveryChannels], antiChannelChannels: [...antiChannelChannels],
    antiLinkChannels: [...antiLinkChannels], antiRoleChannels: [...antiRoleChannels],
    antiRankChannels: [...antiRankChannels], blackRankChannels: [...blackRankChannels],
    antiEveryEnforced, antibotEnabled, nodeRankRoles: [...nodeRankRoles]
  });
}

// ─── BLACKLIST DATA ───────────────────────────────────────────────────────────
// Structure : { entries: { userId: { reason, by, date } }, logs: null }

let blData = readJSON(FILES.bl, { entries: {}, logs: null });
function saveBL() { writeJSON(FILES.bl, blData); }

// ─── NOBL DATA ────────────────────────────────────────────────────────────────
// Structure : { entries: { userId: { reason, by, date } }, logs: null }

let noblData = readJSON(FILES.nobl, { entries: {}, logs: null });
function saveNOBL() { writeJSON(FILES.nobl, noblData); }

// ─── WET DATA ─────────────────────────────────────────────────────────────────
// Structure : { entries: { userId: { reason, by, date } }, logs: null }

let wetData = readJSON(FILES.wet, { entries: {}, logs: null });
function saveWET() { writeJSON(FILES.wet, wetData); }

// ─── WHITELIST DATA ───────────────────────────────────────────────────────────
// Structure : { entries: { userId: { reason, by, date } }, logs: null }

let wlData = readJSON(FILES.wl, { entries: {}, logs: null });
function saveWL() { writeJSON(FILES.wl, wlData); }

// ─── CONFIG DATA ──────────────────────────────────────────────────────────────
// Structure : { prefix: '-', greetChannel: null, greetMessage: null, leaveChannel: null, leaveMessage: null, welcomeChannel: null, welcomeMessage: null, soutienRole: null }

let configData = readJSON(FILES.config, {
  prefix: '-',
  greetChannel: null, greetMessage: null,
  leaveChannel: null, leaveMessage: null,
  welcomeChannel: null, welcomeMessage: null,
  soutienRole: null
});
function saveConfig() { writeJSON(FILES.config, configData); }

// ─── BADWORD DATA ─────────────────────────────────────────────────────────────
// Structure : { words: [], channels: [] }

let badwordData = readJSON(FILES.badword, { words: [], channels: [] });
function saveBadword() { writeJSON(FILES.badword, badwordData); }

// ─── PREFIX DYNAMIQUE ─────────────────────────────────────────────────────────

function getPrefix() { return configData.prefix || '-'; }

// ─── ANTI-SPAM COOLDOWN ───────────────────────────────────────────────────────

const cooldowns = new Map();
function isOnCooldown(userId) {
  const last = cooldowns.get(userId);
  if (!last) return false;
  return Date.now() - last < 1500;
}

// ─── CLIENT ───────────────────────────────────────────────────────────────────

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildInvites
  ]
});

// ─── CONFIG SUGGESTIONS ───────────────────────────────────────────────────────

const SUGGEST_PING_ROLES = ['1503799906140160001', '1503483277300727868'];
const SUGGEST_MIN_VOTES  = 5;

// ─── READY ────────────────────────────────────────────────────────────────────

client.once('clientReady', () => {
  console.log(`✅ ${client.user.tag} connecté`);
  if (process.env.OWNER_ID) {
    sysPlusUsers.add(process.env.OWNER_ID);
    sysUsers.add(process.env.OWNER_ID);
    ownerUsers.add(process.env.OWNER_ID);
    saveCore();
  }
});

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function sendLog(channelId, embed, guild) {
  if (!channelId || !guild) return;
  const ch = guild.channels.cache.get(channelId);
  if (ch) ch.send({ embeds: [embed] }).catch(() => {});
}

async function checkBotPermission(message, permission) {
  if (!message.guild.members.me.permissions.has(permission)) {
    await message.channel.send({
      embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('Je n\'ai pas la permission nécessaire.')]
    });
    return false;
  }
  return true;
}

function getRank(userId) {
  if (userId === process.env.OWNER_ID) return 3;
  if (sysPlusUsers.has(userId))        return 2;
  if (sysUsers.has(userId))            return 1;
  if (ownerUsers.has(userId))          return 0;
  return -1;
}

function getRankLabel(userId) {
  if (userId === process.env.OWNER_ID) return 'OWNER PRINCIPAL';
  if (sysPlusUsers.has(userId))        return 'SYS+';
  if (sysUsers.has(userId))            return 'SYS';
  if (ownerUsers.has(userId))          return 'OWNER';
  return 'Membre';
}

function logUnauth(message, command) {
  sendLog(logs.mod, new EmbedBuilder()
    .setColor('#ff6600')
    .setTitle('Tentative non autorisée')
    .addFields(
      { name: 'Utilisateur', value: `<@${message.author.id}> (${message.author.username})`, inline: true },
      { name: 'Commande',    value: `\`${getPrefix()}${command}\``,                          inline: true },
      { name: 'Salon',       value: `<#${message.channel.id}>`,                              inline: true }
    )
    .setTimestamp(), message.guild
  );
}

function embed(color, desc) {
  return new EmbedBuilder().setColor(color).setDescription(desc);
}

// ─── ANTIBOT ──────────────────────────────────────────────────────────────────

client.on('guildMemberAdd', async (member) => {
  if (!member.user.bot) return;
  if (!antibotEnabled) return;
  const fetchedLogs = await member.guild.fetchAuditLogs({ limit: 1, type: 28 }).catch(() => null);
  const entry = fetchedLogs?.entries.first();
  if (!entry) return;
  const executor = entry.executor;
  if (!sysUsers.has(executor.id) && !sysPlusUsers.has(executor.id)) {
    await member.kick('Antibot — ajout non autorisé').catch(() => {});
    sendLog(logs.mod, new EmbedBuilder()
      .setColor('#ff0000').setTitle('Antibot — Bot expulsé')
      .setDescription(`<@${executor.id}> a tenté d'ajouter le bot **${member.user.username}** sans être SYS.\nBot expulsé automatiquement.`)
      .setTimestamp(), member.guild
    );
  }

  // Greet (arrivée membre normal géré plus bas)
});

// ─── GREET / LEAVE (welcome/leave messages) ───────────────────────────────────

client.on('guildMemberAdd', async (member) => {
  if (member.user.bot) return;
  if (configData.greetChannel && configData.greetMessage) {
    const ch = member.guild.channels.cache.get(configData.greetChannel);
    if (ch) {
      const msg = configData.greetMessage
        .replace('{user}', `<@${member.id}>`)
        .replace('{username}', member.user.username)
        .replace('{server}', member.guild.name)
        .replace('{count}', member.guild.memberCount);
      ch.send({ content: msg }).catch(() => {});
    }
  }
  if (configData.welcomeChannel && configData.welcomeMessage) {
    const ch = member.guild.channels.cache.get(configData.welcomeChannel);
    if (ch) {
      const msg = configData.welcomeMessage
        .replace('{user}', `<@${member.id}>`)
        .replace('{username}', member.user.username)
        .replace('{server}', member.guild.name)
        .replace('{count}', member.guild.memberCount);
      ch.send({
        embeds: [new EmbedBuilder().setColor('#000000').setDescription(msg).setThumbnail(member.user.displayAvatarURL({ dynamic: true })).setTimestamp()]
      }).catch(() => {});
    }
  }
});

client.on('guildMemberRemove', async (member) => {
  if (member.user.bot) return;
  if (configData.leaveChannel && configData.leaveMessage) {
    const ch = member.guild.channels.cache.get(configData.leaveChannel);
    if (ch) {
      const msg = configData.leaveMessage
        .replace('{user}', `<@${member.id}>`)
        .replace('{username}', member.user.username)
        .replace('{server}', member.guild.name)
        .replace('{count}', member.guild.memberCount);
      ch.send({ content: msg }).catch(() => {});
    }
  }
});

// ─── DETECTION PERM ADMIN + LIMITROLE ────────────────────────────────────────

client.on('guildMemberUpdate', async (oldMember, newMember) => {
  const oldAdminRoles = oldMember.roles.cache.filter(r => r.permissions.has(PermissionsBitField.Flags.Administrator));
  const newAdminRoles = newMember.roles.cache.filter(r => r.permissions.has(PermissionsBitField.Flags.Administrator));
  const addedAdminRoles = newAdminRoles.filter(r => !oldAdminRoles.has(r.id));

  if (addedAdminRoles.size) {
    const fetchedLogs = await newMember.guild.fetchAuditLogs({ limit: 1, type: 25 }).catch(() => null);
    const entry = fetchedLogs?.entries.first();
    if (entry) {
      const executor = entry.executor;
      if (!sysUsers.has(executor.id) && !sysPlusUsers.has(executor.id)) {
        for (const [, role] of addedAdminRoles) await newMember.roles.remove(role).catch(() => {});
        sendLog(logs.mod, new EmbedBuilder()
          .setColor('#ff0000').setTitle('Permission Admin retirée automatiquement')
          .setDescription(`<@${executor.id}> a tenté de donner une perm admin à <@${newMember.id}>.\nRetirée automatiquement.`)
          .setTimestamp(), newMember.guild
        );
      } else {
        for (const [, role] of addedAdminRoles) {
          sendLog(logs.mod, new EmbedBuilder()
            .setColor('#00ff00').setTitle('Permission Admin ajoutée par un SYS')
            .setDescription(`SYS <@${executor.id}> a donné <@&${role.id}> à <@${newMember.id}>.`)
            .setTimestamp(), newMember.guild
          );
        }
      }
    }
  }

  const addedRoles = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
  for (const [roleId] of addedRoles) {
    if (!roleLimits[roleId]) continue;
    const data = roleLimits[roleId];
    const fetchedRole = await newMember.guild.roles.fetch(roleId).catch(() => null);
    if (!fetchedRole) continue;
    if (fetchedRole.members.size >= data.limit) {
      try { await newMember.roles.remove(roleId); } catch { continue; }
      saveCore();
      const logChannel = roleLimits.logsChannel ? newMember.guild.channels.cache.get(roleLimits.logsChannel) : null;
      if (logChannel) {
        logChannel.send({ embeds: [new EmbedBuilder().setColor('#ff0000').setTitle('⚠️ Limite de rôle atteinte')
          .addFields(
            { name: 'Membre', value: `<@${newMember.id}>`, inline: true },
            { name: 'Rôle',   value: `<@&${roleId}>`,      inline: true },
            { name: 'Limite', value: `${data.limit}`,       inline: true }
          ).setTimestamp()] });
      }
    }
  }

  const removedRoles = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id));
  for (const [roleId] of removedRoles) {
    if (!roleLimits[roleId]) continue;
    roleLimits[roleId].members = (roleLimits[roleId].members || []).filter(id => id !== newMember.id);
    saveCore();
  }
});

// ─── MESSAGE CREATE ───────────────────────────────────────────────────────────

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;

  const channelMention = /<#[0-9]+>/.test(message.content);
  const linkDetected   = /https?:\/\/|www\./i.test(message.content);
  const roleMention    = /<@&[0-9]+>/.test(message.content);
  const rankWord       = /\brank\b/i.test(message.content);

  if (antiChannelChannels.has(message.channel.id) && channelMention) { await message.delete().catch(() => {}); return; }
  if (antiLinkChannels.has(message.channel.id) && linkDetected)       { await message.delete().catch(() => {}); return; }
  if (antiRoleChannels.has(message.channel.id) && roleMention)        { await message.delete().catch(() => {}); return; }
  if (antiRankChannels.has(message.channel.id) && rankWord)           { await message.delete().catch(() => {}); return; }
  if (blackRankChannels.has(message.channel.id) && (rankWord || roleMention)) { await message.delete().catch(() => {}); return; }

  // ── BADWORD ──
  if (badwordData.channels.includes(message.channel.id) || badwordData.channels.length === 0) {
    const lower = message.content.toLowerCase();
    const found = badwordData.words.find(w => lower.includes(w.toLowerCase()));
    if (found && getRank(message.author.id) < 1) {
      await message.delete().catch(() => {});
      const warn = await message.channel.send({ embeds: [embed('#ff6600', `<@${message.author.id}>, mot interdit détecté.`)] });
      setTimeout(() => warn.delete().catch(() => {}), 4000);
      return;
    }
  }

  // ── ANTI-EVERYONE ──
  const mentionedEveryone = message.content.includes('@everyone') || message.content.includes('@here');
  if (mentionedEveryone && antiEveryEnforced) {
    if (!antiEveryChannels.has(message.channel.id)) {
      const authorId = message.author.id;
      if (getRank(authorId) < 1) {
        const member = message.guild.members.cache.get(authorId);
        if (member) {
          const rolesToKeep = member.roles.cache.filter(r => r.id !== message.guild.id && nodeRankRoles.has(r.id)).map(r => r.id);
          try { await member.roles.set(rolesToKeep); } catch (err) { console.error(err.message); }
          await message.delete().catch(() => {});
          sendLog(logs.mod, new EmbedBuilder().setColor('#ff0000').setTitle('Anti-Everyone — Derank automatique')
            .addFields(
              { name: 'Membre',          value: `<@${authorId}> (${message.author.username})`, inline: true },
              { name: 'Salon',           value: `<#${message.channel.id}>`,                    inline: true },
              { name: 'Mention',         value: message.content.includes('@everyone') ? '@everyone' : '@here', inline: true },
              { name: 'Rôles conservés', value: rolesToKeep.length > 0 ? rolesToKeep.map(id => `<@&${id}>`).join(', ') : 'Aucun', inline: false }
            ).setTimestamp(), message.guild
          );
          message.channel.send({ embeds: [embed('#ff0000', `<@${authorId}> a utilisé @everyone/@here et a été **derank automatiquement**.`)] }).catch(() => {});
        }
        return;
      }
    }
  }

  // ── PREFIX CHECK ──
  const prefix = getPrefix();
  if (!message.content.startsWith(prefix)) return;

  const args    = message.content.slice(prefix.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  const isOwnerPrincipal = message.author.id === process.env.OWNER_ID;
  const isSysPlus        = sysPlusUsers.has(message.author.id);
  const isSys            = sysUsers.has(message.author.id);
  const isOwner          = ownerUsers.has(message.author.id);

  if (isOnCooldown(message.author.id)) {
    const msg = await message.channel.send({ embeds: [embed('#ff6600', 'Tu vas trop vite.')] });
    setTimeout(() => msg.delete().catch(() => {}), 2000);
    return;
  }
  cooldowns.set(message.author.id, Date.now());

  // ════════════════════════════════════════════════════════════════════════════
  // ── HELP ────────────────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════

  if (command === 'help') {
    const p = prefix;
    const fields = [{
      name: '📖 Public',
      value: `\`${p}help\` \`${p}user\` \`${p}avatar\` \`${p}banner\` \`${p}server\` \`${p}ping\` \`${p}botinfo\` \`${p}members\` \`${p}roleinfo\` \`${p}channelinfo\` \`${p}uptime\` \`${p}suggest\` \`${p}pic\` \`${p}server-banner\` \`${p}server-pic\``,
      inline: false
    }];

    if (isOwner || isSys || isSysPlus) {
      fields.push({
        name: '👑 Owner',
        value: `\`${p}hide\` \`${p}unhide\` \`${p}ban\` \`${p}unban\` \`${p}kick\` \`${p}mute\` \`${p}unmute\` \`${p}warn\` \`${p}warns\` \`${p}clearwarn\` \`${p}say\` \`${p}ownerlist\` \`${p}blinfo\` \`${p}wetinfo\` \`${p}blinfonobl\` \`${p}mybl\` \`${p}mywet\` \`${p}mynobl\``,
        inline: false
      });
    }

    if (isSys || isSysPlus) {
      fields.push({
        name: '⚙️ Sys',
        value: `\`${p}sys\` \`${p}unsys\` \`${p}owner\` \`${p}unowner\` \`${p}clear\` \`${p}lock\` \`${p}unlock\` \`${p}slowmode\` \`${p}renew\` \`${p}nuke\` \`${p}derank\` \`${p}embed\` \`${p}embed2\` \`${p}panel\` \`${p}ownerlog\` \`${p}syslog\` \`${p}clearlog\` \`${p}renewlog\` \`${p}modlog\` \`${p}suggestlog\` \`${p}limitrole\` \`${p}unlimitrole\` \`${p}limitrolelog\` \`${p}antievery\` \`${p}unantievery\` \`${p}noderank\` \`${p}remnoderank\` \`${p}noderanklist\` \`${p}syslist\` \`${p}prefix\` \`${p}greet\` \`${p}leave\` \`${p}welcome\` \`${p}soutien\` \`${p}badword\` \`${p}clearinv\` \`${p}rename\` \`${p}emoji\` \`${p}pingall\` \`${p}pingrole\` \`${p}analyse\` \`${p}bl\` \`${p}unbl\` \`${p}nobl\` \`${p}unnobl\` \`${p}wet\` \`${p}unwet\` \`${p}wl\` \`${p}unwl\` \`${p}logs\``,
        inline: false
      });
    }

    if (isSys || isSysPlus) {
      fields.push({
        name: '🎙️ Vocal',
        value: `\`${p}join\` \`${p}mv\` \`${p}vmall\` \`${p}find\` \`${p}vcinfo\` \`${p}vlock\` \`${p}vunlock\` \`${p}pv\` \`${p}wakeup\` \`${p}analyse\``,
        inline: false
      });
    }

    if (isSysPlus) {
      fields.push({
        name: '🔰 Sys+',
        value: `\`${p}sysplus\` \`${p}unsysplus\` \`${p}syspluslist\``,
        inline: false
      });
    }

    return message.channel.send({
      embeds: [new EmbedBuilder().setColor('#2f3136').setTitle('Help').setDescription(`Préfixe actuel : \`${p}\``).addFields(fields).setTimestamp()]
    });
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ── COMMANDES PUBLIQUES ──────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════

  if (command === 'ping') {
    return message.channel.send({ embeds: [embed('#2f3136', `Pong : \`${client.ws.ping}ms\``)] });
  }

  if (command === 'uptime') {
    const t = Math.floor(process.uptime());
    const d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    return message.channel.send({ embeds: [embed('#2f3136', `Uptime : \`${d}j ${h}h ${m}m ${s}s\``)] });
  }

  if (command === 'botinfo') {
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(client.user.username)
      .setThumbnail(client.user.displayAvatarURL())
      .addFields(
        { name: 'Ping',        value: `${client.ws.ping}ms`,              inline: true },
        { name: 'Développeur', value: `<@${process.env.OWNER_ID}>`,       inline: true },
        { name: 'Serveurs',    value: `${client.guilds.cache.size}`,       inline: true }
      ).setTimestamp()] });
  }

  if (command === 'server') {
    const g = message.guild;
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(g.name)
      .setThumbnail(g.iconURL({ dynamic: true }))
      .addFields(
        { name: 'Owner',    value: `<@${g.ownerId}>`,                               inline: true },
        { name: 'Membres',  value: `${g.memberCount}`,                              inline: true },
        { name: 'Créé le',  value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true }
      )] });
  }

  if (command === 'members') {
    return message.channel.send({ embeds: [embed('#2f3136', `**${message.guild.memberCount} membres** sur le serveur.`)] });
  }

  if (command === 'avatar') {
    const user = message.mentions.users.first() || message.author;
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(`Avatar de ${user.username}`)
      .setImage(user.displayAvatarURL({ dynamic: true, size: 4096 }))] });
  }

  if (command === 'banner') {
    const user = message.mentions.users.first() || message.author;
    const fetchedUser = await client.users.fetch(user.id, { force: true });
    const banner = fetchedUser.bannerURL({ size: 4096, dynamic: true });
    if (!banner) return message.channel.send({ embeds: [embed('#ff0000', 'Cet utilisateur n\'a pas de bannière.')] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(`Bannière de ${user.username}`).setImage(banner)] });
  }

  if (command === 'pic') {
    const user = message.mentions.users.first() || message.author;
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(`Photo de ${user.username}`)
      .setImage(user.displayAvatarURL({ dynamic: true, size: 4096 }))] });
  }

  if (command === 'server-banner') {
    const guildBanner = message.guild.bannerURL({ size: 4096 });
    if (!guildBanner) return message.channel.send({ embeds: [embed('#ff0000', 'Ce serveur n\'a pas de bannière.')] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(`Bannière de ${message.guild.name}`).setImage(guildBanner)] });
  }

  if (command === 'server-pic') {
    const icon = message.guild.iconURL({ dynamic: true, size: 4096 });
    if (!icon) return message.channel.send({ embeds: [embed('#ff0000', 'Ce serveur n\'a pas d\'icône.')] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(`Icône de ${message.guild.name}`).setImage(icon)] });
  }

  if (command === 'user') {
    const user   = message.mentions.users.first() || message.author;
    const member = message.guild.members.cache.get(user.id);
    const roles  = member ? member.roles.cache.filter(r => r.id !== message.guild.id).map(r => `<@&${r.id}>`).join(', ') || 'Aucun' : 'Inconnu';
    const joinedAt = member ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>` : 'Inconnu';
    const warnCount = warns[user.id]?.length || 0;
    const isBlacklisted = blData.entries[user.id]  ? '✅ Oui' : '❌ Non';
    const isWet         = wetData.entries[user.id] ? '✅ Oui' : '❌ Non';
    const isNobl        = noblData.entries[user.id]? '✅ Oui' : '❌ Non';
    const isWl          = wlData.entries[user.id]  ? '✅ Oui' : '❌ Non';

    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(user.username)
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: 'ID',          value: user.id,                                                   inline: true },
        { name: 'Rang bot',    value: getRankLabel(user.id),                                     inline: true },
        { name: 'Warns',       value: `${warnCount}`,                                            inline: true },
        { name: 'Créé le',     value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`,        inline: true },
        { name: 'A rejoint le',value: joinedAt,                                                  inline: true },
        { name: 'BL',          value: isBlacklisted, inline: true },
        { name: 'Wet',         value: isWet,         inline: true },
        { name: 'NoBL',        value: isNobl,        inline: true },
        { name: 'WL',          value: isWl,          inline: true },
        { name: 'Rôles',       value: roles,         inline: false }
      )] });
  }

  if (command === 'roleinfo') {
    const role = message.mentions.roles.first();
    if (!role) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.')] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor(role.color || '#2f3136').setTitle(role.name)
      .addFields(
        { name: 'ID',        value: role.id,                                          inline: true },
        { name: 'Membres',   value: `${role.members.size}`,                           inline: true },
        { name: 'Créé le',   value: `<t:${Math.floor(role.createdTimestamp / 1000)}:D>`, inline: true },
        { name: 'Couleur',   value: role.hexColor,                                   inline: true },
        { name: 'Mentionnable', value: role.mentionable ? 'Oui' : 'Non',             inline: true },
        { name: 'Hissé',     value: role.hoist ? 'Oui' : 'Non',                      inline: true }
      )] });
  }

  if (command === 'channelinfo') {
    const ch = message.mentions.channels.first() || message.channel;
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#2f3136').setTitle(ch.name)
      .addFields(
        { name: 'ID',       value: ch.id,                                           inline: true },
        { name: 'Type',     value: `${ch.type}`,                                    inline: true },
        { name: 'Créé le',  value: `<t:${Math.floor(ch.createdTimestamp / 1000)}:D>`, inline: true }
      )] });
  }

  // ─── SUGGEST ──────────────────────────────────────────────────────────────

  if (command === 'suggest') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('suggest_open').setLabel('💡 Faire une suggestion').setStyle(ButtonStyle.Primary)
    );
    const bannerPath = './banner_riped.png';
    const hasBanner  = fs.existsSync(bannerPath);
    const emb = new EmbedBuilder().setColor('#000000').setTitle('Suggestions')
      .setDescription('Clique sur le bouton ci-dessous pour soumettre une suggestion.').setTimestamp();
    if (hasBanner) emb.setImage('attachment://banner_riped.png');
    const payload = { embeds: [emb], components: [row] };
    if (hasBanner) payload.files = [{ attachment: bannerPath, name: 'banner_riped.png' }];
    return message.channel.send(payload);
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ── COMMANDES OWNER ──────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════

  // ─── SAY ──────────────────────────────────────────────────────────────────
  if (command === 'say') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const text = args.join(' ');
    if (!text) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un message à envoyer.')] });
    await message.delete().catch(() => {});
    return message.channel.send({ content: text });
  }

  // ─── KICK ─────────────────────────────────────────────────────────────────
  if (command === 'kick') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const member = message.mentions.members.first();
    if (!member) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    if (getRank(member.id) >= getRank(message.author.id))
      return message.channel.send({ embeds: [embed('#ff0000', 'Tu ne peux pas kick quelqu\'un de rang supérieur ou égal.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.KickMembers)) return;
    const reason = args.slice(1).join(' ') || 'Aucune raison fournie.';
    await member.send({ embeds: [new EmbedBuilder().setColor('#ff6600').setTitle(`Tu as été expulsé de ${message.guild.name}`)
      .addFields({ name: 'Raison', value: reason }).setTimestamp()] }).catch(() => {});
    try { await member.kick(reason); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Impossible d'expulser : ${err.message}`)] }); }
    sendLog(logs.mod, new EmbedBuilder().setColor('#ff6600').setTitle('Kick')
      .addFields(
        { name: 'Membre', value: `<@${member.id}> (${member.user.username})`, inline: true },
        { name: 'Par',    value: `<@${message.author.id}>`,                   inline: true },
        { name: 'Raison', value: reason,                                       inline: false }
      ).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#ff6600', `${member.user.username} a été expulsé. Raison : ${reason}`)] });
  }

  // ─── BAN ──────────────────────────────────────────────────────────────────
  if (command === 'ban') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const member = message.mentions.members.first();
    if (!member) return;
    if (getRank(member.id) >= getRank(message.author.id))
      return message.channel.send({ embeds: [embed('#ff0000', 'Tu ne peux pas ban quelqu\'un de rang supérieur ou égal.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.BanMembers)) return;
    const reason = args.slice(1).join(' ') || 'Aucune raison fournie.';
    await member.send({ embeds: [new EmbedBuilder().setColor('#ff0000').setTitle(`Tu as été banni de ${message.guild.name}`)
      .addFields({ name: 'Raison', value: reason }).setTimestamp()] }).catch(() => {});
    try { await member.ban({ reason }); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Impossible de bannir : ${err.message}`)] }); }
    sendLog(logs.mod, new EmbedBuilder().setColor('#ff0000').setTitle('Ban')
      .addFields(
        { name: 'Membre', value: `<@${member.id}> (${member.user.username})`, inline: true },
        { name: 'Par',    value: `<@${message.author.id}>`,                   inline: true },
        { name: 'Raison', value: reason,                                       inline: false }
      ).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#ff0000', `${member.user.username} a été banni. Raison : ${reason}`)] });
  }

  // ─── UNBAN ────────────────────────────────────────────────────────────────
  if (command === 'unban') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const id = args[0];
    if (!id) return;
    if (!await checkBotPermission(message, PermissionsBitField.Flags.BanMembers)) return;
    const unbannedUser = await message.guild.bans.remove(id).catch(() => null);
    if (!unbannedUser) return message.channel.send({ embeds: [embed('#ff0000', 'Impossible de débannir. ID invalide ou pas banni.')] });
    sendLog(logs.mod, new EmbedBuilder().setColor('#00ff00').setTitle('Unban')
      .addFields(
        { name: 'Membre', value: `${unbannedUser.username} (${id})`, inline: true },
        { name: 'Par',    value: `<@${message.author.id}>`,          inline: true }
      ).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${unbannedUser.username} a été débanni.`)] });
  }

  // ─── MUTE ─────────────────────────────────────────────────────────────────
  if (command === 'mute') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const member = message.mentions.members.first();
    if (!member) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.\nUsage : `-mute @user 10m raison`')] });
    if (getRank(member.id) >= getRank(message.author.id))
      return message.channel.send({ embeds: [embed('#ff0000', 'Tu ne peux pas mute quelqu\'un de rang supérieur ou égal.')] });
    const durationArg = args[0];
    const reason      = args.slice(1).join(' ') || 'Aucune raison fournie.';
    let ms = 0;
    if (durationArg) {
      const match = durationArg.match(/^(\d+)(s|m|h|d)$/);
      if (match) {
        const val = parseInt(match[1]), unit = match[2];
        if (unit === 's') ms = val * 1000;
        if (unit === 'm') ms = val * 60000;
        if (unit === 'h') ms = val * 3600000;
        if (unit === 'd') ms = val * 86400000;
      }
    }
    if (!ms || ms < 5000 || ms > 28 * 86400000)
      return message.channel.send({ embeds: [embed('#ff0000', 'Durée invalide. Exemples : `10m`, `2h`, `1d`')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ModerateMembers)) return;
    try { await member.timeout(ms, reason); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Erreur : ${err.message}`)] }); }
    sendLog(logs.mod, new EmbedBuilder().setColor('#ff6600').setTitle('Mute')
      .addFields(
        { name: 'Membre', value: `<@${member.id}> (${member.user.username})`, inline: true },
        { name: 'Par',    value: `<@${message.author.id}>`,                   inline: true },
        { name: 'Durée',  value: durationArg,                                  inline: true },
        { name: 'Raison', value: reason,                                        inline: false }
      ).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#ff6600', `<@${member.id}> a été mute pour **${durationArg}**. Raison : ${reason}`)] });
  }

  // ─── UNMUTE ───────────────────────────────────────────────────────────────
  if (command === 'unmute') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const member = message.mentions.members.first();
    if (!member) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ModerateMembers)) return;
    try { await member.timeout(null); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Erreur : ${err.message}`)] }); }
    sendLog(logs.mod, new EmbedBuilder().setColor('#00ff00').setTitle('Unmute')
      .addFields(
        { name: 'Membre', value: `<@${member.id}> (${member.user.username})`, inline: true },
        { name: 'Par',    value: `<@${message.author.id}>`,                   inline: true }
      ).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#00ff00', `<@${member.id}> a été unmute.`)] });
  }

  // ─── WARN ─────────────────────────────────────────────────────────────────
  if (command === 'warn') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const member = message.mentions.members.first();
    if (!member) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    if (getRank(member.id) >= getRank(message.author.id))
      return message.channel.send({ embeds: [embed('#ff0000', 'Tu ne peux pas warn quelqu\'un de rang supérieur ou égal.')] });
    const reason = args.slice(1).join(' ') || 'Aucune raison fournie.';
    if (!warns[member.id]) warns[member.id] = [];
    warns[member.id].push({ reason, by: message.author.id, date: new Date().toISOString() });
    saveCore();
    const warnCount = warns[member.id].length;
    member.send({ embeds: [new EmbedBuilder().setColor('#ffcc00').setTitle(`Avertissement sur ${message.guild.name}`)
      .addFields({ name: 'Raison', value: reason }, { name: 'Total warns', value: `${warnCount}` }).setTimestamp()] }).catch(() => {});
    sendLog(logs.mod, new EmbedBuilder().setColor('#ffcc00').setTitle('Warn')
      .addFields(
        { name: 'Membre',  value: `<@${member.id}> (${member.user.username})`, inline: true },
        { name: 'Par',     value: `<@${message.author.id}>`,                   inline: true },
        { name: 'Warn n°', value: `${warnCount}`,                               inline: true },
        { name: 'Raison',  value: reason,                                        inline: false }
      ).setTimestamp(), message.guild);
    let autoAction = '';
    if (warnCount >= 5) {
      if (await checkBotPermission(message, PermissionsBitField.Flags.BanMembers)) {
        await member.ban({ reason: `5 warns atteints — ${reason}` }).catch(() => {});
        autoAction = '\n**5 warns → banni automatiquement.**';
      }
    } else if (warnCount >= 3) {
      if (await checkBotPermission(message, PermissionsBitField.Flags.ModerateMembers)) {
        await member.timeout(3 * 3600 * 1000, `3 warns atteints — ${reason}`).catch(() => {});
        autoAction = '\n**3 warns → mute 3h automatique.**';
      }
    }
    return message.channel.send({ embeds: [embed('#ffcc00', `<@${member.id}> a reçu un warn. (**${warnCount} warn(s)**)\nRaison : ${reason}${autoAction}`)] });
  }

  // ─── WARNS ────────────────────────────────────────────────────────────────
  if (command === 'warns') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const user = message.mentions.users.first();
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    const userWarns = warns[user.id];
    if (!userWarns || userWarns.length === 0) return message.channel.send({ embeds: [embed('#00ff00', `<@${user.id}> n'a aucun warn.`)] });
    const list = userWarns.map((w, i) => `**${i + 1}.** ${w.reason} — par <@${w.by}> le <t:${Math.floor(new Date(w.date).getTime() / 1000)}:d>`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ffcc00').setTitle(`Warns de ${user.username}`)
      .setDescription(list).setFooter({ text: `Total : ${userWarns.length} warn(s)` }).setTimestamp()] });
  }

  // ─── CLEARWARN ────────────────────────────────────────────────────────────
  if (command === 'clearwarn') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const user = message.mentions.users.first();
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    if (!warns[user.id] || warns[user.id].length === 0)
      return message.channel.send({ embeds: [embed('#ff0000', `<@${user.id}> n'a aucun warn.`)] });
    const index = parseInt(args[1]);
    if (!isNaN(index) && index >= 1 && index <= warns[user.id].length) {
      warns[user.id].splice(index - 1, 1);
      saveCore();
      return message.channel.send({ embeds: [embed('#00ff00', `Warn n°${index} de <@${user.id}> supprimé.`)] });
    }
    warns[user.id] = [];
    saveCore();
    sendLog(logs.mod, new EmbedBuilder().setColor('#00ff00').setTitle('Warns effacés')
      .setDescription(`<@${message.author.id}> a effacé tous les warns de <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#00ff00', `Tous les warns de <@${user.id}> ont été supprimés.`)] });
  }

  // ─── OWNERLIST ────────────────────────────────────────────────────────────
  if (command === 'ownerlist') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (ownerUsers.size === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucun OWNER enregistré.')] });
    const list = [...ownerUsers].map((id, i) => `**${i + 1}.** <@${id}> (${id})`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setTitle(`OWNER — ${ownerUsers.size} membre(s)`).setDescription(list).setTimestamp()] });
  }

  // ─── BLINFO ───────────────────────────────────────────────────────────────
  if (command === 'blinfo') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const user = message.mentions.users.first() || (args[0] ? await client.users.fetch(args[0]).catch(() => null) : null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const entry = blData.entries[user.id];
    if (!entry) return message.channel.send({ embeds: [embed('#00ff00', `<@${user.id}> n'est pas dans la BL.`)] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ff0000').setTitle('Blacklist — Infos')
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: 'Membre', value: `<@${user.id}> (${user.username})`, inline: true },
        { name: 'Par',    value: `<@${entry.by}>`,                   inline: true },
        { name: 'Date',   value: `<t:${Math.floor(new Date(entry.date).getTime() / 1000)}:D>`, inline: true },
        { name: 'Raison', value: entry.reason, inline: false }
      ).setTimestamp()] });
  }

  // ─── MYBL ─────────────────────────────────────────────────────────────────
  if (command === 'mybl') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || message.author.id;
    const list = Object.entries(blData.entries).filter(([, v]) => v.by === targetId);
    if (list.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucune blacklist ajoutée par cet utilisateur.')] });
    const desc = list.map(([id, v]) => `<@${id}> — ${v.reason}`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ff0000').setTitle(`BL ajoutées par <@${targetId}>`).setDescription(desc).setTimestamp()] });
  }

  // ─── WETINFO ──────────────────────────────────────────────────────────────
  if (command === 'wetinfo') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const user = message.mentions.users.first() || (args[0] ? await client.users.fetch(args[0]).catch(() => null) : null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const entry = wetData.entries[user.id];
    if (!entry) return message.channel.send({ embeds: [embed('#00ff00', `<@${user.id}> n'est pas dans la liste Wet.`)] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#3399ff').setTitle('Wet — Infos')
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: 'Membre', value: `<@${user.id}> (${user.username})`, inline: true },
        { name: 'Par',    value: `<@${entry.by}>`,                   inline: true },
        { name: 'Date',   value: `<t:${Math.floor(new Date(entry.date).getTime() / 1000)}:D>`, inline: true },
        { name: 'Raison', value: entry.reason, inline: false }
      ).setTimestamp()] });
  }

  // ─── MYWET ────────────────────────────────────────────────────────────────
  if (command === 'mywet') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || message.author.id;
    const list = Object.entries(wetData.entries).filter(([, v]) => v.by === targetId);
    if (list.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucune Wet ajoutée par cet utilisateur.')] });
    const desc = list.map(([id, v]) => `<@${id}> — ${v.reason}`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#3399ff').setTitle(`Wet ajoutées par <@${targetId}>`).setDescription(desc).setTimestamp()] });
  }

  // ─── BLINFONOBL ───────────────────────────────────────────────────────────
  if (command === 'blinfonobl') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const user = message.mentions.users.first() || (args[0] ? await client.users.fetch(args[0]).catch(() => null) : null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const entry = noblData.entries[user.id];
    if (!entry) return message.channel.send({ embeds: [embed('#00ff00', `<@${user.id}> n'est pas dans la NoBL.`)] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ff9900').setTitle('NoBL — Infos')
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: 'Membre', value: `<@${user.id}> (${user.username})`, inline: true },
        { name: 'Par',    value: `<@${entry.by}>`,                   inline: true },
        { name: 'Date',   value: `<t:${Math.floor(new Date(entry.date).getTime() / 1000)}:D>`, inline: true },
        { name: 'Raison', value: entry.reason, inline: false }
      ).setTimestamp()] });
  }

  // ─── MYNOBL ───────────────────────────────────────────────────────────────
  if (command === 'mynobl') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || message.author.id;
    const list = Object.entries(noblData.entries).filter(([, v]) => v.by === targetId);
    if (list.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucune NoBL ajoutée par cet utilisateur.')] });
    const desc = list.map(([id, v]) => `<@${id}> — ${v.reason}`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ff9900').setTitle(`NoBL ajoutées par <@${targetId}>`).setDescription(desc).setTimestamp()] });
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ── COMMANDES SYS ────────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════

  // ─── PREFIX ───────────────────────────────────────────────────────────────
  if (command === 'prefix') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const newPrefix = args[0];
    if (!newPrefix || newPrefix.length > 3)
      return message.channel.send({ embeds: [embed('#ff0000', 'Préfixe invalide (max 3 caractères).\nUsage : `-prefix !`')] });
    configData.prefix = newPrefix;
    saveConfig();
    return message.channel.send({ embeds: [embed('#00ff00', `Préfixe changé en \`${newPrefix}\`.`)] });
  }

  // ─── LOGS (activation/désactivation) ──────────────────────────────────────
  if (command === 'logs') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub = args[0]?.toLowerCase();
    const ch  = message.mentions.channels.first();
    const validTypes = ['owner', 'sys', 'clear', 'renew', 'mod', 'suggest'];
    if (!sub || !validTypes.includes(sub))
      return message.channel.send({ embeds: [embed('#ff0000', `Sous-commande invalide.\nUsage : \`${prefix}logs <type> #salon\`\nTypes : ${validTypes.join(', ')}`)] });
    if (args[1] === 'off') {
      logs[sub] = null;
      saveCore();
      return message.channel.send({ embeds: [embed('#ff0000', `Log \`${sub}\` désactivé.`)] });
    }
    if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon ou mets `off`.')] });
    logs[sub] = ch.id;
    saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Log \`${sub}\` défini sur <#${ch.id}>.`)] });
  }

  // ─── EMBED ────────────────────────────────────────────────────────────────
  if (command === 'embed') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const text = args.join(' ');
    if (!text) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un texte pour l\'embed.')] });
    await message.delete().catch(() => {});
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setDescription(text).setTimestamp()] });
  }

  // ─── EMBED2 (Builder interactif via modal) ────────────────────────────────
  if (command === 'embed2') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('embed2_open').setLabel('✏️ Créer un embed').setStyle(ButtonStyle.Primary)
    );
    return message.channel.send({ embeds: [embed('#000000', 'Clique pour créer un embed personnalisé.')], components: [row] });
  }

  // ─── PANEL ────────────────────────────────────────────────────────────────
  if (command === 'panel') {
    if (!isSys && !isSysPlus && !isOwner) { logUnauth(message, command); return; }
    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('toggle_antibot').setLabel('Antibot').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('toggle_antichannel').setLabel('AntiChannel').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('toggle_antilink').setLabel('AntiLink').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('toggle_antievery_allow').setLabel('@Everyone salon').setStyle(ButtonStyle.Primary)
    );
    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('toggle_antievery_enforce').setLabel('AntiEvery hors salon').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('toggle_antirank').setLabel('AntiRank').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('toggle_antirole').setLabel('AntiRole').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('toggle_blrank').setLabel('BLRank').setStyle(ButtonStyle.Danger)
    );
    return message.channel.send({
      embeds: [new EmbedBuilder().setColor('#000000').setTitle('Security Panel')
        .setDescription('Panneau de protection SYS / OWNER.')],
      components: [row1, row2]
    });
  }

  // ─── CLEAR ────────────────────────────────────────────────────────────────
  if (command === 'clear') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const amount = parseInt(args[0]);
    if (!amount || amount < 1 || amount > 100)
      return message.channel.send({ embeds: [embed('#ff0000', 'Indique un nombre entre **1 et 100**.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageMessages)) return;
    const filterUser = message.mentions.users.first();
    const fetched    = await message.channel.messages.fetch({ limit: 100 });
    const toDelete   = fetched.filter(m => {
      const notTooOld  = Date.now() - m.createdTimestamp < 14 * 24 * 3600 * 1000;
      const matchUser  = filterUser ? m.author.id === filterUser.id : true;
      return notTooOld && matchUser;
    }).first(amount);
    if (!toDelete || toDelete.length === 0)
      return message.channel.send({ embeds: [embed('#ff0000', 'Aucun message éligible à la suppression.')] });
    let deleted;
    try { deleted = await message.channel.bulkDelete(toDelete, true); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Erreur : ${err.message}`)] }); }
    sendLog(logs.clear, new EmbedBuilder().setColor('#000000').setTitle('Clear')
      .setDescription(`<@${message.author.id}> a supprimé **${deleted.size} messages** dans <#${message.channel.id}>.${filterUser ? `\nFiltre : <@${filterUser.id}>` : ''}`)
      .setTimestamp(), message.guild);
    const confirm = await message.channel.send({ embeds: [embed('#000000', `${deleted.size} message(s) supprimé(s).`)] });
    setTimeout(() => confirm.delete().catch(() => {}), 5000);
  }

  // ─── LOCK / UNLOCK ────────────────────────────────────────────────────────
  if (command === 'lock') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false }).catch(() => {});
    sendLog(logs.mod, new EmbedBuilder().setColor('#000000').setTitle('Salon verrouillé')
      .setDescription(`<@${message.author.id}> a verrouillé <#${message.channel.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', 'Salon verrouillé.')] });
  }

  if (command === 'unlock') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: true }).catch(() => {});
    sendLog(logs.mod, new EmbedBuilder().setColor('#000000').setTitle('Salon déverrouillé')
      .setDescription(`<@${message.author.id}> a déverrouillé <#${message.channel.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', 'Salon déverrouillé.')] });
  }

  // ─── HIDE / UNHIDE ────────────────────────────────────────────────────────
  if (command === 'hide') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: false }).catch(() => {});
    sendLog(logs.mod, new EmbedBuilder().setColor('#000000').setTitle('Salon masqué')
      .setDescription(`<@${message.author.id}> a masqué <#${message.channel.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', 'Salon masqué.')] });
  }

  if (command === 'unhide') {
    if (!isOwner && !isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: true }).catch(() => {});
    sendLog(logs.mod, new EmbedBuilder().setColor('#000000').setTitle('Salon affiché')
      .setDescription(`<@${message.author.id}> a affiché <#${message.channel.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', 'Salon affiché.')] });
  }

  // ─── SLOWMODE ─────────────────────────────────────────────────────────────
  if (command === 'slowmode') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const seconds = parseInt(args[0]);
    if (isNaN(seconds) || seconds < 0 || seconds > 21600)
      return message.channel.send({ embeds: [embed('#ff0000', 'Indique un nombre entre **0** et **21600**.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await message.channel.setRateLimitPerUser(seconds).catch(() => {});
    return message.channel.send({ embeds: [embed('#000000', seconds === 0 ? 'Slowmode désactivé.' : `Slowmode défini à **${seconds}s**.`)] });
  }

  // ─── RENAME ───────────────────────────────────────────────────────────────
  if (command === 'rename') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch   = message.mentions.channels.first() || message.channel;
    const name = args.filter(a => !a.startsWith('<')).join('-').toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!name) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un nouveau nom.\nUsage : `-rename nouveau-nom` ou `-rename #salon nouveau-nom`')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await ch.setName(name).catch(() => {});
    return message.channel.send({ embeds: [embed('#00ff00', `Salon renommé en **${name}**.`)] });
  }

  // ─── EMOJI ────────────────────────────────────────────────────────────────
  if (command === 'emoji') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageEmojisAndStickers)) return;
    const name       = args[0];
    const attachment = message.attachments.first();
    if (!name || !attachment)
      return message.channel.send({ embeds: [embed('#ff0000', 'Usage : `-emoji nom` + envoyer une image en pièce jointe.')] });
    try {
      const e = await message.guild.emojis.create({ attachment: attachment.url, name });
      return message.channel.send({ embeds: [embed('#00ff00', `Emoji **${e.name}** créé : ${e}`)] });
    } catch (err) {
      return message.channel.send({ embeds: [embed('#ff0000', `Erreur : ${err.message}`)] });
    }
  }

  // ─── CLEARINV ─────────────────────────────────────────────────────────────
  if (command === 'clearinv') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageGuild)) return;
    const invites = await message.guild.invites.fetch().catch(() => null);
    if (!invites || invites.size === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucune invitation à supprimer.')] });
    let count = 0;
    for (const [, inv] of invites) { await inv.delete().catch(() => {}); count++; }
    return message.channel.send({ embeds: [embed('#00ff00', `**${count}** invitation(s) supprimée(s).`)] });
  }

  // ─── PINGALL ──────────────────────────────────────────────────────────────
  if (command === 'pingall') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.MentionEveryone)) return;
    await message.guild.members.fetch();
    const members = message.guild.members.cache.filter(m => !m.user.bot);
    const chunks  = [];
    let chunk = '';
    for (const [, m] of members) {
      const mention = `<@${m.id}> `;
      if (chunk.length + mention.length > 1900) { chunks.push(chunk.trim()); chunk = ''; }
      chunk += mention;
    }
    if (chunk.trim()) chunks.push(chunk.trim());
    for (const c of chunks) await message.channel.send({ content: c });
    return;
  }

  // ─── PINGROLE ─────────────────────────────────────────────────────────────
  if (command === 'pingrole') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const roles = message.mentions.roles;
    if (roles.size === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne au moins un rôle.')] });
    const text = args.filter(a => !a.startsWith('<@&')).join(' ') || 'Attention !';
    const ping = [...roles.values()].map(r => `<@&${r.id}>`).join(' ');
    await message.delete().catch(() => {});
    return message.channel.send({ content: `${ping}\n${text}`, allowedMentions: { roles: [...roles.keys()] } });
  }

  // ─── ANALYSE ──────────────────────────────────────────────────────────────
  if (command === 'analyse') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const role = message.mentions.roles.first();
    if (!role) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.\nUsage : `-analyse @Rôle`')] });
    await message.guild.members.fetch();
    const members = role.members;
    if (members.size === 0) return message.channel.send({ embeds: [embed('#ff0000', `Aucun membre n'a le rôle ${role.name}.`)] });
    const chunks = [];
    let desc = '';
    for (const [, m] of members) {
      const line = `• **${m.user.username}** (<@${m.id}>) — \`${m.id}\`\n`;
      if (desc.length + line.length > 3900) { chunks.push(desc); desc = ''; }
      desc += line;
    }
    if (desc) chunks.push(desc);
    for (let i = 0; i < chunks.length; i++) {
      await message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000')
        .setTitle(i === 0 ? `Analyse du rôle ${role.name} — ${members.size} membre(s)` : `Suite (${i + 1})`)
        .setDescription(chunks[i]).setTimestamp()] });
    }
    return;
  }

  // ─── GREET ────────────────────────────────────────────────────────────────
  if (command === 'greet') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub = args[0]?.toLowerCase();

    if (sub === 'channel') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      configData.greetChannel = ch.id;
      saveConfig();
      return message.channel.send({ embeds: [embed('#00ff00', `Salon d'arrivée défini sur <#${ch.id}>.`)] });
    }
    if (sub === 'message') {
      const msg = args.slice(1).join(' ');
      if (!msg) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un message. Variables : `{user}`, `{username}`, `{server}`, `{count}`')] });
      configData.greetMessage = msg;
      saveConfig();
      return message.channel.send({ embeds: [embed('#00ff00', `Message d'arrivée défini.`)] });
    }
    if (sub === 'off') {
      configData.greetChannel = null; configData.greetMessage = null;
      saveConfig();
      return message.channel.send({ embeds: [embed('#ff0000', 'Greet désactivé.')] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}greet channel #salon\` | \`${prefix}greet message <texte>\` | \`${prefix}greet off\``)] });
  }

  // ─── LEAVE ────────────────────────────────────────────────────────────────
  if (command === 'leave') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub = args[0]?.toLowerCase();
    if (sub === 'channel') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      configData.leaveChannel = ch.id;
      saveConfig();
      return message.channel.send({ embeds: [embed('#00ff00', `Salon de départ défini sur <#${ch.id}>.`)] });
    }
    if (sub === 'message') {
      const msg = args.slice(1).join(' ');
      if (!msg) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un message.')] });
      configData.leaveMessage = msg;
      saveConfig();
      return message.channel.send({ embeds: [embed('#00ff00', 'Message de départ défini.')] });
    }
    if (sub === 'off') {
      configData.leaveChannel = null; configData.leaveMessage = null;
      saveConfig();
      return message.channel.send({ embeds: [embed('#ff0000', 'Leave désactivé.')] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}leave channel #salon\` | \`${prefix}leave message <texte>\` | \`${prefix}leave off\``)] });
  }

  // ─── WELCOME ──────────────────────────────────────────────────────────────
  if (command === 'welcome') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub = args[0]?.toLowerCase();
    if (sub === 'channel') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      configData.welcomeChannel = ch.id;
      saveConfig();
      return message.channel.send({ embeds: [embed('#00ff00', `Salon welcome défini sur <#${ch.id}>.`)] });
    }
    if (sub === 'message') {
      const msg = args.slice(1).join(' ');
      if (!msg) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un message embed.')] });
      configData.welcomeMessage = msg;
      saveConfig();
      return message.channel.send({ embeds: [embed('#00ff00', 'Message welcome (embed) défini.')] });
    }
    if (sub === 'off') {
      configData.welcomeChannel = null; configData.welcomeMessage = null;
      saveConfig();
      return message.channel.send({ embeds: [embed('#ff0000', 'Welcome désactivé.')] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}welcome channel #salon\` | \`${prefix}welcome message <texte>\` | \`${prefix}welcome off\``)] });
  }

  // ─── SOUTIEN ──────────────────────────────────────────────────────────────
  if (command === 'soutien') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const role = message.mentions.roles.first();
    if (!role) {
      if (args[0] === 'off') {
        configData.soutienRole = null;
        saveConfig();
        return message.channel.send({ embeds: [embed('#ff0000', 'Rôle soutien désactivé.')] });
      }
      return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.\nUsage : `-soutien @Rôle`')] });
    }
    configData.soutienRole = role.id;
    saveConfig();
    return message.channel.send({ embeds: [embed('#00ff00', `Rôle soutien défini sur ${role}.`)] });
  }

  // ─── BADWORD ──────────────────────────────────────────────────────────────
  if (command === 'badword') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub  = args[0]?.toLowerCase();
    const word = args[1]?.toLowerCase();

    if (sub === 'add') {
      if (!word) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un mot à ajouter.')] });
      if (badwordData.words.includes(word))
        return message.channel.send({ embeds: [embed('#ff0000', `\`${word}\` est déjà dans la liste.`)] });
      badwordData.words.push(word);
      saveBadword();
      return message.channel.send({ embeds: [embed('#00ff00', `Mot \`${word}\` ajouté à la liste des mots interdits.`)] });
    }
    if (sub === 'remove' || sub === 'rem') {
      if (!word) return message.channel.send({ embeds: [embed('#ff0000', 'Donne un mot à retirer.')] });
      const idx = badwordData.words.indexOf(word);
      if (idx === -1) return message.channel.send({ embeds: [embed('#ff0000', `\`${word}\` n'est pas dans la liste.`)] });
      badwordData.words.splice(idx, 1);
      saveBadword();
      return message.channel.send({ embeds: [embed('#00ff00', `Mot \`${word}\` retiré.`)] });
    }
    if (sub === 'list') {
      if (badwordData.words.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucun mot interdit.')] });
      return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setTitle('Mots interdits')
        .setDescription(badwordData.words.map((w, i) => `**${i + 1}.** \`${w}\``).join('\n')).setTimestamp()] });
    }
    if (sub === 'channel') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      if (badwordData.channels.includes(ch.id)) {
        badwordData.channels = badwordData.channels.filter(id => id !== ch.id);
        saveBadword();
        return message.channel.send({ embeds: [embed('#ff0000', `Anti-badword désactivé dans <#${ch.id}>.`)] });
      }
      badwordData.channels.push(ch.id);
      saveBadword();
      return message.channel.send({ embeds: [embed('#00ff00', `Anti-badword activé dans <#${ch.id}>.`)] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}badword add <mot>\` | \`${prefix}badword remove <mot>\` | \`${prefix}badword list\` | \`${prefix}badword channel #salon\``)] });
  }

  // ─── BL ───────────────────────────────────────────────────────────────────
  if (command === 'bl') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub    = args[0]?.toLowerCase();
    const userId = message.mentions.users.first()?.id || (args[1]?.match(/^\d{17,19}$/) ? args[1] : null);

    if (sub === 'add') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      const user = await client.users.fetch(userId).catch(() => null);
      if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
      if (blData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> est déjà dans la BL.`)] });
      const reason = args.slice(2).join(' ') || 'Aucune raison fournie.';
      blData.entries[userId] = { reason, by: message.author.id, date: new Date().toISOString() };
      saveBL();
      if (blData.logs) sendLog(blData.logs, new EmbedBuilder().setColor('#ff0000').setTitle('BL — Ajout')
        .addFields({ name: 'Membre', value: `<@${userId}>`, inline: true }, { name: 'Par', value: `<@${message.author.id}>`, inline: true }, { name: 'Raison', value: reason, inline: false })
        .setTimestamp(), message.guild);
      return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> a été ajouté à la BL. Raison : ${reason}`)] });
    }
    if (sub === 'remove' || sub === 'rem') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      if (!blData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la BL.`)] });
      delete blData.entries[userId];
      saveBL();
      return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été retiré de la BL.`)] });
    }
    if (sub === 'list') {
      const entries = Object.entries(blData.entries);
      if (entries.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'La BL est vide.')] });
      const desc = entries.map(([id, v]) => `• <@${id}> — ${v.reason}`).join('\n');
      return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ff0000').setTitle(`BL — ${entries.length} membre(s)`).setDescription(desc).setTimestamp()] });
    }
    if (sub === 'logs') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      blData.logs = ch.id; saveBL();
      return message.channel.send({ embeds: [embed('#00ff00', `Logs BL définis sur <#${ch.id}>.`)] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}bl add/remove/list/logs\``)] });
  }

  // ─── UNBL ─────────────────────────────────────────────────────────────────
  if (command === 'unbl') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const userId = message.mentions.users.first()?.id || args[0];
    if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    if (!blData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la BL.`)] });
    delete blData.entries[userId]; saveBL();
    return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été retiré de la BL.`)] });
  }

  // ─── NOBL ─────────────────────────────────────────────────────────────────
  if (command === 'nobl') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub    = args[0]?.toLowerCase();
    const userId = message.mentions.users.first()?.id || (args[1]?.match(/^\d{17,19}$/) ? args[1] : null);

    if (sub === 'add') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      const user = await client.users.fetch(userId).catch(() => null);
      if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
      if (noblData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> est déjà dans la NoBL.`)] });
      const reason = args.slice(2).join(' ') || 'Aucune raison fournie.';
      noblData.entries[userId] = { reason, by: message.author.id, date: new Date().toISOString() };
      saveNOBL();
      if (noblData.logs) sendLog(noblData.logs, new EmbedBuilder().setColor('#ff9900').setTitle('NoBL — Ajout')
        .addFields({ name: 'Membre', value: `<@${userId}>`, inline: true }, { name: 'Par', value: `<@${message.author.id}>`, inline: true }, { name: 'Raison', value: reason, inline: false })
        .setTimestamp(), message.guild);
      return message.channel.send({ embeds: [embed('#ff9900', `<@${userId}> a été ajouté à la NoBL. Raison : ${reason}`)] });
    }
    if (sub === 'remove' || sub === 'rem') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      if (!noblData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la NoBL.`)] });
      delete noblData.entries[userId]; saveNOBL();
      return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été retiré de la NoBL.`)] });
    }
    if (sub === 'list') {
      const entries = Object.entries(noblData.entries);
      if (entries.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'La NoBL est vide.')] });
      const desc = entries.map(([id, v]) => `• <@${id}> — ${v.reason}`).join('\n');
      return message.channel.send({ embeds: [new EmbedBuilder().setColor('#ff9900').setTitle(`NoBL — ${entries.length} membre(s)`).setDescription(desc).setTimestamp()] });
    }
    if (sub === 'logs') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      noblData.logs = ch.id; saveNOBL();
      return message.channel.send({ embeds: [embed('#00ff00', `Logs NoBL définis sur <#${ch.id}>.`)] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}nobl add/remove/list/logs\``)] });
  }

  // ─── UNNOBL ───────────────────────────────────────────────────────────────
  if (command === 'unnobl') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const userId = message.mentions.users.first()?.id || args[0];
    if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    if (!noblData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la NoBL.`)] });
    delete noblData.entries[userId]; saveNOBL();
    return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été retiré de la NoBL.`)] });
  }

  // ─── WET ──────────────────────────────────────────────────────────────────
  if (command === 'wet') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub    = args[0]?.toLowerCase();
    const userId = message.mentions.users.first()?.id || (args[1]?.match(/^\d{17,19}$/) ? args[1] : null);

    if (sub === 'add') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      const user = await client.users.fetch(userId).catch(() => null);
      if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
      if (wetData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> est déjà dans la liste Wet.`)] });
      const reason = args.slice(2).join(' ') || 'Aucune raison fournie.';
      wetData.entries[userId] = { reason, by: message.author.id, date: new Date().toISOString() };
      saveWET();
      if (wetData.logs) sendLog(wetData.logs, new EmbedBuilder().setColor('#3399ff').setTitle('Wet — Ajout')
        .addFields({ name: 'Membre', value: `<@${userId}>`, inline: true }, { name: 'Par', value: `<@${message.author.id}>`, inline: true }, { name: 'Raison', value: reason, inline: false })
        .setTimestamp(), message.guild);
      return message.channel.send({ embeds: [embed('#3399ff', `<@${userId}> a été ajouté à la liste Wet. Raison : ${reason}`)] });
    }
    if (sub === 'remove' || sub === 'rem') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      if (!wetData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la liste Wet.`)] });
      delete wetData.entries[userId]; saveWET();
      return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été retiré de la liste Wet.`)] });
    }
    if (sub === 'list') {
      const entries = Object.entries(wetData.entries);
      if (entries.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'La liste Wet est vide.')] });
      const desc = entries.map(([id, v]) => `• <@${id}> — ${v.reason}`).join('\n');
      return message.channel.send({ embeds: [new EmbedBuilder().setColor('#3399ff').setTitle(`Wet — ${entries.length} membre(s)`).setDescription(desc).setTimestamp()] });
    }
    if (sub === 'logs') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
      wetData.logs = ch.id; saveWET();
      return message.channel.send({ embeds: [embed('#00ff00', `Logs Wet définis sur <#${ch.id}>.`)] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}wet add/remove/list/logs\``)] });
  }

  // ─── UNWET ────────────────────────────────────────────────────────────────
  if (command === 'unwet') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const userId = message.mentions.users.first()?.id || args[0];
    if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    if (!wetData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la liste Wet.`)] });
    delete wetData.entries[userId]; saveWET();
    return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été retiré de la liste Wet.`)] });
  }

  // ─── WL ───────────────────────────────────────────────────────────────────
  if (command === 'wl') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const sub    = args[0]?.toLowerCase();
    const userId = message.mentions.users.first()?.id || (args[1]?.match(/^\d{17,19}$/) ? args[1] : null);

    if (sub === 'add') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      const user = await client.users.fetch(userId).catch(() => null);
      if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
      if (wlData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> est déjà dans la WL.`)] });
      const reason = args.slice(2).join(' ') || 'Aucune raison fournie.';
      wlData.entries[userId] = { reason, by: message.author.id, date: new Date().toISOString() };
      saveWL();
      return message.channel.send({ embeds: [embed('#00ff00', `<@${userId}> a été ajouté à la WL.`)] });
    }
    if (sub === 'remove' || sub === 'rem') {
      if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
      if (!wlData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la WL.`)] });
      delete wlData.entries[userId]; saveWL();
      return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> a été retiré de la WL.`)] });
    }
    if (sub === 'list') {
      const entries = Object.entries(wlData.entries);
      if (entries.length === 0) return message.channel.send({ embeds: [embed('#ff0000', 'La WL est vide.')] });
      const desc = entries.map(([id, v]) => `• <@${id}> — ${v.reason}`).join('\n');
      return message.channel.send({ embeds: [new EmbedBuilder().setColor('#00ff00').setTitle(`WL — ${entries.length} membre(s)`).setDescription(desc).setTimestamp()] });
    }
    return message.channel.send({ embeds: [embed('#ff0000', `Usage : \`${prefix}wl add/remove/list\``)] });
  }

  // ─── UNWL ─────────────────────────────────────────────────────────────────
  if (command === 'unwl') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const userId = message.mentions.users.first()?.id || args[0];
    if (!userId) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    if (!wlData.entries[userId]) return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> n'est pas dans la WL.`)] });
    delete wlData.entries[userId]; saveWL();
    return message.channel.send({ embeds: [embed('#ff0000', `<@${userId}> a été retiré de la WL.`)] });
  }

  // ─── ANTIEVERY ────────────────────────────────────────────────────────────
  if (command === 'antievery') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first();
    if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
    if (antiEveryChannels.has(ch.id))
      return message.channel.send({ embeds: [embed('#ff0000', `<#${ch.id}> est déjà autorisé.`)] });
    antiEveryChannels.add(ch.id); saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `@everyone/@here autorisé dans <#${ch.id}>.`)] });
  }

  if (command === 'unantievery') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first();
    if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
    if (!antiEveryChannels.has(ch.id))
      return message.channel.send({ embeds: [embed('#ff0000', `<#${ch.id}> n'est pas dans la liste.`)] });
    antiEveryChannels.delete(ch.id); saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Anti-everyone désactivé dans <#${ch.id}>.`)] });
  }

  // ─── NODERANK ─────────────────────────────────────────────────────────────
  if (command === 'noderank') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const role = message.mentions.roles.first();
    if (!role) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.')] });
    if (nodeRankRoles.has(role.id)) return message.channel.send({ embeds: [embed('#ff0000', `<@&${role.id}> est déjà protégé.`)] });
    nodeRankRoles.add(role.id); saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Le rôle <@&${role.id}> est maintenant protégé contre le derank.`)] });
  }

  if (command === 'remnoderank') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const role = message.mentions.roles.first();
    if (!role) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.')] });
    if (!nodeRankRoles.has(role.id)) return message.channel.send({ embeds: [embed('#ff0000', `<@&${role.id}> n'est pas dans la liste noderank.`)] });
    nodeRankRoles.delete(role.id); saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Protection retirée pour <@&${role.id}>.`)] });
  }

  if (command === 'noderanklist') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (nodeRankRoles.size === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucun rôle protégé.')] });
    const list = [...nodeRankRoles].map((id, i) => `**${i + 1}.** <@&${id}>`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setTitle(`Rôles protégés — ${nodeRankRoles.size}`).setDescription(list).setTimestamp()] });
  }

  // ─── DERANK ───────────────────────────────────────────────────────────────
  if (command === 'derank') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const member = message.mentions.members.first();
    if (!member) return;
    if (getRank(member.id) >= getRank(message.author.id))
      return message.channel.send({ embeds: [embed('#ff0000', 'Tu ne peux pas derank quelqu\'un de rang supérieur ou égal.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageRoles)) return;
    const rolesAvant   = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.name).join(', ') || 'Aucun';
    const rolesToKeep  = member.roles.cache.filter(r => r.id !== message.guild.id && nodeRankRoles.has(r.id)).map(r => r.id);
    try { await member.roles.set(rolesToKeep); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Impossible de retirer les rôles : ${err.message}`)] }); }
    const rolesConserves = rolesToKeep.length > 0 ? rolesToKeep.map(id => `<@&${id}>`).join(', ') : 'Aucun';
    sendLog(logs.mod, new EmbedBuilder().setColor('#000000').setTitle('Derank')
      .addFields(
        { name: 'Membre',                   value: `<@${member.id}> (${member.user.username})`, inline: true },
        { name: 'Par',                      value: `<@${message.author.id}>`,                   inline: true },
        { name: 'Rôles retirés',            value: rolesAvant,                                   inline: false },
        { name: 'Rôles conservés (noderank)',value: rolesConserves,                               inline: false }
      ).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `Les rôles de ${member.user.username} ont été retirés.${rolesToKeep.length > 0 ? `\nConservés : ${rolesConserves}` : ''}`)] });
  }

  // ─── LIMITROLE ────────────────────────────────────────────────────────────
  if (command === 'limitrole') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const role  = message.mentions.roles.first();
    const limit = parseInt(args[1]);
    if (!role) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.\nUsage : `-limitrole @Rôle 10`')] });
    if (isNaN(limit) || limit < 1) return message.channel.send({ embeds: [embed('#ff0000', 'Indique un nombre valide.')] });
    if (!roleLimits[role.id]) roleLimits[role.id] = { limit, members: [] };
    else roleLimits[role.id].limit = limit;
    saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Limite du rôle ${role} définie à **${limit}** membres.`)] });
  }

  if (command === 'unlimitrole') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const role = message.mentions.roles.first();
    if (!role) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un rôle.')] });
    if (!roleLimits[role.id]) return message.channel.send({ embeds: [embed('#ff0000', `Aucune limite sur ${role}.`)] });
    delete roleLimits[role.id]; saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Limite du rôle ${role} supprimée.`)] });
  }

  if (command === 'limitrolelog') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first();
    if (!ch) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon.')] });
    roleLimits.logsChannel = ch.id; saveCore();
    return message.channel.send({ embeds: [embed('#00ff00', `Logs limitrole définis sur ${ch}.`)] });
  }

  // ─── LOG CHANNELS (commandes courtes) ─────────────────────────────────────
  if (command === 'ownerlog')  { if (!isSys && !isSysPlus) { logUnauth(message, command); return; } const ch = message.mentions.channels.first(); if (!ch) return; logs.owner = ch.id; saveCore(); return message.channel.send({ embeds: [embed('#000000', `Ownerlog → <#${ch.id}>.`)] }); }
  if (command === 'syslog')    { if (!isSys && !isSysPlus) { logUnauth(message, command); return; } const ch = message.mentions.channels.first(); if (!ch) return; logs.sys   = ch.id; saveCore(); return message.channel.send({ embeds: [embed('#000000', `Syslog → <#${ch.id}>.`)] }); }
  if (command === 'clearlog')  { if (!isSys && !isSysPlus) { logUnauth(message, command); return; } const ch = message.mentions.channels.first(); if (!ch) return; logs.clear = ch.id; saveCore(); return message.channel.send({ embeds: [embed('#000000', `Clearlog → <#${ch.id}>.`)] }); }
  if (command === 'renewlog')  { if (!isSys && !isSysPlus) { logUnauth(message, command); return; } const ch = message.mentions.channels.first(); if (!ch) return; logs.renew = ch.id; saveCore(); return message.channel.send({ embeds: [embed('#000000', `Renewlog → <#${ch.id}>.`)] }); }
  if (command === 'modlog')    { if (!isSys && !isSysPlus) { logUnauth(message, command); return; } const ch = message.mentions.channels.first(); if (!ch) return; logs.mod   = ch.id; saveCore(); return message.channel.send({ embeds: [embed('#000000', `Modlog → <#${ch.id}>.`)] }); }
  if (command === 'suggestlog'){ if (!isSys && !isSysPlus) { logUnauth(message, command); return; } const ch = message.mentions.channels.first(); if (!ch) return; logs.suggest = ch.id; saveCore(); return message.channel.send({ embeds: [embed('#000000', `Suggestlog → <#${ch.id}>.`)] }); }

  // ─── RENEW ────────────────────────────────────────────────────────────────
  if (command === 'renew') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    const ancienNom      = message.channel.name;
    const ancienId       = message.channel.id;
    const position       = message.channel.position;
    const affectedLogKeys = Object.keys(logs).filter(k => logs[k] === ancienId);
    const wasAntiEvery   = antiEveryChannels.has(ancienId);
    let cloned;
    try { cloned = await message.channel.clone(); await cloned.setPosition(position).catch(() => {}); await message.channel.delete(); } catch { return; }
    for (const key of affectedLogKeys) logs[key] = cloned.id;
    if (wasAntiEvery) { antiEveryChannels.delete(ancienId); antiEveryChannels.add(cloned.id); }
    saveCore();
    if (logs.renew && logs.renew !== ancienId) {
      sendLog(logs.renew, new EmbedBuilder().setColor('#000000').setTitle('Renew')
        .addFields(
          { name: 'Salon',   value: `#${ancienNom} (ID: ${ancienId})`, inline: true },
          { name: 'Nouveau', value: `<#${cloned.id}>`,                  inline: true },
          { name: 'Par',     value: `<@${message.author.id}>`,           inline: false }
        ).setTimestamp(), cloned.guild);
    }
    cloned.send({ embeds: [embed('#000000', 'Salon renew.')] });
  }

  // ─── NUKE ─────────────────────────────────────────────────────────────────
  if (command === 'nuke') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`nuke_confirm_${message.channel.id}_${message.author.id}`).setLabel('Confirmer').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`nuke_cancel_${message.channel.id}_${message.author.id}`).setLabel('Annuler').setStyle(ButtonStyle.Secondary)
    );
    return message.channel.send({
      embeds: [new EmbedBuilder().setColor('#ff0000').setTitle('Nuke — Confirmation')
        .setDescription(`Tu es sur le point de **supprimer et recréer** <#${message.channel.id}>.\nToute l\'historique sera perdue.`)],
      components: [row]
    });
  }

  // ─── SYSPLUS ──────────────────────────────────────────────────────────────
  if (command === 'sysplus') {
    if (!isOwnerPrincipal) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || args[0];
    if (!targetId || !/^\d{17,19}$/.test(targetId)) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
    if (sysPlusUsers.has(user.id)) return message.channel.send({ embeds: [embed('#ff0000', `<@${user.id}> est déjà SYS+.`)] });
    sysPlusUsers.add(user.id); sysUsers.add(user.id); saveCore();
    sendLog(logs.sys, new EmbedBuilder().setColor('#000000').setTitle('SYS+ ajouté').setDescription(`<@${message.author.id}> a donné **SYS+** à <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${user.username} est maintenant SYS+.`)] });
  }

  if (command === 'unsysplus') {
    if (!isOwnerPrincipal) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || args[0];
    if (!targetId || !/^\d{17,19}$/.test(targetId)) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
    if (user.id === process.env.OWNER_ID) return message.channel.send({ embeds: [embed('#ff0000', 'Impossible de retirer SYS+ au owner principal.')] });
    if (!sysPlusUsers.has(user.id)) return message.channel.send({ embeds: [embed('#ff0000', `<@${user.id}> n'est pas SYS+.`)] });
    sysPlusUsers.delete(user.id); sysUsers.delete(user.id); saveCore();
    sendLog(logs.sys, new EmbedBuilder().setColor('#000000').setTitle('SYS+ retiré').setDescription(`<@${message.author.id}> a retiré **SYS+** à <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${user.username} n'est plus SYS+.`)] });
  }

  if (command === 'syspluslist') {
    if (!isSysPlus) { logUnauth(message, command); return; }
    if (sysPlusUsers.size === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucun SYS+ enregistré.')] });
    const list = [...sysPlusUsers].map((id, i) => `**${i + 1}.** <@${id}> (${id})`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setTitle(`SYS+ — ${sysPlusUsers.size} membre(s)`).setDescription(list).setTimestamp()] });
  }

  // ─── SYS ──────────────────────────────────────────────────────────────────
  if (command === 'sys') {
    if (!isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || args[0];
    if (!targetId || !/^\d{17,19}$/.test(targetId)) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
    if (sysUsers.has(user.id)) return message.channel.send({ embeds: [embed('#ff0000', `<@${user.id}> est déjà SYS.`)] });
    sysUsers.add(user.id); saveCore();
    sendLog(logs.sys, new EmbedBuilder().setColor('#000000').setTitle('SYS ajouté').setDescription(`<@${message.author.id}> a donné **SYS** à <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${user.username} est maintenant SYS.`)] });
  }

  if (command === 'unsys') {
    if (!isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || args[0];
    if (!targetId || !/^\d{17,19}$/.test(targetId)) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
    if (user.id === process.env.OWNER_ID) return message.channel.send({ embeds: [embed('#ff0000', 'Impossible de retirer SYS au owner principal.')] });
    if (sysPlusUsers.has(user.id) && !isOwnerPrincipal) return message.channel.send({ embeds: [embed('#ff0000', 'Tu ne peux pas retirer SYS à un SYS+.')] });
    sysUsers.delete(user.id); saveCore();
    sendLog(logs.sys, new EmbedBuilder().setColor('#000000').setTitle('SYS retiré').setDescription(`<@${message.author.id}> a retiré **SYS** à <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${user.username} n'est plus SYS.`)] });
  }

  if (command === 'syslist') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (sysUsers.size === 0) return message.channel.send({ embeds: [embed('#ff0000', 'Aucun SYS enregistré.')] });
    const list = [...sysUsers].map((id, i) => `**${i + 1}.** <@${id}> (${id})`).join('\n');
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setTitle(`SYS — ${sysUsers.size} membre(s)`).setDescription(list).setTimestamp()] });
  }

  // ─── OWNER / UNOWNER ──────────────────────────────────────────────────────
  if (command === 'owner') {
    if (!isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || args[0];
    if (!targetId || !/^\d{17,19}$/.test(targetId)) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
    if (ownerUsers.has(user.id)) return message.channel.send({ embeds: [embed('#ff0000', `<@${user.id}> est déjà OWNER.`)] });
    ownerUsers.add(user.id); saveCore();
    sendLog(logs.owner, new EmbedBuilder().setColor('#000000').setTitle('OWNER ajouté').setDescription(`<@${message.author.id}> a donné **OWNER** à <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${user.username} est maintenant OWNER.`)] });
  }

  if (command === 'unowner') {
    if (!isSysPlus) { logUnauth(message, command); return; }
    const targetId = message.mentions.users.first()?.id || args[0];
    if (!targetId || !/^\d{17,19}$/.test(targetId)) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre ou donne son ID.')] });
    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) return message.channel.send({ embeds: [embed('#ff0000', 'Utilisateur introuvable.')] });
    if (user.id === process.env.OWNER_ID) return message.channel.send({ embeds: [embed('#ff0000', 'Impossible de retirer OWNER au owner principal.')] });
    ownerUsers.delete(user.id); saveCore();
    sendLog(logs.owner, new EmbedBuilder().setColor('#000000').setTitle('OWNER retiré').setDescription(`<@${message.author.id}> a retiré **OWNER** à <@${user.id}>.`).setTimestamp(), message.guild);
    return message.channel.send({ embeds: [embed('#000000', `${user.username} n'est plus OWNER.`)] });
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ── COMMANDES VOCALES ────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════

  // ─── JOIN ─────────────────────────────────────────────────────────────────
  if (command === 'join') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const target = message.mentions.members.first();
    if (!target) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    const vc = target.voice?.channel;
    if (!vc) return message.channel.send({ embeds: [embed('#ff0000', `<@${target.id}> n'est pas dans un salon vocal.`)] });
    return message.channel.send({ embeds: [embed('#000000', `<@${target.id}> est dans **${vc.name}** (<#${vc.id}>).`)] });
  }

  // ─── FIND ─────────────────────────────────────────────────────────────────
  if (command === 'find') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const target = message.mentions.members.first();
    if (!target) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    const vc = target.voice?.channel;
    if (!vc) return message.channel.send({ embeds: [embed('#ff0000', `<@${target.id}> n'est pas dans un vocal.`)] });
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setDescription(`<@${target.id}> est dans **${vc.name}** (<#${vc.id}>).`)
      .addFields({ name: 'Membres présents', value: `${vc.members.size}`, inline: true }).setTimestamp()] });
  }

  // ─── VCINFO ───────────────────────────────────────────────────────────────
  if (command === 'vcinfo') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first() || message.member.voice?.channel;
    if (!ch || !ch.isVoiceBased()) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon vocal ou rejoint-en un.')] });
    const members = [...ch.members.values()].map(m => `• <@${m.id}>`).join('\n') || 'Aucun';
    return message.channel.send({ embeds: [new EmbedBuilder().setColor('#000000').setTitle(`🎙️ ${ch.name}`)
      .addFields(
        { name: 'Membres',      value: `${ch.members.size}`, inline: true },
        { name: 'Limite',       value: ch.userLimit ? `${ch.userLimit}` : 'Aucune', inline: true },
        { name: 'Bitrate',      value: `${ch.bitrate / 1000}kbps`, inline: true },
        { name: 'Participants', value: members, inline: false }
      ).setTimestamp()] });
  }

  // ─── MV (déplacer un membre) ───────────────────────────────────────────────
  if (command === 'mv') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.MoveMembers)) return;
    const target  = message.mentions.members.first();
    const channel = message.mentions.channels.first();
    if (!target || !channel) return message.channel.send({ embeds: [embed('#ff0000', 'Usage : `-mv @membre #vocal`')] });
    if (!channel.isVoiceBased()) return message.channel.send({ embeds: [embed('#ff0000', 'Ce salon n\'est pas un salon vocal.')] });
    if (!target.voice?.channel) return message.channel.send({ embeds: [embed('#ff0000', `<@${target.id}> n'est pas dans un vocal.`)] });
    try { await target.voice.setChannel(channel); } catch (err) { return message.channel.send({ embeds: [embed('#ff0000', `Erreur : ${err.message}`)] }); }
    return message.channel.send({ embeds: [embed('#00ff00', `<@${target.id}> déplacé dans **${channel.name}**.`)] });
  }

  // ─── VMALL (déplacer tout un vocal vers un autre) ─────────────────────────
  if (command === 'vmall') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.MoveMembers)) return;
    const channels = [...message.mentions.channels.values()].filter(c => c.isVoiceBased());
    if (channels.length < 2) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne 2 salons vocaux : source et destination.\nUsage : `-vmall #source #destination`')] });
    const [source, dest] = channels;
    let count = 0;
    for (const [, m] of source.members) {
      await m.voice.setChannel(dest).catch(() => {});
      count++;
    }
    return message.channel.send({ embeds: [embed('#00ff00', `**${count}** membre(s) déplacé(s) de **${source.name}** vers **${dest.name}**.`)] });
  }

  // ─── VLOCK / VUNLOCK ──────────────────────────────────────────────────────
  if (command === 'vlock') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first() || message.member.voice?.channel;
    if (!ch || !ch.isVoiceBased()) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon vocal ou rejoins-en un.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await ch.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: false }).catch(() => {});
    return message.channel.send({ embeds: [embed('#000000', `Vocal **${ch.name}** verrouillé.`)] });
  }

  if (command === 'vunlock') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first() || message.member.voice?.channel;
    if (!ch || !ch.isVoiceBased()) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon vocal ou rejoins-en un.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    await ch.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: true }).catch(() => {});
    return message.channel.send({ embeds: [embed('#000000', `Vocal **${ch.name}** déverrouillé.`)] });
  }

  // ─── PV (rendre vocal privé) ───────────────────────────────────────────────
  if (command === 'pv') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    const ch = message.mentions.channels.first() || message.member.voice?.channel;
    if (!ch || !ch.isVoiceBased()) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un salon vocal ou rejoins-en un.')] });
    if (!await checkBotPermission(message, PermissionsBitField.Flags.ManageChannels)) return;
    const sub = args[0]?.toLowerCase();
    if (sub === 'off') {
      await ch.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: true, Connect: true }).catch(() => {});
      return message.channel.send({ embeds: [embed('#000000', `Vocal **${ch.name}** rendu public.`)] });
    }
    await ch.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: false, Connect: false }).catch(() => {});
    return message.channel.send({ embeds: [embed('#000000', `Vocal **${ch.name}** rendu privé.`)] });
  }

  // ─── WAKEUP (déplacer quelqu'un plusieurs fois) ────────────────────────────
  if (command === 'wakeup') {
    if (!isSys && !isSysPlus) { logUnauth(message, command); return; }
    if (!await checkBotPermission(message, PermissionsBitField.Flags.MoveMembers)) return;
    const target = message.mentions.members.first();
    if (!target) return message.channel.send({ embeds: [embed('#ff0000', 'Mentionne un membre.')] });
    if (!target.voice?.channel) return message.channel.send({ embeds: [embed('#ff0000', `<@${target.id}> n'est pas dans un vocal.`)] });
    const originalChannel = target.voice.channel;
    const times = Math.min(parseInt(args[1]) || 3, 5);
    for (let i = 0; i < times; i++) {
      const vcs = message.guild.channels.cache.filter(c => c.isVoiceBased() && c.id !== originalChannel.id);
      const randomVC = vcs.random();
      if (randomVC) await target.voice.setChannel(randomVC).catch(() => {});
      await new Promise(r => setTimeout(r, 600));
      await target.voice.setChannel(originalChannel).catch(() => {});
      await new Promise(r => setTimeout(r, 600));
    }
    return message.channel.send({ embeds: [embed('#000000', `<@${target.id}> a été réveillé **${times} fois**.`)] });
  }

});

// ─── INTERACTIONS (Boutons & Modals) ─────────────────────────────────────────

client.on('interactionCreate', async (interaction) => {

  // ── MODAL : suggest ────────────────────────────────────────────────────────
  if (interaction.isModalSubmit() && interaction.customId === 'suggest_modal') {
    const text = interaction.fields.getTextInputValue('suggest_input');
    const suggestChannelId = logs.suggest;
    if (!suggestChannelId) return interaction.reply({ content: 'Aucun salon de suggestions configuré. Un SYS doit faire `-suggestlog #salon`.', ephemeral: true });
    const ch = interaction.guild.channels.cache.get(suggestChannelId);
    if (!ch) return interaction.reply({ content: 'Salon introuvable.', ephemeral: true });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`suggest_accept_${interaction.user.id}`).setLabel('✅ Accepter').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`suggest_refuse_${interaction.user.id}`).setLabel('❌ Refuser').setStyle(ButtonStyle.Danger)
    );
    const bannerPath = './banner_riped.png';
    const hasBanner  = fs.existsSync(bannerPath);
    const emb = new EmbedBuilder().setColor('#000000').setTitle('💡 Nouvelle suggestion').setDescription(text)
      .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
      .addFields({ name: 'Proposé par', value: `<@${interaction.user.id}>`, inline: true }).setTimestamp();
    if (hasBanner) emb.setImage('attachment://banner_riped.png');
    const msgPayload = { embeds: [emb], components: [row] };
    if (hasBanner) msgPayload.files = [{ attachment: bannerPath, name: 'banner_riped.png' }];
    await interaction.deferReply({ ephemeral: true });
    try {
      const msg = await ch.send(msgPayload);
      await msg.react('✅').catch(() => {}); await msg.react('❌').catch(() => {});
      const pingText = SUGGEST_PING_ROLES.map(id => `<@&${id}>`).join(' ');
      await ch.send({ content: `${pingText}\n> 💡 Nouvelle suggestion — **${SUGGEST_MIN_VOTES} votes ✅** minimum.`, allowedMentions: { roles: SUGGEST_PING_ROLES } }).catch(() => {});
      return interaction.editReply({ content: '💡 Ta suggestion a bien été envoyée !' });
    } catch (err) {
      return interaction.editReply({ content: `❌ Erreur : ${err.message}` });
    }
  }

  // ── MODAL : embed2 ─────────────────────────────────────────────────────────
  if (interaction.isModalSubmit() && interaction.customId === 'embed2_modal') {
    const title  = interaction.fields.getTextInputValue('embed2_title');
    const desc   = interaction.fields.getTextInputValue('embed2_desc');
    const color  = interaction.fields.getTextInputValue('embed2_color') || '#000000';
    const footer = interaction.fields.getTextInputValue('embed2_footer');
    try {
      const emb = new EmbedBuilder().setColor(color).setDescription(desc).setTimestamp();
      if (title)  emb.setTitle(title);
      if (footer) emb.setFooter({ text: footer });
      await interaction.channel.send({ embeds: [emb] });
      return interaction.reply({ content: '✅ Embed envoyé.', ephemeral: true });
    } catch (err) {
      return interaction.reply({ content: `❌ Erreur : ${err.message}`, ephemeral: true });
    }
  }

  if (!interaction.isButton()) return;

  const isSysPlus = sysPlusUsers.has(interaction.user.id);
  const isSys     = sysUsers.has(interaction.user.id);
  const isOwner   = ownerUsers.has(interaction.user.id);

  // ── BOUTON : suggest_open ─────────────────────────────────────────────────
  if (interaction.customId === 'suggest_open') {
    const modal = new ModalBuilder().setCustomId('suggest_modal').setTitle('Nouvelle suggestion');
    const input = new TextInputBuilder().setCustomId('suggest_input').setLabel('Ta suggestion')
      .setStyle(TextInputStyle.Paragraph).setPlaceholder('Décris ta suggestion ici...').setMinLength(10).setMaxLength(1000).setRequired(true);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }

  // ── BOUTON : embed2_open ──────────────────────────────────────────────────
  if (interaction.customId === 'embed2_open') {
    const modal = new ModalBuilder().setCustomId('embed2_modal').setTitle('Créer un embed');
    const title  = new TextInputBuilder().setCustomId('embed2_title').setLabel('Titre (optionnel)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(256);
    const desc   = new TextInputBuilder().setCustomId('embed2_desc').setLabel('Description').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000);
    const color  = new TextInputBuilder().setCustomId('embed2_color').setLabel('Couleur hex (ex: #ff0000)').setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder('#000000');
    const footer = new TextInputBuilder().setCustomId('embed2_footer').setLabel('Footer (optionnel)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(2048);
    modal.addComponents(
      new ActionRowBuilder().addComponents(title),
      new ActionRowBuilder().addComponents(desc),
      new ActionRowBuilder().addComponents(color),
      new ActionRowBuilder().addComponents(footer)
    );
    return interaction.showModal(modal);
  }

  // ── BOUTON : suggest_accept / refuse ──────────────────────────────────────
  if (interaction.customId.startsWith('suggest_accept_') || interaction.customId.startsWith('suggest_refuse_')) {
    if (!isSys && !isSysPlus) return interaction.reply({ content: 'Seuls les SYS peuvent accepter/refuser.', ephemeral: true });
    const yesReaction = interaction.message.reactions.cache.get('✅');
    const yesCount    = yesReaction ? yesReaction.count - 1 : 0;
    if (yesCount < SUGGEST_MIN_VOTES)
      return interaction.reply({ content: `❌ Pas encore **${SUGGEST_MIN_VOTES} votes ✅** (actuellement **${yesCount}/${SUGGEST_MIN_VOTES}**).`, ephemeral: true });
    const accepted     = interaction.customId.startsWith('suggest_accept_');
    const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
      .setColor(accepted ? '#00ff00' : '#ff0000')
      .setFooter({ text: `${accepted ? '✅ Acceptée' : '❌ Refusée'} par ${interaction.user.username} • ${yesCount} vote(s) ✅` });
    return interaction.update({ embeds: [updatedEmbed], components: [] });
  }

  // ── BOUTONS : panel sécurité ───────────────────────────────────────────────
  const panelButtons = ['toggle_antibot','toggle_antichannel','toggle_antilink','toggle_antievery_allow','toggle_antievery_enforce','toggle_antirank','toggle_antirole','toggle_blrank'];
  if (panelButtons.includes(interaction.customId)) {
    if (!isSys && !isSysPlus && !isOwner) return interaction.reply({ content: 'Permission refusée.', ephemeral: true });
    const ch = interaction.channel;
    if (!ch?.isTextBased()) return interaction.reply({ content: 'Salon invalide.', ephemeral: true });

    if (interaction.customId === 'toggle_antibot') {
      antibotEnabled = !antibotEnabled; saveCore();
      return interaction.reply({ content: `Antibot : **${antibotEnabled ? 'activé' : 'désactivé'}**.`, ephemeral: true });
    }
    const toggleMap = {
      toggle_antichannel:       [antiChannelChannels, 'AntiChannel'],
      toggle_antilink:          [antiLinkChannels,    'AntiLink'],
      toggle_antievery_allow:   [antiEveryChannels,   '@Everyone autorisé'],
      toggle_antirank:          [antiRankChannels,    'AntiRank'],
      toggle_antirole:          [antiRoleChannels,    'AntiRole'],
      toggle_blrank:            [blackRankChannels,   'BLRank'],
    };
    if (interaction.customId === 'toggle_antievery_enforce') {
      antiEveryEnforced = !antiEveryEnforced; saveCore();
      return interaction.reply({ content: `AntiEveryone hors salon : **${antiEveryEnforced ? 'activé' : 'désactivé'}**.`, ephemeral: true });
    }
    const [set, label] = toggleMap[interaction.customId];
    if (set.has(ch.id)) { set.delete(ch.id); saveCore(); return interaction.reply({ content: `${label} désactivé dans <#${ch.id}>.`, ephemeral: true }); }
    set.add(ch.id); saveCore();
    return interaction.reply({ content: `${label} activé dans <#${ch.id}>.`, ephemeral: true });
  }

  // ── BOUTONS : nuke ────────────────────────────────────────────────────────
  if (interaction.customId.startsWith('nuke_')) {
    if (!isSys && !isSysPlus) return interaction.reply({ content: 'Seuls les SYS peuvent nuke.', ephemeral: true });
    const parts    = interaction.customId.split('_');
    const decision = parts[1];
    const channelId = parts[2];
    const authorId  = parts[3];
    if (decision === 'cancel') return interaction.update({ embeds: [embed('#555555', 'Nuke annulé.')], components: [] });
    if (decision === 'confirm') {
      const targetCh = interaction.guild.channels.cache.get(channelId);
      if (!targetCh) return interaction.update({ embeds: [embed('#ff0000', 'Salon introuvable.')], components: [] });
      await interaction.update({ embeds: [embed('#ff0000', 'Nuke en cours...')], components: [] });
      const ancienNom       = targetCh.name;
      const ancienId        = targetCh.id;
      const position        = targetCh.position;
      const affectedLogKeys = Object.keys(logs).filter(k => logs[k] === ancienId);
      const wasAntiEvery    = antiEveryChannels.has(ancienId);
      const cloned = await targetCh.clone().catch(() => null);
      if (!cloned) return;
      await cloned.setPosition(position).catch(() => {});
      await targetCh.delete().catch(() => {});
      for (const key of affectedLogKeys) logs[key] = cloned.id;
      if (wasAntiEvery) { antiEveryChannels.delete(ancienId); antiEveryChannels.add(cloned.id); }
      saveCore();
      if (logs.renew && logs.renew !== ancienId) {
        sendLog(logs.renew, new EmbedBuilder().setColor('#ff0000').setTitle('Nuke')
          .addFields(
            { name: 'Salon',   value: `#${ancienNom} (ID: ${ancienId})`, inline: true },
            { name: 'Nouveau', value: `<#${cloned.id}>`,                  inline: true },
            { name: 'Par',     value: `<@${authorId}>`,                   inline: false }
          ).setTimestamp(), cloned.guild);
      }
      cloned.send({ embeds: [embed('#ff0000', 'Salon nuked.')] });
    }
  }

});

client.login(process.env.TOKEN);