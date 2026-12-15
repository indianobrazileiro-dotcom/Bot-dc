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
const { Readable } = require('node:stream');
const ffmpegPath = require('ffmpeg-static');

const API = 'https://api.audius.co/v1';

const filas = new Map();
const pesquisas = new Map();

function headersAudius() {
  const headers = {};

  if (process.env.AUDIUS_API_KEY) {
    headers['x-api-key'] = process.env.AUDIUS_API_KEY;
  }

  return headers;
}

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

  const resposta = await fetch(url, {
    headers: headersAudius(),
    signal: AbortSignal.timeout(20000)
  });

  if (!resposta.ok) {
    throw new Error(`Erro na busca Audius: HTTP ${resposta.status}`);
  }

  const dados = await resposta.json();

  if (!Array.isArray(dados.data)) {
    throw new Error('Resposta Audius inesperada.');
  }

  return dados.data.filter(musica =>
    musica.id &&
    musica.title &&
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
    processo: null,
    iniciando: false
  };

  player.on(AudioPlayerStatus.Idle, () => {
    fila.atual = null;
    fila.processo = null;
    void tocarProxima(fila);
  });

  player.on('error', erro => {
    console.error('Erro no player:', erro);

    fila.processo?.kill();
    fila.processo = null;
    fila.atual = null;

    fila.canal.send(
      '⚠️ Erro no áudio. Tentando a próxima música.'
    ).catch(() => {});

    void tocarProxima(fila);
  });

  filas.set(guildId, fila);

  return fila;
}

async function conectar(message, fila) {
  const canal = message.member?.voice?.channel;

  if (!canal) {
    await message.reply('🔊 Entre em um canal de voz primeiro!');
    return false;
  }

  try {
    if (
      fila.connection &&
      fila.connection.state.status !== VoiceConnectionStatus.Destroyed
    ) {
      if (fila.connection.joinConfig.channelId !== canal.id) {
        await message.reply(
          '⚠️ Já estou conectado em outro canal de voz.'
        );
        return false;
      }

      if (fila.connection.state.status !== VoiceConnectionStatus.Ready) {
        await entersState(
          fila.connection,
          VoiceConnectionStatus.Ready,
          20000
        );
      }

      return true;
    }

    fila.connection = joinVoiceChannel({
      channelId: canal.id,
      guildId: message.guild.id,
      adapterCreator: message.guild.voiceAdapterCreator,
      selfDeaf: true
    });

    fila.connection.subscribe(fila.player);

    await entersState(
      fila.connection,
      VoiceConnectionStatus.Ready,
      20000
    );

    return true;

  } catch (erro) {
    console.error('Erro ao conectar:', erro);

    fila.connection?.destroy();
    fila.connection = null;

    await message.reply(
      '❌ Não consegui conectar ao canal de voz. Confira as permissões.'
    );

    return false;
  }
}

