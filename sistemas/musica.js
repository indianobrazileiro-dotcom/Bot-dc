const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  StreamType,
  NoSubscriberBehavior,
  entersState
} = require('@discordjs/voice');

const { spawn } = require('node:child_process');
const ffmpegPath = require('ffmpeg-static');

const filas = new Map();

function obterFila(guildId) {
  return filas.get(guildId);
}

function criarFila(guildId, canalTexto) {
  const player = createAudioPlayer({
    behaviors: {
      noSubscriber: NoSubscriberBehavior.Pause
    }
  });

  const fila = {
    guildId,
    canalTexto,
    player,
    connection: null,
    musicas: [],
    atual: null,
    volume: 0.5,
    processo: null
  };

  player.on(AudioPlayerStatus.Idle, () => {
    fila.atual = null;
    fila.processo = null;
    tocarProxima(fila);
  });

  player.on('error', error => {
    console.error('Erro no player:', error.message);

    fila.canalTexto.send(
      '⚠️ Não foi possível reproduzir esse áudio. Pulando para a próxima música.'
    ).catch(() => {});

    fila.atual = null;
    fila.processo = null;
    tocarProxima(fila);
  });

  filas.set(guildId, fila);
  return fila;
}

async function conectarVoz(message, fila) {
  const canalVoz = message.member?.voice?.channel;

  if (!canalVoz) {
    await message.reply('🔊 Entre em um canal de voz primeiro!');
    return false;
  }

  if (
    fila.connection &&
    fila.connection.state.status !== VoiceConnectionStatus.Destroyed
  ) {
    if (fila.connection.joinConfig.channelId !== canalVoz.id) {
      await message.reply(
        '⚠️ O bot já está conectado a outro canal de voz.'
      );
      return false;
    }

    return true;
  }

  fila.connection = joinVoiceChannel({
    channelId: canalVoz.id,
    guildId: message.guild.id,
    adapterCreator: message.guild.voiceAdapterCreator,
    selfDeaf: true
  });

  fila.connection.subscribe(fila.player);

  try {
    await entersState(
      fila.connection,
      VoiceConnectionStatus.Ready,
      20_000
    );

    return true;
  } catch (error) {
    console.error('Erro ao conectar:', error);

    fila.connection.destroy();
    fila.connection = null;

    await message.reply(
      '❌ Não consegui conectar ao canal de voz. Verifique minhas permissões.'
    );

    return false;
  }
}

function tocarProxima(fila) {
  if (fila.musicas.length === 0) {
    fila.atual = null;
    return;
  }

  const musica = fila.musicas.shift();
  fila.atual = musica;

  const processo = spawn(ffmpegPath, [
    '-hide_banner',
    '-loglevel', 'error',
    '-i', musica.url,
    '-vn',
    '-c:a', 'libopus',
    '-b:a', '96k',
    '-ar', '48000',
    '-ac', '2',
    '-f', 'ogg',
    'pipe:1'
  ], {
    stdio: ['ignore', 'pipe', 'ignore']
  });

  fila.processo = processo;

  const recurso = createAudioResource(processo.stdout, {
    inputType: StreamType.OggOpus,
    inlineVolume: true
  });

  recurso.volume.setVolume(fila.volume);

  processo.on('error', error => {
    console.error('Erro no FFmpeg:', error.message);
  });

  fila.player.play(recurso);

  fila.canalTexto.send(
    `🎶 **Tocando agora:** ${musica.nome}\n👤 Pedido por: ${musica.autor}`
  ).catch(() => {});
}

