const fs = require('fs');
const path = require('path');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');

const pastaDados = path.join(__dirname, '..', 'dados');
const arquivoDados = path.join(pastaDados, 'sugestoes.json');

let sugestoes = {};

function carregarDados() {
  try {
    if (!fs.existsSync(pastaDados)) {
      fs.mkdirSync(pastaDados, { recursive: true });
    }

    if (fs.existsSync(arquivoDados)) {
      sugestoes = JSON.parse(
        fs.readFileSync(arquivoDados, 'utf8')
      );
    }
  } catch (erro) {
    console.error('Erro ao carregar sugestões:', erro);
    sugestoes = {};
  }
}

function salvarDados() {
  try {
    if (!fs.existsSync(pastaDados)) {
      fs.mkdirSync(pastaDados, { recursive: true });
    }

    fs.writeFileSync(
      arquivoDados,
      JSON.stringify(sugestoes, null, 2)
    );
  } catch (erro) {
    console.error('Erro ao salvar sugestões:', erro);
  }
}

function criarEmbed(sugestao) {
  return new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('💡 SUGESTÃO DA COMUNIDADE')
    .setDescription(sugestao.texto)
    .addFields(
      {
        name: '👤 Autor',
        value: `<@${sugestao.autor}>`,
        inline: true
      },
      {
        name: '📊 Votos positivos',
        value: `${sugestao.positivos.length}`,
        inline: true
      },
      {
        name: '📉 Votos negativos',
        value: `${sugestao.negativos.length}`,
        inline: true
      }
    )
    .setFooter({ text: 'A comunidade pode votar usando os botões.' })
    .setTimestamp(new Date(sugestao.criadaEm));
}

function criarBotoes(id, sugestao) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`sug:up:${id}`)
      .setLabel(`Aprovar (${sugestao.positivos.length})`)
      .setEmoji('👍')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId(`sug:down:${id}`)
      .setLabel(`Reprovar (${sugestao.negativos.length})`)
      .setEmoji('👎')
      .setStyle(ButtonStyle.Danger)
  );
}

async function publicarSugestao(message) {
  if (!message.guild) return false;

  const conteudo = message.content.trim();

  if (!conteudo.toLowerCase().startsWith('!sugerir')) {
    return false;
  }

  const texto = conteudo.slice('!sugerir'.length).trim();

  if (!texto) {
    await message.reply('Use: `!sugerir Sua ideia aqui`');
    return true;
  }

  if (texto.length > 1000) {
    await message.reply('Sua sugestão deve ter no máximo 1000 caracteres.');
    return true;
  }

  const canal = message.guild.channels.cache.find(
    c => c.name === '💡・sugestões'
  );

  if (!canal || !canal.isTextBased()) {
    await message.reply('Não encontrei o canal de sugestões.');
    return true;
  }

  const sugestao = {
    guild: message.guild.id,
    autor: message.author.id,
    texto,
    positivos: [],
    negativos: [],
    criadaEm: Date.now()
  };

  const enviada = await canal.send({
    embeds: [criarEmbed(sugestao)],
    components: [criarBotoes('PENDENTE', sugestao)]
  });

  sugestoes[enviada.id] = sugestao;

  // Os botões usam o ID da mensagem publicada.
  await enviada.edit({
    components: [criarBotoes(enviada.id, sugestao)]
  });

  salvarDados();

  await message.reply(`✅ Sua sugestão foi enviada para ${canal}.`);
  return true;
}

async function atenderSugestao(interaction) {
  if (!interaction.isButton()) return false;

  const partes = interaction.customId.split(':');

  if (partes[0] !== 'sug') return false;

  const tipo = partes[1];
  const id = partes[2];

  if (tipo !== 'up' && tipo !== 'down') return false;

  const sugestao = sugestoes[id];

  if (!sugestao || sugestao.guild !== interaction.guildId) {
    await interaction.reply({
      content: 'Esta sugestão não foi encontrada nos dados do bot.',
      ephemeral: true
    });
    return true;
  }

  const usuario = interaction.user.id;

  // Remove qualquer voto anterior dessa pessoa.
  sugestao.positivos = sugestao.positivos.filter(
    membro => membro !== usuario
  );

  sugestao.negativos = sugestao.negativos.filter(
    membro => membro !== usuario
  );

  // Registra o novo voto.
  if (tipo === 'up') {
    sugestao.positivos.push(usuario);
  } else {
    sugestao.negativos.push(usuario);
  }

  salvarDados();

  await interaction.update({
    embeds: [criarEmbed(sugestao)],
    components: [criarBotoes(id, sugestao)]
  });

  return true;
}

carregarDados();

module.exports = {
  publicarSugestao,
  atenderSugestao
};
