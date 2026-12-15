const API_AUDIUS = 'https://api.audius.co/v1';

function extrairIdPlaylist(link) {
  const url = new URL(link);

  if (
    url.hostname !== 'open.spotify.com' ||
    !url.pathname.startsWith('/playlist/')
  ) {
    throw new Error('Link de playlist do Spotify inválido.');
  }

  return url.pathname.split('/')[2];
}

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
  const padrao = /"track"\s*:\s*\{[\s\S]*?"name"\s*:\s*"((?:\\.|[^"\\])*)"[\s\S]*?"artists"\s*:\s*\[\s*\{[\s\S]*?"name"\s*:\s*"((?:\\.|[^"\\])*)"/g;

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

    if (encontrados.length >= 100) break;
  }

  const unicas = [];
  const vistos = new Set();

  for (const faixa of encontrados) {
    const chave = `${faixa.titulo.toLowerCase()}-${faixa.artista.toLowerCase()}`;

    if (!vistos.has(chave)) {
      vistos.add(chave);
      unicas.push(faixa);
    }
  }

  if (!unicas.length) {
    throw new Error(
      'Não consegui ler as músicas. O Spotify pode ter bloqueado o acesso à página.'
    );
  }

  return unicas;
}

async function buscarNoAudius(titulo, artista) {
  const url = new URL(`${API_AUDIUS}/tracks/search`);

  url.searchParams.set('query', `${titulo} ${artista}`);
  url.searchParams.set('limit', '5');
  url.searchParams.set('sort_method', 'relevant');

  const resposta = await fetch(url, {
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

  return resultados[0];
}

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
        encontradas.push({
          id: musica.id,
          title: musica.title,
          artist: musica.user?.name || faixa.artista,
          duration: musica.duration
        });
      } else {
        naoEncontradas.push(faixa);
      }
    } catch (erro) {
      console.error('Erro ao procurar faixa:', erro.message);
      naoEncontradas.push(faixa);
    }
  }

  return {
    total: faixas.length,
    encontradas,
    naoEncontradas
  };
}

module.exports = {
  importarPlaylist
};
