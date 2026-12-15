const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} = require('discord.js');

// =====================================
// CARGOS
// =====================================

const estruturaCargos = [
  {
    nome: 'Administrador',
    cor: 0xE74C3C,
    permissoes: [
      PermissionFlagsBits.ManageGuild,
      PermissionFlagsBits.ManageChannels,
      PermissionFlagsBits.ManageRoles,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers,
      PermissionFlagsBits.ViewAuditLog
    ]
  },
  {
    nome: 'Moderador',
    cor: 0x3498DB,
    permissoes: [
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.ViewAuditLog
    ]
  },
  {
    nome: 'Suporte',
    cor: 0x2ECC71,
    permissoes: []
  },
  {
    nome: 'Equipe',
    cor: 0x9B59B6,
    permissoes: []
  },
  {
    nome: 'Membro',
    cor: 0x95A5A6,
    permissoes: []
  },
  {
    nome: 'VIP',
    cor: 0xF1C40F,
    permissoes: []
  },
  {
    nome: 'Criador de Conteúdo',
    cor: 0xE67E22,
    permissoes: []
  },
  {
    nome: 'Novato',
    cor: 0x1ABC9C,
    permissoes: []
  }
];

// =====================================
// CATEGORIAS E CANAIS
// =====================================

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
    ['🤖・comandos-bot', ChannelType.GuildText],
    ['👤・apresentações', ChannelType.GuildText]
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
  ],

  '🎉 EVENTOS': [
    ['📅・eventos', ChannelType.GuildText],
    ['📊・enquetes', ChannelType.GuildText],
    ['🏆・campeonatos', ChannelType.GuildText]
  ],

  '📣 DIVULGAÇÃO': [
    ['📣・divulgue-se', ChannelType.GuildText],
    ['🤝・parcerias', ChannelType.GuildText]
  ],

  '💎 ÁREA VIP': [
    ['💎・chat-vip', ChannelType.GuildText],
    ['🎁・benefícios-vip', ChannelType.GuildText]
  ]
};

// =====================================
// CONFIGURAÇÃO DE PERMISSÕES
// =====================================

async function configurarPermissoesCategoria(
  categoria,
  guild,
  cargos,
  privada
) {
  const todos = guild.roles.everyone;

  if (privada) {
    await categoria.permissionOverwrites.edit(todos.id, {
      ViewChannel: false
    });

    const nomesPermitidos = [
      'Administrador',
      'Moderador',
      'Suporte',
      'Equipe'
    ];

    for (const nome of nomesPermitidos) {
      const cargo = cargos.get(nome);

      if (cargo) {
        await categoria.permissionOverwrites.edit(cargo.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          Connect: true,
          Speak: true
        });
      }
    }
  } else {
    await categoria.permissionOverwrites.edit(todos.id, {
      ViewChannel: true
    });
  }

  if (guild.members.me) {
    await categoria.permissionOverwrites.edit(
      guild.members.me.id,
      {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
        ManageChannels: true,
        Connect: true,
        Speak: true
      }
    );
  }
}

// =====================================
// CANAIS DE ANÚNCIOS E REGRAS
// =====================================

async function configurarCanalSomenteLeitura(canal, guild, cargos) {
  const todos = guild.roles.everyone;

  await canal.permissionOverwrites.edit(todos.id, {
    ViewChannel: true,
    ReadMessageHistory: true,
    SendMessages: false
  });

  for (const nome of ['Administrador', 'Moderador']) {
    const cargo = cargos.get(nome);

    if (cargo) {
      await canal.permissionOverwrites.edit(cargo.id, {
        ViewChannel: true,
        ReadMessageHistory: true,
        SendMessages: true
      });
    }
  }

  if (guild.members.me) {
    await canal.permissionOverwrites.edit(guild.members.me.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      ManageMessages: true
    });
  }
}

// =====================================
// MENSAGEM DE REGRAS
// =====================================

async function publicarRegras(canal) {
  const mensagens = await canal.messages.fetch({ limit: 30 });

  const existente = mensagens.find(m =>
    m.author.id === canal.client.user.id &&
    m.embeds.some(e => e.title === '📜 REGRAS DA COMUNIDADE')
  );

  if (existente) return;

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📜 REGRAS DA COMUNIDADE')
    .setDescription(
      '**Bem-vindo à nossa comunidade!**\n\n' +
      '1️⃣ Respeite todos os membros.\n\n' +
      '2️⃣ Não pratique spam ou flood.\n\n' +
      '3️⃣ Não envie conteúdos ofensivos ou inadequados.\n\n' +
      '4️⃣ Não faça divulgação sem autorização.\n\n' +
      '5️⃣ Respeite as orientações da equipe.\n\n' +
      '6️⃣ Utilize cada canal para sua finalidade.\n\n' +
      '7️⃣ Não abuse de comandos ou sistemas do servidor.\n\n' +
      '⚠️ O descumprimento das regras poderá resultar em medidas de moderação.\n\n' +
      'Ao participar da comunidade, você concorda em respeitar estas regras.'
    )
    .setFooter({ text: 'Obrigado por fazer parte da comunidade!' })
    .setTimestamp();

  await canal.send({ embeds: [embed] });
}

// =====================================
// INSTALADOR PRINCIPAL
// =====================================

