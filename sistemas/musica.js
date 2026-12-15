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

const API = 'https://api.audius.co/v1';

const filas = new Map();
const pesquisas = new Map();

function formatarTempo(segundos) {
  const s = Number(segundos) || 0;
  const minutos = Math.floor(s / 60);
  const resto = Math.floor(s % 60);

  return `${minutos}:${String(resto).padStart(2, '0')}`;
}

async function pesquisarMusicas(termo) {
  const url = new URL(`${API}/tracks/search`);

  url.searchParams.set('query', termo);
  url.searchParams.set('limit', '5');
  url.searchParams.set('sort_method', 'relevant');

  const headers = {};

  if (process.env.AUDIUS_API_KEY) {
    headers['x-api-key'] = process.env.AUDIUS_API_KEY;
  }

  const resposta = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(15000)
  });

  if (!resposta.ok) {
    throw new Error(`Audius respondeu com HTTP ${resposta.status}`);
  }

  const dados = await resposta.json();

  return (dados.data || []).filter(
    musica => musica.id && musica.title &&
    musica.is_streamable !== false
  );
}

function criarFila(guildId, canal) {
  const player = createAudioPlayer({
    behaviors: {
      noSubscriber: NoSubscriberBehavior.Pause
    }
  });

  const fila = {
    player,
    connection: null,
    canal,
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

  player.on('error', erro => {
    console.error('Erro no player:', erro);

    fila.processo?.kill();
    fila.processo = null;
    fila.atual = null;

    fila.canal.send(
      '⚠️ Erro ao reproduzir a faixa. Tentando a próxima...'
    ).catch(() => {});

    tocarProxima(fila);
  });

  filas.set(guildId, fila);

  return fila;
}

async function conectar(message, fila) {
  const canal = message.member.voice.channel;

  if (!canal) {
    await message.reply('🔊 Entre em um canal de voz primeiro!');
    return false;
  }

  if (fila.connection) {
    if (
      fila.connection.state.status !== VoiceConnectionStatus.Destroyed
    ) {
      if (fila.connection.joinConfig.channelId !== canal.id) {
        await message.reply(
          '⚠️ Já estou conectado em outro canal de voz.'
        );
        return false;
      }

      return true;
    }
  }

  fila.connection = joinVoiceChannel({
    channelId: canal.id,
    guildId: message.guild.id,
    adapterCreator: message.guild.voiceAdapterCreator,
    selfDeaf: true
  });

  fila.connection.subscribe(fila.player);

  try {
    await entersState(
      fila.connection,
      VoiceConnectionStatus.Ready,
      20000
    );

    return true;
  } catch (erro) {
    console.error('Erro na conexão de voz:', erro);

    fila.connection.destroy();
    fila.connection = null;

    await message.reply(
      '❌ Não consegui conectar. Confira minhas permissões de voz.'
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

  const url =
    `${API}/tracks/${encodeURIComponent(musica.id)}/stream`;

  const processo = spawn(ffmpegPath, [
    '-hide_banner',
    '-loglevel', 'error',
    '-reconnect', '1',
    '-reconnect_streamed', '1',
    '-reconnect_delay_max', '5',
    '-i', url,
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

  processo.on('error', erro => {
    console.error('Erro no FFmpeg:', erro);
  });

  fila.player.play(recurso);

  fila.canal.send(
    `🎶 **Tocando agora:** ${musica.title}\n` +
    `🎤 **Artista:** ${musica.artist}\n` +
    `⏱️ **Duração:** ${formatarTempo(musica.duration)}`
  ).catch(() => {});
}

async function adicionarMusica(message, musica) {
  let fila = filas.get(message.guild.id);

  if (!fila) {
    fila = criarFila(message.guild.id, message.channel);
  }

  const conectado = await conectar(message, fila);

  if (!conectado) return;

  fila.musicas.push(musica);

  await message.reply(
    `✅ **${musica.title}** foi adicionada à fila!`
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
  const argumento = partes.slice(1).join(' ');

  const comandos = [
    '!play',
    '!buscar',
    '!tocar',
    '!fila',
    '!pausar',
    '!continuar',
    '!pular',
    '!parar',
    '!sair',
    '!volume'
  ];

  if (!comandos.includes(comando)) return false;

  try {
    if (comando === '!play' || comando === '!buscar') {
      if (!argumento) {
        await message.reply(
          '🎵 Digite o nome da música. Exemplo: `!play lofi hip hop`'
        );
        return true;
      }

      await message.channel.sendTyping();

      const resultados = await pesquisarMusicas(argumento);

      if (!resultados.length) {
        await message.reply(
          '😕 Não encontrei músicas com esse nome no catálogo.'
        );
        return true;
      }

      pesquisas.set(
        `${message.guild.id}:${message.author.id}`,
        resultados
      );

      if (comando === '!play') {
        const primeira = resultados[0];

        await adicionarMusica(message, {
          id: primeira.id,
          title: primeira.title,
          artist: primeira.user?.name || 'Artista desconhecido',
          duration: primeira.duration
        });

        return true;
      }

      const lista = resultados.map((musica, i) =>
        `**${i + 1}.** ${musica.title}\n` +
        `   🎤 ${musica.user?.name || 'Artista desconhecido'} — ` +
        `${formatarTempo(musica.duration)}`
      ).join('\n\n');

      await message.reply(
        `🔎 **Resultados encontrados:**\n\n${lista}\n\n` +
        'Escolha com `!tocar 1`, `!tocar 2` e assim por diante.'
      );

      return true;
    }

    if (comando === '!tocar') {
      const numero = Number(argumento);

      if (!Number.isInteger(numero) || numero < 1 || numero > 5) {
        await message.reply('Use `!tocar 1` até `!tocar 5`.');
        return true;
      }

      const resultados = pesquisas.get(
        `${message.guild.id}:${message.author.id}`
      );

      if (!resultados || !resultados[numero - 1]) {
        await message.reply(
          '❌ Faça uma pesquisa primeiro usando `!buscar nome`.'
        );
        return true;
      }

      const musica = resultados[numero - 1];

      await adicionarMusica(message, {
        id: musica.id,
        title: musica.title,
        artist: musica.user?.name || 'Artista desconhecido',
        duration: musica.duration
      });

      return true;
    }

    const fila = filas.get(message.guild.id);

    if (!fila) {
      await message.reply('🎵 Não existe uma reprodução ativa.');
      return true;
    }

    if (comando === '!fila') {
      const lista = fila.musicas.length
        ? fila.musicas.map((m, i) =>
            `**${i + 1}.** ${m.title} — ${m.artist}`
          ).join('\n')
        : 'A fila está vazia.';

      await message.reply(
        `🎵 **Tocando:** ${fila.atual?.title || 'Nada'}\n\n` +
        `**Próximas músicas:**\n${lista}`
      );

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

    if (comando === '!volume') {
      const valor = Number(argumento);

      if (!Number.isInteger(valor) || valor < 0 || valor > 100) {
        await message.reply('Use `!volume 0` até `!volume 100`.');
        return true;
      }

      fila.volume = valor / 100;

      if (fila.player.state.resource?.volume) {
        fila.player.state.resource.volume.setVolume(fila.volume);
      }

      await message.reply(`🔊 Volume ajustado para ${valor}%.`);

      return true;
    }

    if (comando === '!parar' || comando === '!sair') {
      fila.musicas = [];
      fila.atual = null;

      fila.processo?.kill();
      fila.processo = null;

      fila.player.stop(true);

      if (comando === '!sair') {
        fila.connection?.destroy();
        filas.delete(message.guild.id);

        await message.reply('👋 Saí do canal de voz.');
      } else {
        await message.reply('⏹️ Reprodução encerrada e fila limpa.');
      }

      return true;
    }

  } catch (erro) {
    console.error('Erro no sistema de música:', erro);

    await message.reply(
      '❌ Não consegui executar essa operação. Confira os logs do Render.'
    ).catch(() => {});
  }

  return true;
}

module.exports = {
  atenderMusica
};
