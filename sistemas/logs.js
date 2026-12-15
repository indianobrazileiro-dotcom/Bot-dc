const { EmbedBuilder } = require('discord.js');

async function registrarLog(guild, titulo, descricao) {
  const canal = guild.channels.cache.find(
    c => c.name === '📋・registros'
  );

  if (!canal) return;

  const embed = new EmbedBuilder()
    .setColor(0x3498DB)
    .setTitle(`📋 ${titulo}`)
    .setDescription(descricao)
    .setTimestamp()
    .setFooter({ text: guild.name });

  await canal.send({ embeds: [embed] }).catch(console.error);
}

function iniciarLogs(client) {
  client.on('guildMemberAdd', member => {
    registrarLog(
      member.guild,
      'Novo membro',
      `${member.user.tag} entrou na comunidade.`
    );
  });

  client.on('guildMemberRemove', member => {
    registrarLog(
      member.guild,
      'Membro saiu',
      `${member.user.tag} saiu da comunidade.`
    );
  });

  client.on('messageDelete', message => {
    if (!message.guild || message.author?.bot) return;

    registrarLog(
      message.guild,
      'Mensagem apagada',
      `Autor: ${message.author.tag}\nCanal: ${message.channel}\nConteúdo: ${message.content || 'Não disponível'}`
    );
  });
}

module.exports = { registrarLog, iniciarLogs };
