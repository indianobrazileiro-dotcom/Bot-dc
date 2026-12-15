const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require('discord.js');

async function criarPainel(canal) {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🎮 CENTRAL DA COMUNIDADE')
    .setDescription(
      'Bem-vindo ao painel oficial!\n\n' +
      '🎫 Atendimento: abra um ticket para receber ajuda.\n' +
      '🎭 Cargos: escolha seus interesses.\n' +
      '📜 Regras: respeite todos os membros.\n' +
      '📢 Anúncios: acompanhe as novidades.'
    )
    .setThumbnail(canal.guild.iconURL({ size: 256 }))
    .setFooter({ text: canal.guild.name })
    .setTimestamp();

  await canal.send({ embeds: [embed] });
}

module.exports = { criarPainel };
