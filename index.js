const {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits
} = require('discord.js');

const { configurarServidor } = require('./configuracao');

const { boasVindas } = require('./sistemas/boas-vindas');
const { atenderTicket, criarPainelTickets } = require('./sistemas/tickets');
const { atenderCargo, criarPainelCargos } = require('./sistemas/cargos');
const { moderar } = require('./sistemas/moderacao');
const { anunciar } = require('./sistemas/anuncios');
const { iniciarLogs } = require('./sistemas/logs');
const { criarPainel } = require('./sistemas/painel');

const {
  criarPainelAdmin,
  atenderPainelAdmin
} = require('./sistemas/admin');

const { processarExperiencia } = require('./sistemas/experiencia');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

function ehAdministrador(message) {
  return message.member?.permissions.has(
    PermissionFlagsBits.Administrator
  );
}

async function publicarPainel(canal, titulo, funcao) {
  const mensagens = await canal.messages.fetch({ limit: 50 });

  const existente = mensagens.find(m =>
    m.author.id === client.user.id &&
    m.embeds.some(e => e.title === titulo)
  );

  if (existente) return false;

  await funcao(canal);
  return true;
}

client.once('ready', () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  console.log('🚀 Sistemas carregados com sucesso!');
  iniciarLogs(client);
});

client.on('guildMemberAdd', async member => {
  try {
    await boasVindas(member);
  } catch (erro) {
    console.error('Erro nas boas-vindas:', erro);
  }
});

client.on('interactionCreate', async interaction => {
  try {
    if (!interaction.isButton()) return;

    if (await atenderPainelAdmin(interaction)) return;
    if (await atenderTicket(interaction)) return;
    if (await atenderCargo(interaction)) return;

  } catch (erro) {
    console.error('Erro nos botões:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ Ocorreu um erro ao executar essa ação.',
        ephemeral: true
      }).catch(() => {});
    }
  }
});

client.on('messageCreate', async message => {
  if (message.author.bot || !message.guild) return;

  const comando = message.content.trim().toLowerCase();

  try {
    // SISTEMA DE EXPERIÊNCIA
    if (await processarExperiencia(message)) return;

    if (comando === '!ping') {
      return message.reply('🏓 Pong! O bot está funcionando!');
    }

    if (comando === '!ajuda') {
      return message.reply(
        '**🤖 CENTRAL DE COMANDOS**\n\n' +
        '`!ping` — testar o bot\n' +
        '`!ajuda` — mostrar comandos\n' +
        '`!configurarservidor` — organizar servidor\n' +
        '`!admin` — painel administrativo\n' +
        '`!painel` — painel da comunidade\n' +
        '`!paineltickets` — painel de atendimento\n' +
        '`!painelcargos` — painel de cargos\n' +
        '`!anunciar mensagem` — publicar anúncio\n' +
        '`!limpar quantidade` — limpar mensagens\n' +
        '`!advertir @membro motivo` — advertir membro\n' +
        '`!historico @membro` — consultar advertências\n' +
        '`!timeout @membro minutos motivo` — timeout\n' +
        '`!expulsar @membro motivo` — expulsar membro\n' +
        '`!banir @membro motivo` — banir membro\n\n' +
        '**🏆 EXPERIÊNCIA E RANKING**\n' +
        '`!perfil` — ver seu perfil e nível\n' +
        '`!nivel @membro` — consultar nível\n' +
        '`!ranking` — ranking dos 10 melhores'
      );
    }

    const comandosAdmin = [
      '!configurarservidor',
      '!admin',
      '!painel',
      '!paineltickets',
      '!painelcargos'
    ];

    if (comandosAdmin.includes(comando) && !ehAdministrador(message)) {
      return message.reply(
        '⛔ Somente administradores podem usar esse comando.'
      );
    }

    if (comando === '!configurarservidor') {
      await configurarServidor(message);
      return;
    }

    if (comando === '!admin') {
      const canal = message.guild.channels.cache.find(
        c => c.name === '⚙️・comandos-admin'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de comandos da equipe.');
      }

      const criado = await publicarPainel(
        canal,
        '🛡️ CENTRAL ADMINISTRATIVA',
        criarPainelAdmin
      );

      return message.reply(
        criado
          ? `✅ Painel administrativo publicado em ${canal}.`
          : `ℹ️ O painel administrativo já está publicado em ${canal}.`
      );
    }

    if (comando === '!paineltickets') {
      const canal = message.guild.channels.cache.find(
        c => c.name === '🎫・abrir-ticket'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de abrir tickets.');
      }

      const criado = await publicarPainel(
        canal,
        '🎫 CENTRAL DE ATENDIMENTO',
        criarPainelTickets
      );

      return message.reply(
        criado ? `✅ Painel publicado em ${canal}.` : 'ℹ️ O painel já está publicado.'
      );
    }

    if (comando === '!painelcargos') {
      const canal = message.guild.channels.cache.find(
        c => c.name === '🎭・cargos'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de cargos.');
      }

      const criado = await publicarPainel(
        canal,
        '🎭 ESCOLHA SEUS CARGOS',
        criarPainelCargos
      );

      return message.reply(
        criado ? `✅ Painel publicado em ${canal}.` : 'ℹ️ O painel já está publicado.'
      );
    }

    if (comando === '!painel') {
      const canal = message.guild.channels.cache.find(
        c => c.name === 'ℹ️・informações'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de informações.');
      }

      const criado = await publicarPainel(
        canal,
        '🎮 CENTRAL DA COMUNIDADE',
        criarPainel
      );

      return message.reply(
        criado ? `✅ Painel publicado em ${canal}.` : 'ℹ️ O painel já está publicado.'
      );
    }

    if (await moderar(message)) return;
    if (await anunciar(message)) return;

  } catch (erro) {
    console.error('Erro ao executar comando:', erro);

    await message.reply(
      '❌ Ocorreu um erro. Confira as permissões do bot e os logs do Render.'
    ).catch(() => {});
  }
});

if (!process.env.DISCORD_TOKEN) {
  console.error('❌ DISCORD_TOKEN não foi configurado no Render.');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
