const {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits
} = require('discord.js');

const { configurarServidor } = require('./configuracao');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once('ready', () => {
  console.log(`Bot conectado como ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const comando = message.content.trim().toLowerCase();

  if (comando === '!ping') {
    return message.reply('🏓 Pong! O bot está funcionando!');
  }

  if (comando === '!configurarservidor') {
    try {
      await configurarServidor(message);
    } catch (erro) {
      console.error('Erro ao configurar servidor:', erro);
      await message.reply(
        '❌ Não consegui terminar a organização. Confira minhas permissões de Gerenciar Canais.'
      );
    }
  }

  if (comando === '!ajuda') {
    return message.reply(
      '**🤖 COMANDOS DO BOT**\n\n' +
      '`!ping` — testa o bot.\n' +
      '`!ajuda` — mostra os comandos.\n' +
      '`!configurarservidor` — organiza os canais e categorias (somente administradores).'
    );
  }
});

client.login(process.env.DISCORD_TOKEN);
