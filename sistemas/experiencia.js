const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');

const pastaDados = path.join(__dirname, '..', 'dados');
const arquivoDados = path.join(pastaDados, 'experiencia.json');

const dados = {};

const ultimoGanho = new Map();
const INTERVALO_XP = 60 * 1000;

function carregarDados() {
  try {
    if (!fs.existsSync(pastaDados)) {
      fs.mkdirSync(pastaDados, { recursive: true });
    }

    if (fs.existsSync(arquivoDados)) {
      const conteudo = fs.readFileSync(arquivoDados, 'utf8');
      Object.assign(dados, JSON.parse(conteudo));
    }
  } catch (erro) {
    console.error('Erro ao carregar XP:', erro);
  }
}

function salvarDados() {
  try {
    if (!fs.existsSync(pastaDados)) {
      fs.mkdirSync(pastaDados, { recursive: true });
    }

    fs.writeFileSync(
      arquivoDados,
      JSON.stringify(dados, null, 2)
    );
  } catch (erro) {
    console.error('Erro ao salvar XP:', erro);
  }
}

function obterDados(id) {
  if (!dados[id]) {
    dados[id] = {
      xp: 0,
      mensagens: 0
    };
  }

  return dados[id];
}

function obterNivel(xp) {
  return Math.floor(xp / 100);
}

async function processarExperiencia(message) {
  if (!message.guild || message.author.bot) return false;

  const id = message.author.id;
  const usuario = obterDados(id);

  const agora = Date.now();
  const ultimo = ultimoGanho.get(id) || 0;

  if (agora - ultimo >= INTERVALO_XP) {
    const nivelAnterior = obterNivel(usuario.xp);
    const ganho = Math.floor(Math.random() * 11) + 15;

    usuario.xp += ganho;
    usuario.mensagens += 1;

    ultimoGanho.set(id, agora);
    salvarDados();

    const novoNivel = obterNivel(usuario.xp);

    if (novoNivel > nivelAnterior) {
      await message.channel.send(
        `🎉 Parabéns ${message.author}! Você alcançou o nível **${novoNivel}**!`
      );
    }
  }

  const comando = message.content.trim().toLowerCase();

  // PERFIL DO MEMBRO
  if (comando === '!perfil' || comando.startsWith('!nivel')) {
    const membro = message.mentions.members.first() || message.member;
    const perfil = obterDados(membro.id);

    const nivel = obterNivel(perfil.xp);
    const xpAtual = perfil.xp % 100;

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`🏆 Perfil de ${membro.user.username}`)
      .setThumbnail(membro.user.displayAvatarURL())
      .addFields(
        {
          name: '⭐ Nível',
          value: `${nivel}`,
          inline: true
        },
        {
          name: '✨ XP total',
          value: `${perfil.xp}`,
          inline: true
        },
        {
          name: '💬 Mensagens contabilizadas',
          value: `${perfil.mensagens}`,
          inline: true
        },
        {
          name: '📈 Progresso para o próximo nível',
          value: `${xpAtual}/100 XP`
        }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });
    return true;
  }

  // RANKING
  if (comando === '!ranking') {
    const ranking = Object.entries(dados)
      .sort((a, b) => b[1].xp - a[1].xp)
      .slice(0, 10);

    if (ranking.length === 0) {
      await message.reply('Ainda não existem membros no ranking.');
      return true;
    }

    const linhas = await Promise.all(
      ranking.map(async ([id, perfil], indice) => {
        let nome = `<@${id}>`;

        try {
          const membro = await message.guild.members.fetch(id);
          nome = membro.user.username;
        } catch (erro) {
          // O membro pode não estar mais no servidor.
        }

        return `**${indice + 1}º** ${nome} — Nível ${obterNivel(perfil.xp)} (${perfil.xp} XP)`;
      })
    );

    const embed = new EmbedBuilder()
      .setColor(0xF1C40F)
      .setTitle('🏆 RANKING DA COMUNIDADE')
      .setDescription(linhas.join('\n'))
      .setFooter({ text: 'Continue participando para subir no ranking!' })
      .setTimestamp();

    await message.reply({ embeds: [embed] });
    return true;
  }

  return false;
}

carregarDados();

module.exports = {
  processarExperiencia
};
