const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');

async function anunciar(message) {
  if (!message.guild) return false;

  if (!message.content.toLowerCase().startsWith('!anunciar ')) {
    return false;
  }

  if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
    await message.reply('Você não tem permissão para publicar anúncios.');
    return true;
  }

  const texto = message.content.slice('!anunciar'.length).trim();

  if (!texto) {
    await message.reply('Use: `!anunciar Sua mensagem aqui`');
    return true;
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📢 COMUNICADO OFICIAL')
    .setDescription(texto)
    .setThumbnail(message.guild.iconURL({ size: 256 }))
    .setFooter({ text: message.guild.name })
    .setTimestamp();

  await message.channel.send({ embeds: [embed] });
  await message.delete().catch(() => {});

  return true;
}

module.exports = { anunciar };
