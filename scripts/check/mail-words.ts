export const plain = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|-]/g, '\\$&');

/** The one text on a mail domain that may be given out (the user's choice, 2026-12-15, issue #318). */
export const OFFICE_WEB = 'www.lifethings.in';

/** Finds these mail addresses, and their domains wherever they stand. Only `web`, whole and with nothing joined to it
    on either side, is let through: a mail address, another subdomain, the bare domain or a link is found. */
export const mailWords = (addresses: string[], web = OFFICE_WEB): RegExp => {
  const alone = `(?<![\\w.@%+/-])${plain(web)}(?![\\w@%+:/-]|\\.\\w)`;
  const domains = new Set(addresses.map((one) => one.split('@')[1]!));
  const words = [
    ...addresses.map(plain),
    ...[...domains].map((one) =>
      web.endsWith(`.${one}`)
        ? `(?<!(?=${alone})${plain(web.slice(0, -one.length))})${plain(one)}`
        : plain(one),
    ),
  ];
  return new RegExp(words.join('|') || '$^', 'gi');
};
