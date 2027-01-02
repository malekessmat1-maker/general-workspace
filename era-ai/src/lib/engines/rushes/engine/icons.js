// Icons the kit can draw: plain strokes on a 24 by 24 grid, so each one can draw itself on (a stroke takes
// `progress` from 0 to 1) and takes the colour of the video's look. Each is a list of paths; no fills.
export const ICONS = {
  check: ['M4.5 12.5l5 5L19.5 7'],
  cross: ['M6 6l12 12', 'M18 6L6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  'arrow-right': ['M4.5 12h15', 'M13.5 6l6 6-6 6'],
  'arrow-left': ['M19.5 12h-15', 'M10.5 6l-6 6 6 6'],
  'arrow-up': ['M12 19.5v-15', 'M6 10.5l6-6 6 6'],
  'arrow-down': ['M12 4.5v15', 'M6 13.5l6 6 6-6'],
  'trend-up': ['M3.5 17l6-6 4 4 7-8', 'M15 7h5.5v5.5'],
  'trend-down': ['M3.5 7l6 6 4-4 7 8', 'M15 17h5.5v-5.5'],
  star: ['M12 3.5l2.7 5.4 6 .9-4.35 4.2 1.05 5.95L12 17.1 6.6 19.95l1.05-5.95L3.3 9.8l6-.9z'],
  heart: ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'],
  dollar: ['M12 3.5v17', 'M16.5 7.5c-.6-1.4-2.3-2.2-4.5-2.2-2.6 0-4.5 1.2-4.5 3.2 0 4.4 9.2 2 9.2 6.6 0 2-2 3.3-4.7 3.3-2.4 0-4.3-.9-5-2.5'],
  clock: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M12 7.5V12l3.2 2'],
  bulb: ['M9 17.5h6', 'M10 20.5h4', 'M8.6 14.5A6 6 0 1 1 15.4 14.5c-.6.6-.9 1.3-.9 2.1v.9h-5v-.9c0-.8-.3-1.5-.9-2.1z'],
  rocket: ['M12 15.5l-3.5-3.5c1-4.2 3.6-7.3 8.2-8.4l3.7-.1-.1 3.7c-1.1 4.6-4.2 7.200-8.300 8.300z', 'M8.5 12l-4 .7 2.6-3.200 2.700-.2', 'M12 15.500l-.7 4 3.200-2.600.2-2.700', 'M15.300 8.700h.01', 'M6.500 17.500l-2 2'],
  warning: ['M12 4L3 19.500h18z', 'M12 10v4.500', 'M12 17.200v.1'],
  lock: ['M6.500 11h11v9h-11z', 'M8.500 11V8a3.500 3.500 0 0 1 7 0v3', 'M12 14.500v2'],
  phone: ['M8 3.500h8a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z', 'M11 17.500h2'],
  play: ['M8 5.500v13l10.500-6.500z'],
  search: ['M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13z', 'M15.500 15.500l5 5'],
  fire: ['M12 20.500c3.600 0 6-2.400 6-5.800 0-3-2-4.400-2.600-7.200-2 .8-3 2.600-3 4.400-1.200-.8-1.600-2.600-1.200-4.400C8.600 9 6 11.400 6 14.700c0 3.400 2.400 5.800 6 5.800z'],
  'thumb-up': ['M7.500 10.500v9', 'M7.500 10.500l3.500-7c1.400 0 2.500 1.100 2.500 2.500v3h4.200a2 2 0 0 1 2 2.400l-1.100 6a2 2 0 0 1-2 1.600H7.500', 'M4 10.500h3.500v9H4z'],
  target: ['M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17z', 'M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9z', 'M12 12.500a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z'],
  user: ['M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.500 20.500c.6-3.600 3.600-6 7.500-6s6.900 2.400 7.500 6'],
  users: ['M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', 'M2.500 20c.5-3.200 3.100-5.500 6.500-5.500s6 2.300 6.500 5.500', 'M15.500 4.300a3.500 3.500 0 0 1 0 6.400', 'M17.500 14.800c2.200.6 3.700 2.500 4 5.200'],
  cart: ['M3 4.500h2.500l2.200 10.500h10.200l1.800-7.500H7', 'M9.500 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M16.500 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'],
  home: ['M4 11.500L12 4.500l8 7', 'M6.500 10v9.500h11V10', 'M10 19.500v-5h4v5'],
  gear: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M12 3.500v2.200M12 18.300v2.200M3.500 12h2.200M18.300 12h2.200M6 6l1.600 1.600M16.400 16.400L18 18M6 18l1.600-1.600M16.400 7.600L18 6'],
  flag: ['M6 20.500V4', 'M6 5h11.500l-2.500 3.500 2.500 3.500H6'],
  trophy: ['M8 4.500h8v5a4 4 0 0 1-8 0z', 'M8 6H5c0 2.500 1.200 4 3.300 4.300', 'M16 6h3c0 2.500-1.200 4-3.300 4.300', 'M12 13.500v3.500', 'M8.500 20h7', 'M9.500 17h5'],
  bolt: ['M13 3.500L5.500 13.500H11l-1 7L17.500 10.500H12z'],
  eye: ['M2.500 12s3.500-6.500 9.500-6.500 9.500 6.500 9.500 6.500-3.500 6.500-9.500 6.500S2.500 12 2.500 12z', 'M12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z'],
  chat: ['M4.500 5.500h15v10.500h-8.500l-4 3.500V16H4.500z', 'M8.500 9.500h7', 'M8.500 12.500h4.500'],
  calendar: ['M4.500 6h15v14h-15z', 'M4.500 10h15', 'M8.500 3.500v4', 'M15.500 3.500v4', 'M8.500 14h2', 'M13.500 14h2'],
  pin: ['M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z', 'M12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'],
  gift: ['M4.500 9h15v4h-15z', 'M6 13v7.500h12V13', 'M12 9v11.500', 'M12 9c-1.500-3.500-5.500-4-5.500-1.800C6.500 9 9.500 9 12 9z', 'M12 9c1.500-3.500 5.500-4 5.500-1.800C17.500 9 14.500 9 12 9z'],
  key: ['M8 18.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9z', 'M11.200 10.800L19.500 3.500', 'M16 6.500l2.500 2.500', 'M13.500 8.800l2 2'],
  camera: ['M3.500 8h3.500l1.500-2.500h7L17 8h3.500v11h-17z', 'M12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z'],
  mic: ['M12 14.500a3 3 0 0 0 3-3v-5a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3z', 'M6 11.500a6 6 0 0 0 12 0', 'M12 17.500v3', 'M9 20.500h6'],
  globe: ['M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17z', 'M3.500 12h17', 'M12 3.500c2.500 2.300 3.800 5.200 3.800 8.500s-1.300 6.200-3.800 8.500c-2.500-2.300-3.800-5.200-3.800-8.500S9.500 5.800 12 3.500z'],
  question: ['M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17z', 'M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.500-1.200 1-1.200 2', 'M12 16.500v.1'],
  percent: ['M18.500 5.500l-13 13', 'M7.500 10a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', 'M16.500 19a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'],
  wallet: ['M4 7.500h15.500v11.500H4z', 'M4 7.500l11-3.500v3.500', 'M15 13h4.500', 'M16.500 13v.1'],
  book: ['M4.500 5.500c2.500-1 5-1 7.500.5v13.500c-2.500-1.500-5-1.500-7.500-.5z', 'M19.500 5.500c-2.500-1-5-1-7.500.5v13.500c2.500-1.500 5-1.500 7.500-.5z'],
  link: ['M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1', 'M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1'],
  shield: ['M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z', 'M9 12l2.200 2.200 4-4.400'],
  sparkle: ['M12 3.500l1.800 5.200 5.200 1.800-5.200 1.800L12 17.500l-1.800-5.200L5 10.500l5.200-1.800z', 'M18.500 15.500l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z'],
  bell: ['M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 2h-14z', 'M10 20.500a2 2 0 0 0 4 0'],
  ban: ['M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17z', 'M6 6l12 12'],
  music: ['M9 18V6l10-2v12', 'M6.500 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', 'M16.500 18.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'],
  mail: ['M3.500 6h17v12h-17z', 'M3.500 7l8.500 6.500L20.500 7'],
  download: ['M12 4v11', 'M7.500 11l4.500 4.500 4.500-4.500', 'M5 19.500h14'],
  upload: ['M12 16V5', 'M7.500 9.500L12 5l4.500 4.500', 'M5 19.500h14'],
  chart: ['M4.500 19.500h15', 'M7 19.500v-6', 'M12 19.500V7', 'M17 19.500v-9.500'],
  pen: ['M4.500 19.500l1-4.500L16.500 4l3.500 3.500L9 18.500z', 'M14 6.500l3.500 3.500'],
  video: ['M3.500 7h11.500v10H3.500z', 'M15 10.500l5.500-3v9l-5.500-3'],
};

/** Other words for the same icon: what an AI or a person is likely to write. */
export const ALSO = {
  tick: 'check', done: 'check', yes: 'check', ok: 'check', x: 'cross', no: 'cross', close: 'cross', wrong: 'cross', add: 'plus', arrow: 'arrow-right', right: 'arrow-right', left: 'arrow-left', up: 'arrow-up', down: 'arrow-down',
  growth: 'trend-up', grow: 'trend-up', increase: 'trend-up', rise: 'trend-up', decline: 'trend-down', drop: 'trend-down', decrease: 'trend-down', fall: 'trend-down', favourite: 'star', favorite: 'star', love: 'heart', like: 'thumb-up', thumbs: 'thumb-up', thumbsup: 'thumb-up',
  money: 'dollar', cash: 'dollar', price: 'dollar', revenue: 'dollar', income: 'dollar', dollars: 'dollar', time: 'clock', timer: 'clock', hours: 'clock', deadline: 'clock', idea: 'bulb', lightbulb: 'bulb', tip: 'bulb', insight: 'bulb', launch: 'rocket', startup: 'rocket',
  alert: 'warning', danger: 'warning', caution: 'warning', risk: 'warning', secure: 'lock', security: 'lock', private: 'lock', password: 'key', mobile: 'phone', smartphone: 'phone', find: 'search', magnifier: 'search', hot: 'fire', flame: 'fire', viral: 'fire',
  goal: 'target', aim: 'target', focus: 'target', person: 'user', profile: 'user', people: 'users', team: 'users', audience: 'users', community: 'users', followers: 'users', shop: 'cart', shopping: 'cart', store: 'cart', buy: 'cart', house: 'home', settings: 'gear', tools: 'gear', setup: 'gear',
  win: 'trophy', winner: 'trophy', award: 'trophy', energy: 'bolt', lightning: 'bolt', fast: 'bolt', speed: 'bolt', power: 'bolt', view: 'eye', views: 'eye', watch: 'eye', message: 'chat', comment: 'chat', comments: 'chat', talk: 'chat', date: 'calendar', schedule: 'calendar', location: 'pin', place: 'pin', map: 'pin',
  present: 'gift', bonus: 'gift', free: 'gift', photo: 'camera', microphone: 'mic', audio: 'mic', podcast: 'mic', voice: 'mic', world: 'globe', web: 'globe', internet: 'globe', global: 'globe', website: 'globe', help: 'question', why: 'question', discount: 'percent', sale: 'percent', savings: 'wallet', budget: 'wallet',
  read: 'book', learn: 'book', course: 'book', lesson: 'book', url: 'link', safe: 'shield', protect: 'shield', trust: 'shield', magic: 'sparkle', new: 'sparkle', ai: 'sparkle', notification: 'bell', notifications: 'bell', subscribe: 'bell', stop: 'ban', never: 'ban', forbidden: 'ban', song: 'music', email: 'mail', emails: 'mail', inbox: 'mail', newsletter: 'mail',
  save: 'download', export: 'upload', share: 'upload', stats: 'chart', data: 'chart', analytics: 'chart', numbers: 'chart', write: 'pen', edit: 'pen', writing: 'pen', script: 'pen', film: 'video', record: 'video', youtube: 'play', videos: 'video',
};
export const ICON_NAMES = Object.keys(ICONS);

/** The icon a word names, or '' when there is none. */
export function iconName(name) {
  const k = String(name == null ? '' : name).toLowerCase().trim().replace(/[_\s]+/g, '-').replace(/[^a-z0-9-]/g, '');
  if (!k) return '';
  if (ICONS[k]) return k;
  if (ALSO[k]) return ALSO[k];
  const flat = k.replace(/-/g, '');
  if (ALSO[flat]) return ALSO[flat];
  const one = k.replace(/s$/, '');
  return ICONS[one] ? one : ALSO[one] || '';
}
