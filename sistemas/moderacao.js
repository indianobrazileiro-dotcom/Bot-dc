const { PermissionFlagsBits } = require('discord.js');

async function moderar(message) {
  if (!message.guild) return false;

  if (!message.member.permissions.has(
    PermissionFlagsBits.ModerateMembers
  )) {
    await message.reply('Você não tem permissão para usar esse comando.');
    return true;
  }

  const args = message.content.trim().split(/\s+/);
  const comando = args[0].toLowerCase();

  if (comando === '!limpar') {
    const quantidade = Number(args[1]);

    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100) {
      await message.reply('Use: `!limpar 10` (máximo de 100 mensagens).');
      return true;
    }

    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await message.reply('Você precisa da permissão Gerenciar mensagens.');
      return true;
    }

    const apagadas = await message.channel.bulkDelete(quantidade, true);
    await message.channel.send(`🧹 Foram removidas ${apagadas.size} mensagens.`)
      .then(msg => setTimeout(() => msg.delete().catch(() => {}), 5000));

    return true;
  }

  if (comando === '!advertir') {
    const membro = message.mentions.members.first();
    const motivo = args.slice(2).join(' ') || 'Nenhum motivo informado.';

    if (!membro) {
      await message.reply('Use: `!advertir @membro motivo`');
      return true;
    }

    if (membro.id === message.author.id || membro.id === message.guild.ownerId) {
      await message.reply('Não é possível advertir esse membro.');
      return true;
    }

    await message.channel.send(
      `⚠️ ${membro}, você recebeu uma advertência.\n**Motivo:** ${motivo}`
    );

    return true;
  }

  return false;
}

module.exports = { moderar };
