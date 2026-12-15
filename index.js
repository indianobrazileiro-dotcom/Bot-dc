const fs = require('fs');
const path = require('path');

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

const {
  criarPainelComandos,
  atenderPainelComandos
} = require('./sistemas/painel_comandos');

const { processarExperiencia } = require('./sistemas/experiencia');

const { atenderMusica } = require('./sistemas/musica');

// NOVO: PLAYLIST
const { atenderPlaylist } = require('./sistemas/playlist');

const {
  publicarSugestao,
  atenderSugestao
} = require('./sistemas/sugestoes');

// =====================================
// SISTEMAS AUTOMÁTICOS
// =====================================

const pastaAutomaticos = path.join(
  __dirname,
  'sistemas',
  'automaticos'
);

if (!fs.existsSync(pastaAutomaticos)) {
  fs.mkdirSync(pastaAutomaticos, { recursive: true });
}

const sistemasAutomaticos = [];

function carregarSistemasAutomaticos() {
  const arquivos = fs.readdirSync(pastaAutomaticos)
    .filter(arquivo => arquivo.endsWith('.js'));

  for (const arquivo of arquivos) {
    try {
      const caminho = path.join(pastaAutomaticos, arquivo);
      const sistema = require(caminho);

      sistemasAutomaticos.push(sistema);

      console.log(`✅ Sistema automático carregado: ${arquivo}`);
    } catch (erro) {
      console.error(`❌ Erro ao carregar ${arquivo}:`, erro);
    }
  }
}

carregarSistemasAutomaticos();

// =====================================
// CLIENT DO DISCORD
// =====================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates
  ]
});

// =====================================
// FUNÇÕES AUXILIARES
// =====================================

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

// =====================================
// INICIALIZAÇÃO
// =====================================

client.once('ready', () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  console.log('🚀 Sistemas carregados!');
  console.log('🎵 Sistema de música carregado!');
  console.log('📃 Sistema de playlists carregado!');
  console.log('🔊 Monitoramento de canais de voz ativado!');

  iniciarLogs(client);

  for (const sistema of sistemasAutomaticos) {
    if (typeof sistema.iniciar === 'function') {
      try {
        sistema.iniciar(client);
      } catch (erro) {
        console.error('Erro ao iniciar sistema automático:', erro);
      }
    }
  }
});

// =====================================
// BOAS-VINDAS
// =====================================

client.on('guildMemberAdd', async member => {
  try {
    await boasVindas(member);
  } catch (erro) {
    console.error('Erro nas boas-vindas:', erro);
  }
});

// =====================================
// BOTÕES E INTERAÇÕES
// =====================================