async function configurarServidor(message) {
  if (!message.guild) return;

  if (!message.member.permissions.has(
    PermissionFlagsBits.Administrator
  )) {
    return message.reply(
      '⛔ Você precisa ser administrador para configurar o servidor.'
    );
  }

  const guild = message.guild;

  await message.reply(
    '🚀 **Iniciando a configuração completa do servidor...**\n' +
    'Vou verificar cargos, categorias, canais e permissões. Isso pode levar alguns instantes.'
  );

  const resultado = {
    cargosCriados: 0,
    cargosExistentes: 0,
    categoriasCriadas: 0,
    categoriasExistentes: 0,
    canaisCriados: 0,
    canaisExistentes: 0,
    canaisMovidos: 0
  };

  try {
    // 1. CRIAR E CONFERIR CARGOS

    const cargos = new Map();

    for (const item of estruturaCargos) {
      let cargo = guild.roles.cache.find(
        r => r.name === item.nome
      );

      if (!cargo) {
        cargo = await guild.roles.create({
          name: item.nome,
          color: item.cor,
          permissions: item.permissoes,
          hoist: true,
          mentionable: false,
          reason: 'Configuração automática do servidor'
        });

        resultado.cargosCriados++;
      } else {
        await cargo.edit({
          color: item.cor,
          permissions: item.permissoes,
          hoist: true,
          mentionable: false,
          reason: 'Atualização da configuração do servidor'
        });

        resultado.cargosExistentes++;
      }

      cargos.set(item.nome, cargo);
    }

    // 2. CRIAR E CONFERIR CATEGORIAS E CANAIS

    for (const [nomeCategoria, canais] of Object.entries(estrutura)) {
      const privada = nomeCategoria === '🛡️ EQUIPE' ||
        nomeCategoria === '💎 ÁREA VIP';

      let categoria = guild.channels.cache.find(
        c =>
          c.type === ChannelType.GuildCategory &&
          c.name === nomeCategoria
      );

      if (!categoria) {
        categoria = await guild.channels.create({
          name: nomeCategoria,
          type: ChannelType.GuildCategory
        });

        resultado.categoriasCriadas++;
      } else {
        resultado.categoriasExistentes++;
      }

      await configurarPermissoesCategoria(
        categoria,
        guild,
        cargos,
        privada
      );

      for (const [nomeCanal, tipo] of canais) {
        let canal = guild.channels.cache.find(
          c =>
            c.name === nomeCanal &&
            c.type === tipo
        );

        if (!canal) {
          canal = await guild.channels.create({
            name: nomeCanal,
            type: tipo,
            parent: categoria.id
          });

          resultado.canaisCriados++;
        } else {
          resultado.canaisExistentes++;

          if (canal.parentId !== categoria.id) {
            await canal.setParent(categoria.id, {
              lockPermissions: false
            });

            resultado.canaisMovidos++;
          }
        }

        // Aplicar acesso privado também aos canais existentes.
        if (privada) {
          await canal.permissionOverwrites.edit(
            guild.roles.everyone.id,
            { ViewChannel: false }
          );

          for (const nome of [
            'Administrador',
            'Moderador',
            'Suporte',
            'Equipe'
          ]) {
            const cargo = cargos.get(nome);

            if (cargo) {
              await canal.permissionOverwrites.edit(cargo.id, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true,
                Connect: true,
                Speak: true
              });
            }
          }

          if (guild.members.me) {
            await canal.permissionOverwrites.edit(
              guild.members.me.id,
              {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true,
                ManageChannels: true,
                Connect: true,
                Speak: true
              }
            );
          }
        }

        // Anúncios e regras são canais de leitura para membros.
        if (
          nomeCanal === '📢・anúncios' ||
          nomeCanal === '📜・regras' ||
          nomeCanal === '📰・novidades' ||
          nomeCanal === '🔧・atualizações'
        ) {
          await configurarCanalSomenteLeitura(
            canal,
            guild,
            cargos
          );
        }
      }
    }

    // 3. PUBLICAR REGRAS SEM DUPLICAR

    const canalRegras = guild.channels.cache.find(
      c => c.name === '📜・regras' &&
        c.type === ChannelType.GuildText
    );

    if (canalRegras) {
      await publicarRegras(canalRegras);
    }

    // 4. RELATÓRIO FINAL

    const embed = new EmbedBuilder()
      .setColor(0x2ECC71)
      .setTitle('✅ CONFIGURAÇÃO COMPLETA CONCLUÍDA!')
      .setDescription(
        'O servidor passou pela configuração automática.\n\n' +
        'Os itens existentes foram verificados e os que faltavam foram criados.'
      )
      .addFields(
        {
          name: '🎭 Cargos',
          value:
            `Criados: **${resultado.cargosCriados}**\n` +
            `Existentes/atualizados: **${resultado.cargosExistentes}**`,
          inline: true
        },
        {
          name: '📁 Categorias',
          value:
            `Criadas: **${resultado.categoriasCriadas}**\n` +
            `Existentes: **${resultado.categoriasExistentes}**`,
          inline: true
        },
        {
          name: '💬 Canais',
          value:
            `Criados: **${resultado.canaisCriados}**\n` +
            `Existentes: **${resultado.canaisExistentes}**\n` +
            `Reorganizados: **${resultado.canaisMovidos}**`,
          inline: true
        }
      )
      .addFields({
        name: '🔐 Permissões',
        value:
          '• Área da equipe protegida.\n' +
          '• Área VIP protegida.\n' +
          '• Anúncios e regras configurados.\n' +
          '• Cargos com permissões definidas.'
      })
      .setFooter({
        text: `Configuração de ${guild.name}`
      })
      .setTimestamp();

    await message.channel.send({
      embeds: [embed]
    });

    console.log(
      `✅ Configuração concluída no servidor ${guild.name}`
    );

  } catch (erro) {
    console.error('Erro na configuração automática:', erro);

    await message.channel.send(
      '❌ A configuração foi interrompida por um erro.\n' +
      'Confira os logs do Render. Alguns itens podem já ter sido criados antes da interrupção.'
    ).catch(() => {});
  }
}

module.exports = {
  configurarServidor
};
