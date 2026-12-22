const FIRST = ['Zenek', 'Bogdan', 'Mietek', 'Czesiek', 'Zdzich', 'Gienek', 'Rysiek', 'Wiesiek', 'Heniek', 'Stefan', 'Zbyszek', 'Kazik', 'Leszek', 'Edek', 'Grażyna', 'Halina',
  'Bożena', 'Jadzia', 'Krysia', 'Danusia', 'Lucyna', 'Wanda', 'Irenka', 'Tereska', 'Stasia', 'Marysia', 'Zosia', 'Bronia', 'Fela', 'Genia'];
const FAMILY = ['Kluska', 'Galareta', 'Pierożek', 'Kompot', 'Ogórek', 'Budyń', 'Kisiel', 'Pączek', 'Naleśnik', 'Kopytko', 'Racuch', 'Bigos', 'Żurek', 'Kapusta', 'Rzodkiewka', 'Knedel',
  'Pyza', 'Kaszanka', 'Sernik', 'Makowiec', 'Twaróg', 'Chrzan', 'Burak', 'Śledź', 'Gołąbek', 'Placek', 'Oscypek', 'Krówka', 'Pulpet', 'Kotlet', 'Zapiekanka', 'Drożdżówka',
  'Rolada', 'Szarlotka', 'Fasolka', 'Pasztet', 'Kefir', 'Musztarda', 'Precel', 'Obwarzanek', 'Bułka', 'Mizeria', 'Gzik', 'Zacierka', 'Leniwy', 'Barszcz', 'Uszko', 'Piernik'];

const roman = n => { let s = ''; for (const [v, t] of [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += t; n -= v; } return s; };
/** `take()` gives the next free number, `nth(name)` how many bore the name so far: the second Fela Żurek is Fela Żurek II.
 *  Children carry the surname and colour of their (first) parent. */
export const names = (take, nth) => (rnd, parent) => {
  const id = take(), family = parent ? parent.family : id;
  const name = `${rnd.pick(FIRST)} ${FAMILY[(family - 1) % FAMILY.length]}`, n = nth(name);
  return { id, family, name: n > 1 ? `${name} ${roman(n)}` : name };
};
