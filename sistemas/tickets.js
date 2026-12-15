const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} = require('discord.js');

const CARGOS_EQUIPE = [
  'Administrador',
  'Moderador',
  'Equipe',
  'Suporte',
  'Staff'
];

async function criarPainelTickets(canal) {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🎫 CENTRAL DE ATENDIMENTO')
    .setDescription(
      'Precisa de ajuda? Nossa equipe está pronta para atender você!\n\n' +
      '🎫 Clique no botão abaixo para abrir um atendimento privado.\n' +
      '🔒 Somente você e a equipe poderão visualizar seu ticket.\n\n' +
      'Evite abrir vários atendimentos ao mesmo tempo.'
    )
    .setFooter({ text: 'Central de suporte da comunidade' })
    .setTimestamp();

  const botao = new ButtonBuilder()
    .setCustomId('abrir_ticket')
    .setLabel('Abrir atendimento')
    .setEmoji('🎫')
    .setStyle(ButtonStyle.Primary);

  await canal.send({
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(botao)
    ]
  });
}

async function atenderTicket(interaction) {
  if (!interaction.isButton()) return false;

  const guild = interaction.guild;
  if (!guild) return false;

  if (interaction.customId === 'abrir_ticket') {
    const existente = guild.channels.cache.find(
      canal => canal.name === `ticket-${interaction.user.id}`
    );

    if (existente) {
      await interaction.reply({
        content: `Você já possui um atendimento aberto: ${existente}`,
        ephemeral: true
      });
      return true;
    }

    const categoria = guild.channels.cache.find(
      canal =>
        canal.name === '🎫 SUPORTE' &&
        canal.type === ChannelType.GuildCategory
    );

    const permissoes = [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel]
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles
        ]
      },
      {
        id: guild.members.me.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels
        ]
      }
    ];

    // Permite que os cargos da equipe visualizem os tickets.
    const cargosEquipe = guild.roles.cache.filter(role =>
      CARGOS_EQUIPE.includes(role.name) &&
      role.id !== guild.roles.everyone.id
    );

    for (const cargo of cargosEquipe.values()) {
      permissoes.push({
        id: cargo.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory
        ]
      });
    }

    const canal = await guild.channels.create({
      name: `ticket-${interaction.user.id}`,
      type: ChannelType.GuildText,
      parent: categoria?.id,
      topic: `Atendimento de ${interaction.user.tag}`,
      permissionOverwrites: permissoes
    });

    const embed = new EmbedBuilder()
      .setColor(0x2ECC71)
      .setTitle('🎫 ATENDIMENTO ABERTO')
      .setDescription(
        `Olá, ${interaction.user}!\n\n` +
        'Explique sua dúvida ou problema com detalhes.\n' +
        'Nossa equipe responderá assim que possível.'
      )
      .setTimestamp();

    const fechar = new ButtonBuilder()
      .setCustomId('fechar_ticket')
      .setLabel('Encerrar atendimento')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger);

    await canal.send({
      content: `${interaction.user}`,
      embeds: [embed],
      components: [
        new ActionRowBuilder().addComponents(fechar)
      ]
    });

    await interaction.reply({
      content: `✅ Seu atendimento foi criado: ${canal}`,
      ephemeral: true
    });

    return true;
  }

  if (interaction.customId === 'fechar_ticket') {
    if (!interaction.channel?.name.startsWith('ticket-')) {
      return false;
    }

    const membro = await guild.members.fetch(interaction.user.id);

    const ehDono = interaction.channel.name ===
      `ticket-${interaction.user.id}`;

    const ehEquipe =
      membro.permissions.has(PermissionFlagsBits.ManageChannels) ||
      membro.roles.cache.some(role =>
        CARGOS_EQUIPE.includes(role.name)
      );

    if (!ehDono && !ehEquipe) {
      await interaction.reply({
        content: '⛔ Você não pode encerrar este atendimento.',
        ephemeral: true
      });
      return true;
    }

    await interaction.reply({
      content: '🔒 Atendimento encerrado. O canal será removido em 10 segundos.'
    });

    setTimeout(() => {
      interaction.channel.delete('Atendimento encerrado')
        .catch(console.error);
    }, 10000);

    return true;
  }

  return false;
}

module.exports = {
  criarPainelTickets,
  atenderTicket
};
