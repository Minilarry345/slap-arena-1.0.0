const BANNED_WORDS = [
  // Español (Latinoamérica y España)
  'puta',
  'puto',
  'putas',
  'putos',
  'putita',
  'putito',
  'mierda',
  'mierdas',
  'cabron',
  'cabrona',
  'cabrones',
  'pendejo',
  'pendeja',
  'pendejos',
  'pendejas',
  'imbecil',
  'idiota',
  'estupido',
  'estupida',
  'gilipollas',
  'joder',
  'jodete',
  'cojones',
  'coño',
  'verga',
  'vergas',
  'vrga',
  'vrg',
  'pito',
  'pene',
  'panocha',
  'culero',
  'culera',
  'culiao',
  'culiada',
  'culo',
  'marica',
  'maricon',
  'maricona',
  'joto',
  'zorra',
  'perra',
  'malparido',
  'malparida',
  'hijueputa',
  'hdp',
  'ctm',
  'ptm',
  'chucha',
  'conchetumare',
  'conchatumadre',
  'boludo',
  'boluda',
  'pelotudo',
  'pelotuda',
  'tarado',
  'tarada',
  'mamaguevo',
  'mamahuevo',
  'mamon',
  'mamona',
  'chingar',
  'chinga',
  'chingada',
  'chingado',
  'pinche',
  'ojete',
  'cagada',
  'cagar',
  'cagon',
  'gonorrea',
  'carechimba',
  'chimba',
  'pajero',
  'pajera',
  'bastardo',
  'bastarda',
  'baboso',
  'babosa',
  'naco',
  'petardo',
  'subnormal',
  'retrasado',
  'retrasada',
  // Inglés común
  'fuck',
  'fucker',
  'fucking',
  'shit',
  'bitch',
  'asshole',
  'dick',
  'cock',
  'pussy',
  'whore',
  'slut',
  'bastard',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'motherfucker',
  'stfu',
  'wtf',
];

const BANNED_SET = new Set(BANNED_WORDS);

function normalizeBase(text: string): string {
  return text
    .toLowerCase()
    .replace(/ñ/g, '__enie__')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/__enie__/g, 'ñ');
}

function normalizeLeet(token: string): string {
  return token
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i');
}

function collapseRepeats(token: string): string {
  return token.replace(/(.)\1+/g, '$1');
}

export function containsProfanity(text: string): boolean {
  const normalized = normalizeBase(text);
  // Split into alphanumeric + leet symbol words
  const tokens = normalized.split(/[^a-zñ0-9@$!]+/).filter(Boolean);

  for (const rawToken of tokens) {
    const leet = normalizeLeet(rawToken);
    const collapsed = collapseRepeats(leet);
    if (BANNED_SET.has(rawToken) || BANNED_SET.has(leet) || BANNED_SET.has(collapsed)) {
      return true;
    }
  }

  // Also detect spaced-out single characters like "p u t a" or "m.i.e.r.d.a"
  const compactSpaced = normalized.replace(/(?<=\b[a-zñ0-9@$!])[\s._-]+(?=[a-zñ0-9@$!]\b)/g, '');
  if (compactSpaced !== normalized) {
    const compactTokens = compactSpaced.split(/[^a-zñ0-9@$!]+/).filter(Boolean);
    for (const rawToken of compactTokens) {
      const leet = normalizeLeet(rawToken);
      const collapsed = collapseRepeats(leet);
      if (BANNED_SET.has(rawToken) || BANNED_SET.has(leet) || BANNED_SET.has(collapsed)) {
        return true;
      }
    }
  }

  return false;
}
