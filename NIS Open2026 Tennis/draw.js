// NIS OPEN — Tournament Draw Engine

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [array[i], array[j]] =
      [array[j], array[i]];
  }

  return array;
}

function previewDraw(list) {
  if (list.length < 2 || list.length > 64) {
    throw new Error('Нужно от 2 до 64 игроков');
  }

  const pool = shuffle([...list]);

  const size = 2 ** Math.ceil(
    Math.log2(pool.length)
  );

  const byes = size - pool.length;

  const pairs = Array.from(
    { length: size / 2 },
    (_, i) => [
      pool.pop(),
      i < byes ? null : pool.pop()
    ]
  );

  return shuffle(pairs);
}

function getRoundName(size) {
  const rounds = {
    64: '1/32 финала',
    32: '1/16 финала',
    16: '1/8 финала',
    8: 'Четвертьфинал',
    4: 'Полуфинал',
    2: 'Финал'
  };

  return rounds[size] || 'Раунд';
}

function generateDraw(players, category) {
  const participants = players.filter(
    player => player.category === category
  );

  const pairs = previewDraw(participants);

  const bracketSize = pairs.length * 2;

  const matches = pairs.map((pair, index) => ({
    match_number: index + 1,
    round_size: bracketSize,
    round_name: getRoundName(bracketSize),

    player1: pair[0],
    player2: pair[1],

    is_bye: pair[1] === null,

    winner_id: pair[1] === null
      ? pair[0].id
      : null
  }));

  return {
    category,
    playerCount: participants.length,
    bracketSize,
    byeCount: bracketSize - participants.length,
    totalMatches: participants.length - 1,
    matches
  };
}
