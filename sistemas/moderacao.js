const {
  EmbedBuilder,
  PermissionFlagsBits
} = require('discord.js');

async function registrarLog(guild, titulo, descricao, campos = []) {
  const canal = guild.channels.cache.find(
    c => c.name === '📋・registros'
  );

  if (!canal) return;

  const embed = new EmbedBuilder()
    .setColor(0xE67E22)
    .setTitle(titulo)
    .setDescription(descricao)
    .addFields(campos)
    .setTimestamp();

  await canal.send({ embeds: [embed] }).catch(console.error);
}

function obterMembro(message) {
  return message.mentions.members.first();
}

function obterMotivo(args, inicio) {
  return args.slice(inicio).join(' ') || 'Nenhum motivo informado.';
}

async function moderar(message) {
  if (!message.guild) return false;

  const args = message.content.trim().split(/\s+/);
  const comando = args[0].toLowerCase();
  const membro = obterMembro(message);

  // LIMPAR MENSAGENS
  if (comando === '!limpar') {
    if (!message.member.permissions.has(
      PermissionFlagsBits.ManageMessages
    )) {
      await message.reply('⛔ Você não tem permissão para limpar mensagens.');
      return true;
    }

    const quantidade = Number(args[1]);

    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100) {
      await message.reply('Use: `!limpar 10` (máximo de 100).');
      return true;
    }

    const apagadas = await message.channel.bulkDelete(quantidade, true);

    await message.channel.send(
      `🧹 Foram removidas ${apagadas.size} mensagens.`
    ).then(msg => {
      setTimeout(() => msg.delete().catch(() => {}), 5000);
    });

    return true;
  }

  // ADVERTIR MEMBRO
  if (comando === '!advertir') {
    if (!message.member.permissions.has(
      PermissionFlagsBits.ModerateMembers
    )) {
      await message.reply('⛔ Você não tem permissão para advertir membros.');
      return true;
    }

    if (!membro) {
      await message.reply('Use: `!advertir @membro motivo`');
      return true;
    }

    if (
      membro.id === message.author.id ||
      membro.id === message.guild.ownerId ||
      membro.user.bot
    ) {
      await message.reply('Não é possível advertir esse membro.');
      return true;
    }

    const motivo = obterMotivo(args, 2);

    const embed = new EmbedBuilder()
      .setColor(0xF1C40F)
      .setTitle('⚠️ Advertência registrada')
      .addFields(
        { name: 'Membro', value: `${membro.user.tag}`, inline: true },
        { name: 'ID do membro', value: membro.id, inline: true },
        { name: 'Responsável', value: `${message.author}`, inline: true },
        { name: 'Motivo', value: motivo }
      )
      .setTimestamp();

    await message.channel.send({
      content: `⚠️ ${membro}, você recebeu uma advertência.`,
      embeds: [embed]
    });

    await registrarLog(
      message.guild,
      '⚠️ Nova advertência',
      `Uma advertência foi aplicada a ${membro}.`,
      [
        { name: 'ID do membro', value: membro.id },
        { name: 'Responsável', value: `${message.author}` },
        { name: 'Motivo', value: motivo }
      ]
    );

    return true;
  }

  // CONSULTAR HISTÓRICO DE ADVERTÊNCIAS
  if (comando === '!historico') {
    if (!message.member.permissions.has(
      PermissionFlagsBits.ModerateMembers
    )) {
      await message.reply('⛔ Você não tem permissão para consultar históricos.');
      return true;
    }

    if (!membro) {
      await message.reply('Use: `!historico @membro`');
      return true;
    }

    const canal = message.guild.channels.cache.find(
      c => c.name === '📋・registros'
    );

    if (!canal) {
      await message.reply('Não encontrei o canal de registros.');
      return true;
    }

    const mensagens = await canal.messages.fetch({ limit: 100 });

    const advertencias = mensagens.filter(msg =>
      msg.author.id === message.client.user.id &&
      msg.embeds.some(embed =>
        embed.title === '⚠️ Nova advertência' &&
        embed.fields?.some(campo =>
          campo.name === 'ID do membro' &&
          campo.value === membro.id
        )
      )
    );

    if (advertencias.size === 0) {
      await message.reply(`✅ Não encontrei advertências recentes para ${membro}.`);
      return true;
    }

    const lista = [...advertencias.values()]
      .slice(0, 10)
      .map((msg, index) => {
        const embed = msg.embeds[0];
        const motivo = embed.fields.find(f => f.name === 'Motivo')?.value || 'Sem motivo';
        const data = msg.createdAt.toLocaleDateString('pt-BR');

        return `**${index + 1}.** ${data} — ${motivo}`;
      })
      .join('\n\n');

    await message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xF1C40F)
          .setTitle(`📋 Histórico de ${membro.user.tag}`)
          .setDescription(lista)
          .setFooter({ text: 'Consulta dos registros mais recentes.' })
      ]
    });

    return true;
  }

  // TIMEOUT
  if (comando === '!timeout') {
    if (!message.member.permissions.has(
      PermissionFlagsBits.ModerateMembers
    )) {
      await message.reply('⛔ Você não tem permissão para aplicar timeout.');
      return true;
    }

    if (!membro || membro.id === message.author.id ||
        membro.id === message.guild.ownerId || membro.user.bot) {
      await message.reply('Use: `!timeout @membro minutos motivo`');
      return true;
    }

    const minutos = Number(args[2]);

    if (!Number.isInteger(minutos) || minutos < 1 || minutos > 40320) {
      await message.reply('Informe um tempo entre 1 e 40320 minutos.');
      return true;
    }

    if (!membro.moderatable) {
      await message.reply('Não consigo aplicar timeout nesse membro. Confira a hierarquia de cargos.');
      return true;
    }

    const motivo = obterMotivo(args, 3);

    await membro.timeout(minutos * 60 * 1000, motivo);

    await message.reply(`🔇 ${membro} recebeu timeout por ${minutos} minutos.`);

    await registrarLog(
      message.guild,
      '🔇 Timeout aplicado',
      `Membro: ${membro}`,
      [
        { name: 'ID do membro', value: membro.id },
        { name: 'Duração', value: `${minutos} minutos` },
        { name: 'Responsável', value: `${message.author}` },
        { name: 'Motivo', value: motivo }
      ]
    );

    return true;
  }

  // EXPULSAR
  if (comando === '!expulsar') {
    if (!message.member.permissions.has(
      PermissionFlagsBits.KickMembers
    )) {
      await message.reply('⛔ Você não tem permissão para expulsar membros.');
      return true;
    }

    if (!membro || membro.id === message.author.id ||
        membro.id === message.guild.ownerId || membro.user.bot) {
      await message.reply('Use: `!expulsar @membro motivo`');
      return true;
    }

    if (!membro.kickable) {
      await message.reply('Não consigo expulsar esse membro. Confira a hierarquia de cargos.');
      return true;
    }

    const motivo = obterMotivo(args, 2);

    await membro.kick(motivo);

    await message.reply(`👢 ${membro.user.tag} foi expulso.`);

    await registrarLog(
      message.guild,
      '👢 Membro expulso',
      `Membro: ${membro.user.tag}`,
      [
        { name: 'ID do membro', value: membro.id },
        { name: 'Responsável', value: `${message.author}` },
        { name: 'Motivo', value: motivo }
      ]
    );

    return true;
  }

  // BANIR
  if (comando === '!banir') {
    if (!message.member.permissions.has(
      PermissionFlagsBits.BanMembers
    )) {
      await message.reply('⛔ Você não tem permissão para banir membros.');
      return true;
    }

    if (!membro || membro.id === message.author.id ||
        membro.id === message.guild.ownerId || membro.user.bot) {
      await message.reply('Use: `!banir @membro motivo`');
      return true;
    }

    if (!membro.bannable) {
      await message.reply('Não consigo banir esse membro. Confira a hierarquia de cargos.');
      return true;
    }

    const motivo = obterMotivo(args, 2);

    await membro.ban({ reason: motivo });

    await message.reply(`🔨 ${membro.user.tag} foi banido.`);

    await registrarLog(
      message.guild,
      '🔨 Membro banido',
      `Membro: ${membro.user.tag}`,
      [
        { name: 'ID do membro', value: membro.id },
        { name: 'Responsável', value: `${message.author}` },
        { name: 'Motivo', value: motivo }
      ]
    );

    return true;
  }

  return false;
}

module.exports = { moderar };
