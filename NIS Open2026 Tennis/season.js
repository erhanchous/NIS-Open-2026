// Only the production aliases can connect to the tournament database.
const preview = ![
  'nis-open-2026.vercel.app',
  'nis-open-2026-beksultanerhan13-7367s-projects.vercel.app',
  'nis-open-2026-git-main-beksultanerhan13-7367s-projects.vercel.app'
].includes(location.hostname) || location.protocol !== 'https:';

const season = {
  preview,
  year: 2027,
  days: [
    ['19–23 апреля','Первые круги'],
    ['24–26 апреля','Четвертьфиналы'],
    ['27–28 апреля','Полуфиналы'],
    ['29 апреля','Резервный день'],
    ['30 апреля','Финалы и награждение']
  ],
  // Заполняйте только согласованными публичными именами, по порядку раундов.
  // Пример раунда: {title:'Финал', matches:[['Игрок А','Игрок Б','16:20']]}
  boys: [],
  girls: [],
  url: preview ? null : 'https://skmdoxzqcqltznajfemz.supabase.co', // URL проекта Supabase
  key: preview ? null : 'sb_publishable_R6uigvxp9Lvjg7m600SUgA_hPI7hFp5', // только publishable key
};
