const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require('discord.js');

async function criarPainelAdmin(canal) {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🛡️ CENTRAL ADMINISTRATIVA')
    .setDescription(
      'Bem-vindo à central de gerenciamento!\n\n' +
      '📊 **Estatísticas:** informações do servidor.\n' +
      '🤖 **Comandos:** lista de funções do bot.\n' +
      '👥 **Membros:** quantidade de participantes.\n' +
      '🎫 **Atendimento:** gerenciamento de suporte.\n\n' +
      'Selecione uma opção abaixo.'
    )
    .setFooter({ text: 'Painel exclusivo da administração' })
    .setTimestamp();

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('admin_estatisticas')
      .setLabel('Estatísticas')
      .setEmoji('📊')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('admin_comandos')
      .setLabel('Comandos')
      .setEmoji('🤖')
      .setStyle(ButtonStyle.Secondary)
  );

  await canal.send({
    embeds: [embed],
    components: [botoes]
  });
}

async function atenderPainelAdmin(interaction) {
  if (!interaction.isButton()) return false;

  const botoes = [
    'admin_estatisticas',
    'admin_comandos'
  ];

  if (!botoes.includes(interaction.customId)) return false;

  if (!interaction.memberPermissions?.has(
    PermissionFlagsBits.Administrator
  )) {
    await interaction.reply({
      content: '⛔ Somente administradores podem acessar essa função.',
      ephemeral: true
    });
    return true;
  }

  if (interaction.customId === 'admin_estatisticas') {
    const guild = interaction.guild;

    const embed = new EmbedBuilder()
      .setColor(0x3498DB)
      .setTitle('📊 ESTATÍSTICAS DO SERVIDOR')
      .addFields(
        {
          name: '👥 Membros',
          value: `${guild.memberCount}`,
          inline: true
        },
        {
          name: '💬 Canais',
          value: `${guild.channels.cache.size}`,
          inline: true
        },
        {
          name: '🎭 Cargos',
          value: `${guild.roles.cache.size}`,
          inline: true
        }
      )
      .setTimestamp();

    await interaction.reply({
      embeds: [embed],
      ephemeral: true
    });

    return true;
  }

  if (interaction.customId === 'admin_comandos') {
    await interaction.reply({
      content:
        '**🤖 COMANDOS ADMINISTRATIVOS**\n\n' +
        '`!configurarservidor` — organizar servidor\n' +
        '`!painel` — painel da comunidade\n' +
        '`!paineltickets` — painel de tickets\n' +
        '`!painelcargos` — painel de cargos\n' +
        '`!anunciar mensagem` — publicar comunicado\n' +
        '`!limpar 10` — limpar mensagens\n' +
        '`!advertir @membro motivo` — advertência',
      ephemeral: true
    });

    return true;
  }

  return false;
}

module.exports = {
  criarPainelAdmin,
  atenderPainelAdmin
};
