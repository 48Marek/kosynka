// Малює сорочки карт, візерунки столу та іконки. Потрібен пакет sharp; запускати лише при зміні графіки.
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
const turn = (n, f, o = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n + o})">${f}</g>`).join('');
const ring = (n, r, rx, ry, fill, o = 0) => turn(n, `<ellipse cy="${-r}" rx="${rx}" ry="${ry}" fill="${fill}"/>`, o);
const card = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 146"><defs><clipPath id="c"><rect width="100" height="146" rx="12"/></clipPath></defs><g clip-path="url(#c)"><rect width="100" height="146" fill="${bg}"/>${body}</g></svg>`;
const frame = (c, extra = '') => `<rect x="5.5" y="5.5" width="89" height="135" rx="7.5" fill="none" stroke="${c}" stroke-width="3" ${extra}/>`;

const wheel = x => `<g transform="translate(${x} 100)"><circle r="17.5" fill="#0c2e3a" fill-opacity=".35" stroke="#fff" stroke-width="3.2"/><g stroke="#fff" stroke-width=".7" opacity=".75">${turn(6, '<path d="M0-17V17"/>', 0)}</g><circle r="2.4" fill="#fff"/></g>`;
const shose = card('#ff8a5c', `
<circle cx="66" cy="40" r="15" fill="#ffe14d"/>
<path d="M0 72 22 44 38 60 58 36 78 58 100 42V146H0z" fill="#1f7a86"/>
<path d="M0 86Q28 62 54 78T100 70V146H0z" fill="#125663"/>
<rect y="116" width="100" height="30" fill="#0c2e3a"/><path d="M4 128H96" stroke="#ffe14d" stroke-width="2.6" stroke-dasharray="11 7"/>
${wheel(27)}${wheel(73)}
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M27 100 40 77M27 100H46" stroke="#ff3d5a" stroke-width="3"/>
<path d="M46 100 38 73M40 78H64M46 100 65 83" stroke="#ff3d5a" stroke-width="4.4"/>
<path d="M63 74 66 85 73 100" stroke="#ff3d5a" stroke-width="3.6"/>
<path d="M32 71.5H44M63 73H70Q77 73 76 79T68 84" stroke="#0c1a20" stroke-width="3.6"/>
<circle cx="46" cy="100" r="5.4" stroke="#ffe14d" stroke-width="2.6"/><path d="M46 100 51 109M48 109.500H55" stroke="#0c1a20" stroke-width="2.600"/></g>
${frame('#fff')}`);

const star = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe9b0"/>`;
const win = (x, y) => `<path d="M${x} ${y}v-5a2.5 2.5 0 0 1 5 0v5z" fill="#ffc83d"/>`;
const lviv = card('#1c2556', `
${[[20, 24, 1.6], [34, 40, 1.2], [80, 50, 1.5], [16, 58, 1.2], [87, 72, 1.2], [66, 18, 1.2]].map(p => star(...p)).join('')}
<circle cx="77" cy="28" r="9" fill="#ffe9b0"/><circle cx="73" cy="25" r="8" fill="#1c2556"/>
<path d="M50 34V20" stroke="#fff" stroke-width="1.6"/><path d="M50 19h13v4H50z" fill="#4aa3ff"/><path d="M50 23h13v4H50z" fill="#ffd62e"/>
<rect x="37" y="46" width="26" height="100" fill="#f0d9b5"/><path d="M35 46h30v-5H35z" fill="#d9b98a"/><path d="M41 41v-7h18v7z" fill="#f0d9b5"/>
<path d="M35 74h30v4H35z" fill="#d9b98a"/><circle cx="50" cy="60" r="8.500" fill="#fff" stroke="#8a4b2d" stroke-width="2"/><path d="M50 60v-5M50 60h4" stroke="#1c2556" stroke-width="1.800" stroke-linecap="round"/>
${win(47.5, 92)}
<path d="M0 104 18 84 36 104V146H0z" fill="#c8452f"/><path d="M4 104H32V146H4z" fill="#f6a96b"/>${win(9, 120)}${win(21, 120)}
<path d="M64 98 82 78 100 98V146H64z" fill="#2d8f8a"/><path d="M68 98H100V146H68z" fill="#f7d774"/>${win(73, 114)}${win(85, 114)}
<path d="M30 114 50 97 70 114V146H30z" fill="#e06a3a"/><path d="M34 114H66V146H34z" fill="#fbe3c0"/>${win(40, 130)}${win(54, 130)}
${frame('#ffd62e')}`);

const guitar = card('#d98a35', `
${[14, 30, 72, 88].map((x, i) => `<path d="M${x} 0Q${x + (i % 2 ? 5 : -5)} 73 ${x} 146" fill="none" stroke="#b96f22" stroke-width="2.500"/>`).join('')}
<path d="M34 0H66V44H34z" fill="#3a1d12"/>${[14, 28].map(y => `<path d="M34 ${y}H66" stroke="#e8dcc0" stroke-width="1.800"/>`).join('')}
<g transform="translate(50 68)"><circle r="33" fill="#3a1d12"/><circle r="29.500" fill="none" stroke="#f4e3bd" stroke-width="3" stroke-dasharray="3.860 3.860"/><circle r="25" fill="#c8322b"/><circle r="22" fill="#1a0d08"/></g>
<rect x="22" y="116" width="56" height="13" rx="4" fill="#3a1d12"/><rect x="30" y="118" width="40" height="3" fill="#f4e3bd"/>
<g stroke="#fff6dd">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${37.500 + i * 5} 0V124" stroke-width="${1.900 - i * .2}"/><circle cx="${37.500 + i * 5}" cy="125" r="1" fill="#fff6dd"/>`).join('')}</g>
${frame('#3a1d12')}`);

const rose = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${ring(5, 13, 3.6, 8, '#3f8f4f', 18)}${ring(6, 7, 5, 6, '#d9213f')}${ring(5, 4, 3.4, 4, '#f4657a', 20)}<circle r="2.6" fill="#ffd24a"/></g>`;
const hustka = card('#17131a', `${rose(50, 73, 1.7)}${[[24, 25], [76, 25], [24, 121], [76, 121]].map(p => rose(...p, .85)).join('')}
${[[50, 27], [50, 119], [19, 73], [81, 73]].map(([x, y]) => `<g transform="translate(${x} ${y})">${ring(4, 3, 1.8, 3, '#ffd24a', 45)}</g>`).join('')}${frame('#d9213f')}`);

