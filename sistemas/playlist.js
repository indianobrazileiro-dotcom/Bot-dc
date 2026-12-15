const API_AUDIUS = 'https://api.audius.co/v1';

const {
  adicionarVariasMusicas
} = require('./musica');

// =====================================
// VALIDAR LINK DO SPOTIFY
// =====================================

function extrairIdPlaylist(link) {
  let url;

  try {
    url = new URL(link);
  } catch {
    throw new Error('O link informado não é válido.');
  }

  if (
    url.hostname !== 'open.spotify.com' ||
    !url.pathname.startsWith('/playlist/')
  ) {
    throw new Error('Envie um link válido de playlist do Spotify.');
  }

  const id = url.pathname.split('/')[2];

  if (!id) {
    throw new Error('Não consegui identificar a playlist.');
  }

  return id;
}

// =====================================
// LER MÚSICAS DA PLAYLIST
// =====================================

async function buscarFaixasSpotify(link) {
  const id = extrairIdPlaylist(link);

  const url = `https://open.spotify.com/playlist/${id}`;

  const resposta = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0'
    },
    signal: AbortSignal.timeout(20000)
  });

  if (!resposta.ok) {
    throw new Error(`Spotify respondeu HTTP ${resposta.status}`);
  }

  const html = await resposta.text();

  const encontrados = [];

  const padrao =
    /"track"\s*:\s*\{[\s\S]*?"name"\s*:\s*"((?:\\.|[^"\\])*)"[\s\S]*?"artists"\s*:\s*\[\s*\{[\s\S]*?"name"\s*:\s*"((?:\\.|[^"\\])*)"/g;

  let resultado;

  while ((resultado = padrao.exec(html)) !== null) {
    const titulo = JSON.parse(`"${resultado[1]}"`);
    const artista = JSON.parse(`"${resultado[2]}"`);

    if (titulo && artista) {
      encontrados.push({
        titulo,
        artista
      });
    }

    if (encontrados.length >= 50) break;
  }

  const unicas = [];
  const vistos = new Set();

  for (const faixa of encontrados) {
    const chave =
      `${faixa.titulo.toLowerCase()}-${faixa.artista.toLowerCase()}`;

    if (!vistos.has(chave)) {
      vistos.add(chave);
      unicas.push(faixa);
    }
  }

  if (!unicas.length) {
    throw new Error(
      'Não consegui ler as músicas. O Spotify pode ter bloqueado o acesso à playlist.'
    );
  }

  return unicas;
}

// =====================================
// PESQUISAR NO AUDIUS
// =====================================

async function buscarNoAudius(titulo, artista) {
  const url = new URL(`${API_AUDIUS}/tracks/search`);

  url.searchParams.set('query', `${titulo} ${artista}`);
  url.searchParams.set('limit', '5');
  url.searchParams.set('sort_method', 'relevant');

  const headers = {};

  if (process.env.AUDIUS_API_KEY) {
    headers['x-api-key'] = process.env.AUDIUS_API_KEY;
  }

  const resposta = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(20000)
  });

  if (!resposta.ok) {
    throw new Error(`Audius respondeu HTTP ${resposta.status}`);
  }

  const dados = await resposta.json();

  const resultados = (dados.data || []).filter(musica =>
    musica.id &&
    musica.title &&
    musica.is_streamable !== false
  );

  if (!resultados.length) return null;

  const musica = resultados[0];

  return {
    id: musica.id,
    title: musica.title,
    artist: musica.user?.name || artista,
    duration: musica.duration || 0
  };
}

// =====================================
// IMPORTAR PLAYLIST
// =====================================

async function importarPlaylist(link) {
  const faixas = await buscarFaixasSpotify(link);

  const encontradas = [];
  const naoEncontradas = [];

  for (const faixa of faixas) {
    try {
      const musica = await buscarNoAudius(
        faixa.titulo,
        faixa.artista
      );

      if (musica) {
        encontradas.push(musica);
      } else {
        naoEncontradas.push(faixa);
      }

    } catch (erro) {
      console.error(
        `Erro procurando ${faixa.titulo}:`,
        erro.message
      );

      naoEncontradas.push(faixa);
    }
  }

  return {
    total: faixas.length,
    encontradas,
    naoEncontradas
  };
}

// =====================================
// COMANDO !PLAYLIST
// =====================================

async function atenderPlaylist(message) {
  if (!message.guild || message.author.bot) {
    return false;
  }

  const partes = message.content.trim().split(/\s+/);
  const comando = partes[0].toLowerCase();

  if (comando !== '!playlist') {
    return false;
  }

  const link = partes[1];

  if (!link) {
    await message.reply(
      '🎵 Envie o link de uma playlist pública do Spotify.\n' +
      'Exemplo: `!playlist https://open.spotify.com/playlist/ID`'
    );

    return true;
  }

  try {
    await message.channel.sendTyping();

    await message.reply(
      '🔎 Estou lendo sua playlist e procurando as músicas no Audius. Isso pode demorar um pouco!'
    );

    const resultado = await importarPlaylist(link);

    if (!resultado.encontradas.length) {
      await message.channel.send(
        '😕 Não encontrei nenhuma faixa disponível no Audius.'
      );

      return true;
    }

    const fila = await adicionarVariasMusicas(
      message,
      resultado.encontradas
    );

    if (!fila.sucesso) {
      return true;
    }

    if (resultado.naoEncontradas.length > 0) {
      await message.channel.send(
        `⚠️ Não encontrei **${resultado.naoEncontradas.length}** ` +
        `de ${resultado.total} músicas no Audius.`
      );
    }

    await message.channel.send(
      `✅ Importação concluída!\n` +
      `📀 Faixas lidas: **${resultado.total}**\n` +
      `🎵 Faixas adicionadas: **${fila.adicionadas}**\n` +
      `❌ Não encontradas: **${resultado.naoEncontradas.length}**`
    );

  } catch (erro) {
    console.error('Erro na playlist:', erro);

    await message.channel.send(
      `❌ Não consegui importar a playlist.\n` +
      `Motivo: ${erro.message}`
    ).catch(() => {});
  }

  return true;
}

// =====================================
// EXPORTAÇÕES
// =====================================

module.exports = {
  importarPlaylist,
  atenderPlaylist
};
