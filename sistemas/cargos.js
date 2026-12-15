const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require('discord.js');

async function criarPainelCargos(canal) {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🎭 ESCOLHA SEUS CARGOS')
    .setDescription(
      'Escolha os cargos que representam você na comunidade!\n\n' +
      '🎮 Jogador\n' +
      '📹 Criador de conteúdo\n' +
      '🏍️ Entusiasta de motos\n' +
      '💬 Membro ativo'
    )
    .setFooter({ text: 'Você pode alterar suas escolhas depois.' });

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('cargo_jogador')
      .setLabel('Jogador')
      .setEmoji('🎮')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('cargo_criador')
      .setLabel('Criador')
      .setEmoji('📹')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('cargo_motos')
      .setLabel('Motos')
      .setEmoji('🏍️')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('cargo_ativo')
      .setLabel('Membro ativo')
      .setEmoji('💬')
      .setStyle(ButtonStyle.Secondary)
  );

  await canal.send({
    embeds: [embed],
    components: [botoes]
  });
}

async function atenderCargo(interaction) {
  if (!interaction.isButton()) return false;

  const cargos = {
    cargo_jogador: 'Jogador',
    cargo_criador: 'Criador de Conteúdo',
    cargo_motos: 'Entusiasta de Motos',
    cargo_ativo: 'Membro Ativo'
  };

  const nome = cargos[interaction.customId];
  if (!nome) return false;

  const cargo = interaction.guild.roles.cache.find(
    role => role.name === nome
  );

  if (!cargo) {
    await interaction.reply({
      content: `O cargo ${nome} ainda não existe. Peça à equipe para criá-lo.`,
      ephemeral: true
    });
    return true;
  }

  if (cargo.position >= interaction.guild.members.me.roles.highest.position) {
    await interaction.reply({
      content: 'Não consigo gerenciar esse cargo. A equipe precisa ajustar a hierarquia dos cargos do bot.',
      ephemeral: true
    });
    return true;
  }

  const membro = interaction.member;

  if (membro.roles.cache.has(cargo.id)) {
    await membro.roles.remove(cargo);
    await interaction.reply({
      content: `O cargo **${nome}** foi removido.`,
      ephemeral: true
    });
  } else {
    await membro.roles.add(cargo);
    await interaction.reply({
      content: `Você recebeu o cargo **${nome}**!`,
      ephemeral: true
    });
  }

  return true;
}

module.exports = { criarPainelCargos, atenderCargo };