const cog = `<g fill="none" stroke="S"><circle r="17" stroke-width="3" /><circle r="20" stroke-width="4" stroke-dasharray="3.140 3.140"/>${turn(5, '<path d="M0-5V-16" stroke-width="4"/>')}<circle r="5" stroke-width="3"/></g>`;
const motif = {
  shose: [cog, '#0b434f'],
  lviv: [`<path d="M-16 20V-2L0-20 16-2V20zM-5 20V8a5 5 0 0 1 10 0V20" fill="none" stroke="S" stroke-width="3"/>`, '#1c2660'],
  guitar: [`<path d="M-6 16a6 5 0 1 1-2-7V-16L14-20V10a6 5 0 1 1-3-5V-11L-4-8V13" fill="S"/>`, '#43200f'],
  hustka: [`${ring(5, 13, 3.6, 8, 'S', 18)}${ring(6, 7, 5, 6, 'S')}`, '#6d1022'],
};
const backs = { shose, lviv, guitar, hustka };
for (const [k, svg] of Object.entries(backs)) {
  writeFileSync(`public/back-${k}.svg`, svg);
  const [m, c] = motif[k];
  writeFileSync(`public/table-${k}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${[[50, 50, 1.3, -10], [150, 150, 1.3, 12], [150, 50, .7, 8], [50, 150, .7, -8]]
    .map(([x, y, s, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${m.replaceAll('"S"', `"${c}"`)}</g>`).join('')}</svg>`);
}
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0f5060"/>
<g transform="translate(60 92) rotate(-10 110 160) scale(2.35)">${shose.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
<g transform="translate(262 120) rotate(10 100 140)"><rect width="195" height="285" rx="24" fill="#fffdf8"/>
<path transform="translate(97 150) scale(.95)" d="M0-95C-20-55-80-25-80 22c0 40 48 52 68 22-2 25-10 38-24 48h72C22 82 14 69 12 44c20 30 68 18 68-22C80-25 20-55 0-95z" fill="#0c1a20"/></g></svg>`;
for (const s of [180, 192, 512]) await sharp(Buffer.from(icon)).resize(s).png().toFile(`public/icon-${s}.png`);
