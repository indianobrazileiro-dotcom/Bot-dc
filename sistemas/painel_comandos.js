const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require('discord.js');

async function criarPainelComandos(canal) {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🤖 CENTRAL DE COMANDOS')
    .setDescription(
      'Bem-vindo à central de controle da comunidade!\n\n' +
      'Escolha abaixo a categoria que deseja acessar.\n\n' +
      '🎫 **Suporte:** tickets e atendimentos.\n' +
      '🎭 **Comunidade:** cargos, perfil e ranking.\n' +
      '🛡️ **Moderação:** ferramentas da equipe.\n' +
      '⚙️ **Administração:** gerenciamento do servidor.'
    )
    .setFooter({ text: 'Central oficial • Selecione uma opção' })
    .setTimestamp();

  const linha1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('central_suporte')
      .setLabel('Suporte')
      .setEmoji('🎫')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('central_comunidade')
      .setLabel('Comunidade')
      .setEmoji('🎭')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('central_moderacao')
      .setLabel('Moderação')
      .setEmoji('🛡️')
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId('central_admin')
      .setLabel('Administração')
      .setEmoji('⚙️')
      .setStyle(ButtonStyle.Secondary)
  );

  await canal.send({
    embeds: [embed],
    components: [linha1]
  });
}

async function atenderPainelComandos(interaction) {
  if (!interaction.isButton()) return false;

  const paginas = {
    central_suporte: {
      titulo: '🎫 CENTRAL DE SUPORTE',
      descricao:
        '🎫 Abra um atendimento pelo painel de tickets.\n' +
        '❓ Consulte o canal de dúvidas.\n' +
        '📚 Confira os tutoriais da comunidade.'
    },
    central_comunidade: {
      titulo: '🎭 CENTRAL DA COMUNIDADE',
      descricao:
        '🏆 `!perfil` — consultar seu perfil.\n' +
        '📊 `!ranking` — ver os melhores colocados.\n' +
        '💡 `!sugerir texto` — enviar uma sugestão.\n' +
        '🎭 Escolha seus cargos no painel de cargos.'
    },
    central_moderacao: {
      titulo: '🛡️ CENTRAL DE MODERAÇÃO',
      descricao:
        '🧹 `!limpar 10` — limpar mensagens.\n' +
        '⚠️ `!advertir @membro motivo` — advertir.\n' +
        '⏳ `!timeout @membro minutos motivo` — aplicar timeout.\n' +
        '👢 `!expulsar @membro motivo` — expulsar.\n' +
        '🔨 `!banir @membro motivo` — banir.\n' +
        '📋 `!historico @membro` — consultar registros.'
    },
    central_admin: {
      titulo: '⚙️ CENTRAL ADMINISTRATIVA',
      descricao:
        '📢 `!anunciar mensagem` — publicar anúncio.\n' +
        '📊 `!admin` — abrir painel administrativo.\n' +
        '🎫 `!paineltickets` — publicar painel de tickets.\n' +
        '🎭 `!painelcargos` — publicar painel de cargos.\n' +
        '🤖 `!ajuda` — consultar comandos disponíveis.'
    }
  };

  const pagina = paginas[interaction.customId];
  if (!pagina) return false;

  if (
    interaction.customId === 'central_admin' ||
    interaction.customId === 'central_moderacao'
  ) {
    if (!interaction.memberPermissions?.has(
      PermissionFlagsBits.ManageGuild
    )) {
      await interaction.reply({
        content: '⛔ Esta área é exclusiva da equipe autorizada.',
        ephemeral: true
      });
      return true;
    }
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle(pagina.titulo)
    .setDescription(pagina.descricao)
    .setFooter({ text: 'Central de Comandos' })
    .setTimestamp();

  await interaction.reply({
    embeds: [embed],
    ephemeral: true
  });

  return true;
}

module.exports = {
  criarPainelComandos,
  atenderPainelComandos
};