async function tocar(message) {
  const anexo = message.attachments.first();

  if (!anexo) {
    await message.reply(
      '📎 Envie um arquivo de áudio anexado junto com `!play`.'
    );
    return;
  }

  const tipo = anexo.contentType || '';
  const extensao = anexo.name?.split('.').pop()?.toLowerCase();

  const formatos = [
    'mp3', 'wav', 'ogg', 'opus', 'm4a', 'aac', 'flac'
  ];

  const ehAudio =
    tipo.startsWith('audio/') ||
    formatos.includes(extensao);

  if (!ehAudio) {
    await message.reply('❌ Esse arquivo não parece ser um áudio compatível.');
    return;
  }

  if (!ffmpegPath) {
    await message.reply('❌ O FFmpeg não está disponível no servidor.');
    return;
  }

  let fila = obterFila(message.guild.id);

  if (!fila) {
    fila = criarFila(message.guild.id, message.channel);
  }

  const conectado = await conectarVoz(message, fila);

  if (!conectado) return;

  fila.musicas.push({
    nome: anexo.name || 'Áudio enviado',
    url: anexo.url,
    autor: message.author.username
  });

  await message.reply(
    `✅ **${anexo.name || 'Áudio'}** foi adicionada à fila!\n` +
    `🎵 Posição na fila: ${fila.musicas.length + (fila.atual ? 1 : 0)}`
  );

  if (
    fila.player.state.status === AudioPlayerStatus.Idle &&
    !fila.atual
  ) {
    tocarProxima(fila);
  }
}

async function atenderMusica(message) {
  if (!message.guild || message.author.bot) return false;

  const partes = message.content.trim().split(/\s+/);
  const comando = partes[0].toLowerCase();
  const subcomando = (partes[1] || '').toLowerCase();

  if (!['!play', '!pular', '!pausar', '!continuar',
        '!parar', '!fila', '!volume', '!sair'].includes(comando)) {
    return false;
  }

  let fila = obterFila(message.guild.id);

  if (comando === '!play') {
    await tocar(message);
    return true;
  }

  if (!fila) {
    await message.reply('🎵 Não existe nenhuma reprodução ativa.');
    return true;
  }

  if (comando === '!pausar') {
    if (fila.player.pause()) {
      await message.reply('⏸️ Música pausada.');
    } else {
      await message.reply('⚠️ Não há música tocando.');
    }
    return true;
  }

  if (comando === '!continuar') {
    if (fila.player.unpause()) {
      await message.reply('▶️ Reprodução retomada.');
    } else {
      await message.reply('⚠️ Não há música pausada.');
    }
    return true;
  }

  if (comando === '!pular') {
    if (!fila.atual) {
      await message.reply('⚠️ Não há música tocando.');
    } else {
      await message.reply('⏭️ Pulando música...');
      fila.player.stop();
    }
    return true;
  }

  if (comando === '!parar') {
    fila.musicas = [];
    fila.atual = null;
    fila.processo?.kill();
    fila.processo = null;
    fila.player.stop(true);

    await message.reply('⏹️ Reprodução e fila encerradas.');
    return true;
  }

  if (comando === '!fila') {
    const lista = fila.musicas.length
      ? fila.musicas.map((m, i) =>
          `**${i + 1}.** ${m.nome} — ${m.autor}`
        ).join('\n')
      : 'A fila está vazia.';

    await message.reply({
      embeds: [{
        color: 0x5865F2,
        title: '🎵 Fila de Reprodução',
        description:
          `**Tocando:** ${fila.atual?.nome || 'Nada no momento'}\n\n` +
          `**Próximas músicas:**\n${lista}`
      }]
    });
    return true;
  }

  if (comando === '!volume') {
    const valor = Number(subcomando);

    if (!Number.isInteger(valor) || valor < 0 || valor > 100) {
      await message.reply('🔊 Use `!volume 0` até `!volume 100`.');
      return true;
    }

    fila.volume = valor / 100;

    const recurso = fila.player.state.resource;

    if (recurso?.volume) {
      recurso.volume.setVolume(fila.volume);
    }

    await message.reply(`🔊 Volume ajustado para ${valor}%.`);
    return true;
  }

  if (comando === '!sair') {
    fila.musicas = [];
    fila.atual = null;
    fila.processo?.kill();
    fila.processo = null;
    fila.player.stop(true);

    fila.connection?.destroy();
    filas.delete(message.guild.id);

    await message.reply('👋 Saí do canal de voz.');
    return true;
  }

  return false;
}

module.exports = {
  atenderMusica
};
