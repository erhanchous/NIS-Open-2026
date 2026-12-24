// NIS OPEN — Interactive Tournament Bracket

let bracketRounds = [];

function buildBracket(draw) {
  bracketRounds = [];

  const firstRound = draw.matches.map(match => ({
    player1: match.player1,
    player2: match.player2,
    winner: match.is_bye ? match.player1 : null,
    isBye: match.is_bye
  }));

  bracketRounds.push(firstRound);

  let count = firstRound.length;

  while (count > 1) {
    count /= 2;

    const round = Array.from(
      { length: count },
      () => ({
        player1: null,
        player2: null,
        winner: null,
        isBye: false
      })
    );

    bracketRounds.push(round);
  }

  updateBracket();

  renderBracket();
}

function updateBracket() {
  for (let r = 1; r < bracketRounds.length; r++) {
    const previous = bracketRounds[r - 1];

    bracketRounds[r].forEach((match, index) => {
      const first = previous[index * 2].winner;
      const second = previous[index * 2 + 1].winner;

      if (
        match.player1?.id !== first?.id ||
        match.player2?.id !== second?.id
      ) {
        match.winner = null;
      }

      match.player1 = first;
      match.player2 = second;
    });
  }
}

function selectWinner(roundIndex, matchIndex, player) {
  if (document.getElementById('drawMode')?.value !== 'demo') {
    return;
  }

  const match = bracketRounds[roundIndex][matchIndex];

  if (!match.player1 || !match.player2 || match.isBye) {
    return;
  }

  if (match.winner?.id === player.id) {
    return;
  }

  if (match.winner) {
    const confirmed = confirm(
      'Изменить победителя? Зависимые результаты будут сброшены.'
    );

    if (!confirmed) return;
  }

  match.winner = player;

  updateBracket();
  renderBracket();
}

function renderBracket() {
  const container = document.getElementById('drawGrid');

  const scrollPosition = container.scrollLeft;

  container.replaceChildren();

  const bracket = document.createElement('div');
  bracket.className = 'tournament-bracket';

  const demoMode =
    document.getElementById('drawMode')?.value === 'demo';

  bracketRounds.forEach((round, roundIndex) => {
    const column = document.createElement('div');

    column.className = 'bracket-round';

    const title = document.createElement('h4');

    title.className = 'round-title';
    title.textContent = getRoundName(round.length * 2);

    column.appendChild(title);

    const matches = document.createElement('div');

    matches.className = 'round-matches';

    round.forEach((match, matchIndex) => {
      const slot = document.createElement('div');

      slot.className = 'bracket-slot';

      const card = document.createElement('div');

      card.className = 'bracket-card';

      const participants = [
        match.player1,
        match.player2
      ];

      participants.forEach((player, index) => {
        const item = document.createElement('button');

        item.type = 'button';
        item.className = 'bracket-player';

        if (player) {
          item.textContent = player.display_name;
          if(match.status==='postponed' && index===0)item.textContent+=' · Перенос';
          if(match.status==='walkover' && match.winner?.id===player.id)item.textContent+=' · Тех. победа';

if (['live','finished'].includes(match.status)) {
  const score = index === 0
    ? match.score1
    : match.score2;

  item.textContent += `  •  ${score}`;
}

          if (match.winner?.id === player.id) {
            item.classList.add('bracket-winner');
          }

          if (
            demoMode &&
            match.player1 &&
            match.player2 &&
            !match.isBye
          ) {
            item.onclick = () =>
  selectWinner(roundIndex, matchIndex, player);

} else if (
  !demoMode &&
  match.id &&
  match.player1 &&
  match.player2 &&
  ['scheduled','live','postponed','finished','walkover'].includes(match.status) &&
  typeof openScoreDialog === 'function'
) {
  item.disabled = false;

  item.onclick = () => openScoreDialog(match);

  item.title = 'Внести результат матча';

} else {
  item.disabled = true;
}

        } else {
          item.disabled = true;

          if (match.isBye && index === 1) {
            item.textContent = 'BYE';
            item.classList.add('bracket-bye');
          } else {
            item.textContent = 'Ожидается';
            item.classList.add('bracket-empty');
          }
        }

        card.appendChild(item);
      });

      slot.appendChild(card);
      matches.appendChild(slot);
    });

    column.appendChild(matches);
    bracket.appendChild(column);
  });

  const champion =
    bracketRounds[bracketRounds.length - 1][0].winner;

  const championColumn = document.createElement('div');

  championColumn.className = 'champion-column';

  const championTitle = document.createElement('h4');

  championTitle.textContent = 'Победитель';
  championTitle.className = 'round-title';

  const championCard = document.createElement('div');

  championCard.className = 'champion-card';

  championCard.textContent = champion
    ? `🏆 ${champion.display_name}`
    : 'Чемпион ещё не определён';

  championColumn.append(championTitle, championCard);

  bracket.appendChild(championColumn);

  const picker=document.getElementById('adminRound');
  const current=picker.value;
  picker.replaceChildren(...bracketRounds.map((r,i)=>new Option(getRoundName(r.length*2),String(i))));
  picker.value=current && Number(current)<bracketRounds.length?current:'0';
  picker.onchange=()=>{
    [...bracket.children].forEach((col,i)=>col.classList.toggle('selected-round',
      Math.min(i,bracketRounds.length-1)===Number(picker.value)));
  };
  picker.onchange();
  container.appendChild(bracket);

  container.scrollLeft = scrollPosition;
}
