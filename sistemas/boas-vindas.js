const { EmbedBuilder } = require('discord.js');

async function boasVindas(member) {
  const canal = member.guild.channels.cache.find(
    c => c.name === '👋・boas-vindas'
  );

  if (!canal) return;

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('👋 BEM-VINDO À COMUNIDADE!')
    .setDescription(
      `Olá, ${member}, seja muito bem-vindo!\n\n` +
      `Você é nosso membro número **${member.guild.memberCount}**.\n\n` +
      '📜 Leia as regras.\n' +
      '🎭 Escolha seus cargos.\n' +
      '💬 Participe da comunidade.\n\n' +
      'Esperamos que aproveite!'
    )
    .setThumbnail(member.user.displayAvatarURL())
    .setFooter({ text: member.guild.name })
    .setTimestamp();

  await canal.send({ embeds: [embed] });
}

module.exports = { boasVindas };