client.on('interactionCreate', async interaction => {
  try {
    if (!interaction.isButton()) return;

    if (await atenderPainelComandos(interaction)) return;
    if (await atenderPainelAdmin(interaction)) return;
    if (await atenderTicket(interaction)) return;
    if (await atenderCargo(interaction)) return;
    if (await atenderSugestao(interaction)) return;

    for (const sistema of sistemasAutomaticos) {
      if (typeof sistema.atenderInteracao === 'function') {
        const atendido = await sistema.atenderInteracao(interaction);

        if (atendido) return;
      }
    }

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

// =====================================
// MENSAGENS E COMANDOS
// =====================================

client.on('messageCreate', async message => {
  if (message.author.bot || !message.guild) return;

  const comando = message.content.trim().toLowerCase();

  try {
    // PLAYLIST DO SPOTIFY
    if (await atenderPlaylist(message)) return;

    // MÚSICA
    if (await atenderMusica(message)) return;

    // EXPERIÊNCIA
    if (await processarExperiencia(message)) return;

    // SUGESTÕES
    if (await publicarSugestao(message)) return;

    // SISTEMAS AUTOMÁTICOS
    for (const sistema of sistemasAutomaticos) {
      if (typeof sistema.processarMensagem === 'function') {
        const atendido = await sistema.processarMensagem(message);

        if (atendido) return;
      }
    }

    // PING
    if (comando === '!ping') {
      return message.reply('🏓 Pong! O bot está funcionando!');
    }

    // AJUDA
    if (comando === '!ajuda') {
      return message.reply(
        '**🤖 CENTRAL DE COMANDOS**\n\n' +

        '**⚙️ GERAIS**\n' +
        '`!ping` — testar o bot\n' +
        '`!ajuda` — mostrar comandos\n' +
        '`!configurarservidor` — organizar servidor\n' +
        '`!painelcomandos` — central de comandos\n\n' +

        '**🛡️ ADMINISTRAÇÃO**\n' +
        '`!admin` — painel administrativo\n' +
        '`!anunciar mensagem` — publicar anúncio\n' +
        '`!limpar quantidade` — limpar mensagens\n' +
        '`!advertir @membro motivo` — advertir membro\n' +
        '`!historico @membro` — consultar registros\n' +
        '`!timeout @membro minutos motivo` — timeout\n' +
        '`!expulsar @membro motivo` — expulsar membro\n' +
        '`!banir @membro motivo` — banir membro\n\n' +

        '**🎫 COMUNIDADE**\n' +
        '`!painel` — painel da comunidade\n' +
        '`!paineltickets` — painel de atendimento\n' +
        '`!painelcargos` — painel de cargos\n' +
        '`!sugerir texto` — enviar sugestão\n\n' +

        '**🎵 MÚSICA**\n' +
        '`!play nome` — pesquisar e tocar música\n' +
        '`!buscar nome` — pesquisar músicas\n' +
        '`!tocar 1` — escolher resultado\n' +
        '`!playlist link` — importar playlist pública\n' +
        '`!fila` — visualizar fila\n' +
        '`!pausar` — pausar música\n' +
        '`!continuar` — continuar música\n' +
        '`!pular` — próxima música\n' +
        '`!volume 50` — ajustar volume\n' +
        '`!parar` — encerrar reprodução\n' +
        '`!sair` — desconectar o bot\n\n' +

        '**🏆 EXPERIÊNCIA**\n' +
        '`!perfil` — ver seu perfil\n' +
        '`!nivel @membro` — consultar nível\n' +
        '`!ranking` — ranking dos 10 melhores'
      );
    }

    // COMANDOS RESTRITOS
    const comandosAdmin = [
      '!configurarservidor',
      '!admin',
      '!painel',
      '!paineltickets',
      '!painelcargos',
      '!painelcomandos'
    ];

    if (comandosAdmin.includes(comando) && !ehAdministrador(message)) {
      return message.reply(
        '⛔ Somente administradores podem usar esse comando.'
      );
    }

    // CONFIGURAR SERVIDOR
    if (comando === '!configurarservidor') {
      await configurarServidor(message);
      return;
    }

    // PAINEL DE COMANDOS
    if (comando === '!painelcomandos') {
      const canal =
        message.guild.channels.cache.find(
          c => c.name === '🤖・comandos-bot'
        ) ||
        message.guild.channels.cache.find(
          c => c.name === 'ℹ️・informações'
        );

      if (!canal) {
        return message.reply(
          '❌ Não encontrei o canal de comandos nem o de informações.'
        );
      }

      const criado = await publicarPainel(
        canal,
        '🤖 CENTRAL DE COMANDOS',
        criarPainelComandos
      );

      return message.reply(
        criado
          ? `✅ Central de comandos publicada em ${canal}.`
          : `ℹ️ A central já está publicada em ${canal}.`
      );
    }

    // PAINEL ADMINISTRATIVO
    if (comando === '!admin') {
      const canal = message.guild.channels.cache.find(
        c => c.name === '⚙️・comandos-admin'
      );

      if (!canal) {
        return message.reply(
          '❌ Não encontrei o canal de comandos da equipe.'
        );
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

    // PAINEL DE TICKETS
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
        criado
          ? `✅ Painel publicado em ${canal}.`
          : 'ℹ️ O painel já está publicado.'
      );
    }

    // PAINEL DE CARGOS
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
        criado
          ? `✅ Painel publicado em ${canal}.`
          : 'ℹ️ O painel já está publicado.'
      );
    }

    // PAINEL DA COMUNIDADE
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
        criado
          ? `✅ Painel publicado em ${canal}.`
          : 'ℹ️ O painel já está publicado.'
      );
    }

    // MODERAÇÃO
    if (await moderar(message)) return;

    // ANÚNCIOS
    if (await anunciar(message)) return;

  } catch (erro) {
    console.error('Erro ao executar comando:', erro);

    await message.reply(
      '❌ Ocorreu um erro. Confira as permissões do bot e os logs do Render.'
    ).catch(() => {});
  }
});

// =====================================
// LOGIN
// =====================================

if (!process.env.DISCORD_TOKEN) {
  console.error('❌ DISCORD_TOKEN não foi configurado no Render.');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