async function iniciarFaixa(fila, musica) {
  if (!ffmpegPath) {
    throw new Error('FFmpeg não encontrado.');
  }

  const url = new URL(
    `${API}/tracks/${encodeURIComponent(musica.id)}/stream`
  );

  const resposta = await fetch(url, {
    headers: headersAudius(),
    signal: AbortSignal.timeout(20000)
  });

  if (!resposta.ok || !resposta.body) {
    throw new Error(`Erro ao abrir áudio: HTTP ${resposta.status}`);
  }

  const processo = spawn(ffmpegPath, [
    '-hide_banner',
    '-loglevel', 'warning',
    '-i', 'pipe:0',
    '-vn',
    '-c:a', 'libopus',
    '-b:a', '96k',
    '-ar', '48000',
    '-ac', '2',
    '-f', 'ogg',
    'pipe:1'
  ], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  fila.processo = processo;

  let erroFFmpeg = '';

  processo.stderr.on('data', dados => {
    erroFFmpeg += dados.toString();

    if (erroFFmpeg.length > 4000) {
      erroFFmpeg = erroFFmpeg.slice(-4000);
    }
  });

  processo.on('error', erro => {
    console.error('Falha no FFmpeg:', erro);

    if (fila.atual?.id === musica.id) {
      fila.player.stop(true);
      fila.atual = null;
      fila.processo = null;
      void tocarProxima(fila);
    }
  });

  processo.on('close', codigo => {
    if (codigo !== 0) {
      console.error('FFmpeg código:', codigo);
      console.error('Detalhes:', erroFFmpeg);

      if (fila.atual?.id === musica.id) {
        fila.canal.send(
          '⚠️ Não consegui transmitir essa faixa. Confira os logs.'
        ).catch(() => {});

        if (fila.player.state.status !== AudioPlayerStatus.Idle) {
          fila.player.stop(true);
        } else {
          fila.atual = null;
          fila.processo = null;
          void tocarProxima(fila);
        }
      }
    }
  });

  const entrada = Readable.fromWeb(resposta.body);

  entrada.on('error', erro => {
    console.error('Erro recebendo áudio:', erro);
    processo.kill();
  });

  entrada.pipe(processo.stdin);

  const recurso = createAudioResource(processo.stdout, {
    inputType: StreamType.OggOpus,
    inlineVolume: true
  });

  recurso.volume.setVolume(fila.volume);

  fila.player.play(recurso);
}

async function tocarProxima(fila) {
  if (fila.iniciando || fila.atual || fila.musicas.length === 0) {
    return;
  }

  fila.iniciando = true;

  try {
    while (fila.musicas.length > 0) {
      const musica = fila.musicas.shift();
      fila.atual = musica;

      try {
        await iniciarFaixa(fila, musica);

        await fila.canal.send(
          `🎶 **Iniciando:** ${musica.title}\n` +
          `🎤 **Artista:** ${musica.artist}\n` +
          `⏱️ **Duração:** ${formatarTempo(musica.duration)}`
        ).catch(() => {});

        return;

      } catch (erro) {
        console.error('Erro ao iniciar faixa:', erro);

        fila.processo?.kill();
        fila.processo = null;
        fila.atual = null;

        await fila.canal.send(
          `⚠️ Não consegui iniciar **${musica.title}**. Tentando outra.`
        ).catch(() => {});
      }
    }

  } finally {
    fila.iniciando = false;

    if (!fila.atual && fila.musicas.length > 0) {
      void tocarProxima(fila);
    }
  }
}

async function adicionarMusica(message, musica) {
  return adicionarVariasMusicas(message, [musica]);
}

// NOVO: ADICIONAR VÁRIAS MÚSICAS
async function adicionarVariasMusicas(message, musicas) {
  if (!Array.isArray(musicas) || musicas.length === 0) {
    return {
      sucesso: false,
      adicionadas: 0
    };
  }

  let fila = filas.get(message.guild.id);

  if (!fila) {
    fila = criarFila(message.guild.id, message.channel);
  }

  const conectado = await conectar(message, fila);

  if (!conectado) {
    return {
      sucesso: false,
      adicionadas: 0
    };
  }

  const validas = musicas
    .filter(m => m && m.id && m.title)
    .slice(0, 50)
    .map(m => ({
      id: String(m.id),
      title: String(m.title),
      artist: String(m.artist || 'Artista desconhecido'),
      duration: Number(m.duration) || 0
    }));

  if (validas.length === 0) {
    return {
      sucesso: false,
      adicionadas: 0
    };
  }

  fila.musicas.push(...validas);

  await message.reply(
    `📃 **Playlist adicionada à fila!**\n` +
    `🎵 Músicas adicionadas: **${validas.length}**\n` +
    `⏳ Músicas na fila: **${fila.musicas.length}**`
  );

  void tocarProxima(fila);

  return {
    sucesso: true,
    adicionadas: validas.length
  };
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
          '😕 Não encontrei músicas disponíveis no Audius.'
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
        `🎤 ${musica.user?.name || 'Artista desconhecido'} — ` +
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
      await message.reply('🎵 Não existe uma fila criada ainda.');
      return true;
    }

    if (comando === '!fila') {
      const lista = fila.musicas.length
        ? fila.musicas.map((m, i) =>
            `**${i + 1}.** ${m.title} — ${m.artist}`
          ).join('\n')
        : 'A fila está vazia.';

      await message.reply(
        `🎵 **Tocando/preparando:** ${fila.atual?.title || 'Nada'}\n\n` +
        `**Próximas músicas:**\n${lista}`
      );

      return true;
    }

    if (comando === '!pausar') {
      await message.reply(
        fila.player.pause()
          ? '⏸️ Música pausada.'
          : '⚠️ Não há música tocando.'
      );
      return true;
    }

    if (comando === '!continuar') {
      await message.reply(
        fila.player.unpause()
          ? '▶️ Reprodução retomada.'
          : '⚠️ Não há música pausada.'
      );
      return true;
    }

    if (comando === '!pular') {
      if (!fila.atual) {
        await message.reply('⚠️ Não há música tocando.');
      } else {
        await message.reply('⏭️ Pulando música...');
        fila.player.stop(true);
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
  atenderMusica,
  adicionarVariasMusicas
};
