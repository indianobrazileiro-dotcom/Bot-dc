const {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits
} = require('discord.js');

// IMPORTAÇÃO DOS SISTEMAS
const { configurarServidor } = require('./configuracao');

const { boasVindas } = require('./sistemas/boas-vindas');
const { atenderTicket } = require('./sistemas/tickets');
const { atenderCargo } = require('./sistemas/cargos');
const { moderar } = require('./sistemas/moderacao');
const { anunciar } = require('./sistemas/anuncios');
const { iniciarLogs } = require('./sistemas/logs');
const { criarPainel } = require('./sistemas/painel');
const { criarPainelTickets } = require('./sistemas/tickets');
const { criarPainelCargos } = require('./sistemas/cargos');

// CONFIGURAÇÃO DO BOT
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

// VERIFICAÇÃO DE ADMINISTRADOR
function ehAdministrador(message) {
  return message.member?.permissions.has(
    PermissionFlagsBits.Administrator
  );
}

// EVITAR PUBLICAR PAINÉIS DUPLICADOS
async function publicarPainel(canal, titulo, funcao) {
  const mensagens = await canal.messages.fetch({ limit: 50 });

  const existente = mensagens.find(m =>
    m.author.id === client.user.id &&
    m.embeds.some(e => e.title === titulo)
  );

  if (existente) {
    return canal.send('ℹ️ Esse painel já está publicado neste canal.');
  }

  return funcao(canal);
}

// BOT LIGADO
client.once('ready', () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  console.log('🚀 Sistemas carregados com sucesso!');

  iniciarLogs(client);
});

// BOAS-VINDAS AUTOMÁTICAS
client.on('guildMemberAdd', async member => {
  try {
    await boasVindas(member);
  } catch (erro) {
    console.error('Erro nas boas-vindas:', erro);
  }
});

// BOTÕES E INTERAÇÕES
client.on('interactionCreate', async interaction => {
  try {
    if (!interaction.isButton()) return;

    const ticketAtendido = await atenderTicket(interaction);
    if (ticketAtendido) return;

    const cargoAtendido = await atenderCargo(interaction);
    if (cargoAtendido) return;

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

// COMANDOS DE TEXTO
client.on('messageCreate', async message => {
  if (message.author.bot || !message.guild) return;

  const comando = message.content.trim().toLowerCase();

  try {
    // TESTE DO BOT
    if (comando === '!ping') {
      return message.reply('🏓 Pong! O bot está funcionando!');
    }

    // AJUDA
    if (comando === '!ajuda') {
      return message.reply(
        '**🤖 CENTRAL DE COMANDOS**\n\n' +
        '`!ping` — testar o bot\n' +
        '`!ajuda` — mostrar comandos\n' +
        '`!configurarservidor` — organizar o servidor\n' +
        '`!paineltickets` — publicar painel de atendimento\n' +
        '`!painelcargos` — publicar painel de cargos\n' +
        '`!painel` — publicar painel da comunidade\n' +
        '`!anunciar mensagem` — publicar anúncio\n' +
        '`!limpar quantidade` — limpar mensagens\n' +
        '`!advertir @membro motivo` — advertir membro'
      );
    }

    // COMANDOS EXCLUSIVOS DE ADMINISTRADORES
    if (
      comando === '!configurarservidor' ||
      comando === '!paineltickets' ||
      comando === '!painelcargos' ||
      comando === '!painel'
    ) {
      if (!ehAdministrador(message)) {
        return message.reply('⛔ Somente administradores podem usar esse comando.');
      }
    }

    // ORGANIZAR SERVIDOR
    if (comando === '!configurarservidor') {
      await configurarServidor(message);
      return;
    }

    // PUBLICAR PAINEL DE TICKETS
    if (comando === '!paineltickets') {
      const canal = message.guild.channels.cache.find(
        c => c.name === '🎫・abrir-ticket'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de abrir tickets.');
      }

      await publicarPainel(
        canal,
        '🎫 CENTRAL DE ATENDIMENTO',
        criarPainelTickets
      );

      return message.reply(`Painel de tickets conferido em ${canal}.`);
    }

    // PUBLICAR PAINEL DE CARGOS
    if (comando === '!painelcargos') {
      const canal = message.guild.channels.cache.find(
        c => c.name === '🎭・cargos'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de cargos.');
      }

      await publicarPainel(
        canal,
        '🎭 ESCOLHA SEUS CARGOS',
        criarPainelCargos
      );

      return message.reply(`Painel de cargos conferido em ${canal}.`);
    }

    // PUBLICAR PAINEL GERAL
    if (comando === '!painel') {
      const canal = message.guild.channels.cache.find(
        c => c.name === 'ℹ️・informações'
      );

      if (!canal) {
        return message.reply('Não encontrei o canal de informações.');
      }

      await publicarPainel(
        canal,
        '🎮 CENTRAL DA COMUNIDADE',
        criarPainel
      );

      return message.reply(`Painel da comunidade conferido em ${canal}.`);
    }

    // MODERAÇÃO
    const moderacaoAtendida = await moderar(message);
    if (moderacaoAtendida) return;

    // ANÚNCIOS
    const anuncioAtendido = await anunciar(message);
    if (anuncioAtendido) return;

  } catch (erro) {
    console.error('Erro ao executar comando:', erro);

    await message.reply(
      '❌ Ocorreu um erro. Confira as permissões do bot e os logs do Render.'
    ).catch(() => {});
  }
});

// CONEXÃO SEGURA
if (!process.env.DISCORD_TOKEN) {
  console.error('❌ DISCORD_TOKEN não foi configurado no Render.');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
