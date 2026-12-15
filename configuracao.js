const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} = require('discord.js');

async function configurarServidor(message) {
  if (!message.guild) return;

  if (!message.member.permissions.has(
    PermissionFlagsBits.Administrator
  )) {
    return message.reply(
      'Você precisa ser administrador para usar este comando.'
    );
  }

  const guild = message.guild;

  const estrutura = {
    '📌 INFORMAÇÕES': [
      ['📢・anúncios', ChannelType.GuildText],
      ['📜・regras', ChannelType.GuildText],
      ['👋・boas-vindas', ChannelType.GuildText],
      ['ℹ️・informações', ChannelType.GuildText],
      ['🎭・cargos', ChannelType.GuildText],
      ['📡・status-do-servidor', ChannelType.GuildText]
    ],

    '💬 COMUNIDADE': [
      ['💬・chat-geral', ChannelType.GuildText],
      ['🎮・bate-papo-gamer', ChannelType.GuildText],
      ['😂・memes', ChannelType.GuildText],
      ['📸・mídia', ChannelType.GuildText],
      ['🤖・comandos-bot', ChannelType.GuildText]
    ],

    '🚀 PROJETO E ATUALIZAÇÕES': [
      ['📰・novidades', ChannelType.GuildText],
      ['🔧・atualizações', ChannelType.GuildText],
      ['🛠️・desenvolvimento', ChannelType.GuildText],
      ['💡・sugestões', ChannelType.GuildText],
      ['🐛・bugs-e-problemas', ChannelType.GuildText],
      ['🎥・imagens-e-vídeos', ChannelType.GuildText]
    ],

    '🎫 SUPORTE': [
      ['🎫・abrir-ticket', ChannelType.GuildText],
      ['❓・dúvidas', ChannelType.GuildText],
      ['📚・tutoriais', ChannelType.GuildText]
    ],

    '🔊 SALAS DE VOZ': [
      ['🔊・Sala Geral', ChannelType.GuildVoice],
      ['🎮・Jogando', ChannelType.GuildVoice],
      ['🎵・Música', ChannelType.GuildVoice]
    ],

    '🛡️ EQUIPE': [
      ['🔒・chat-da-equipe', ChannelType.GuildText],
      ['📋・registros', ChannelType.GuildText],
      ['🚨・denúncias', ChannelType.GuildText],
      ['⚙️・comandos-admin', ChannelType.GuildText],
      ['🔊・Sala da Equipe', ChannelType.GuildVoice]
    ]
  };

  let criados = 0;
  let existentes = 0;

  for (const [nomeCategoria, canais] of Object.entries(estrutura)) {
    let categoria = guild.channels.cache.find(
      c => c.type === ChannelType.GuildCategory &&
      c.name === nomeCategoria
    );

    if (!categoria) {
      categoria = await guild.channels.create({
        name: nomeCategoria,
        type: ChannelType.GuildCategory
      });
      criados++;
    } else {
      existentes++;
    }

    for (const [nome, tipo] of canais) {
      const existe = guild.channels.cache.find(
        c => c.name === nome &&
        c.parentId === categoria.id
      );

      if (existe) {
        existentes++;
        continue;
      }

      await guild.channels.create({
        name: nome,
        type: tipo,
        parent: categoria.id
      });

      criados++;
    }
  }

  const embed = new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('✅ Organização do servidor concluída!')
    .setDescription(
      'A estrutura da comunidade foi criada ou conferida.'
    )
    .addFields(
      { name: 'Itens criados', value: String(criados), inline: true },
      { name: 'Já existentes', value: String(existentes), inline: true }
    )
    .setFooter({ text: 'Sistema de organização da comunidade' })
    .setTimestamp();

  await message.reply({ embeds: [embed] });
}

module.exports = { configurarServidor };
