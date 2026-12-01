import { languages, productName, tr, isLanguage } from './locale.js';

const compact = (value) => value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').normalize('NFC').replace(/[\s·&’'.!?？。！,-]/gu, '');
const origin = /원산지|산지|어디\s*(?:산(?:이|인|이에|인가|입|을|[?？\s]|$)|에서\s*(?:온|오나요|왔|가져))|어느\s*나라|국내산|수입산|\borigins?\b|\bsourced?\b|\bwhere\b.*\b(?:from|grown|raised|come|source)|産地|原産|どこ産|产地|原产|哪里.*(?:来|产)/iu;
const ingredients = /재료|성분|원료|뭐(?:가|뭐)?\s*들어|(?:들어가|들어있|들어\s*있|들었)(?:나요|니|어요|는지|습니까|나|어|죠|는\s*거|을까)|\bingredients?\b|\bmade (?:of|with|from)\b|\bcontains?\b|\b(?:does|is)\b.*\b(?:have|in (?:the|this))\b|原材料|材料|成分|入って|配料|原料|含有|里面有/iu;
const allergy = /알레르|알러지|교차\s*(?:접촉|오염)|\ballerg|cross[- ](?:contact|contamination)|アレルギ|交差(?:接触|汚染)|过敏|交叉(?:接触|污染)/iu;
const aliases = (p) => [p.name, p.en, ...(p.aliases || []), ...languages.map(({ id }) => productName(p, id))].filter(Boolean).map((name) => compact(name.replace(/라떼/g, '라테')));

// A category nickname can identify a menu item only when one offering matches.
// An explicitly different name (for example, 치킨 샌드위치) must not inherit its origin.
const shortNames = ['샌드위치', '토스트', '아메리카노', '브라우니', '스콘', '아이스티', 'sandwich', 'toast', 'brownie', 'scone', 'サンド', 'トースト', '三明治', '吐司'];
function shortReference(text, products, exact = false) {
  const value = text.trim().toLowerCase().replace(/^(?:(?:혹시|이|그|저)\s+|(?:the|this)\s+)*/iu, '');
  const short = shortNames.find((word) => exact ? value === word : value.startsWith(word) && !/^[a-z]/i.test(value.slice(word.length, word.length + 1)));
  if (!short) return [];
  return products.filter((p) => aliases(p).some((alias) => alias.includes(compact(short))));
}

function mentionedProducts(text, products) {
  const query = compact(text.replace(/라떼/g, '라테'));
  const matches = [];
  for (const product of products) {
    for (const alias of new Set(aliases(product))) {
      let start = query.indexOf(alias);
      while (start >= 0) {
        matches.push({ product, start, end: start + alias.length });
        start = query.indexOf(alias, start + alias.length);
      }
    }
  }
  const longest = matches.filter((match) => !matches.some((other) => other.start <= match.start && other.end >= match.end && other.end - other.start > match.end - match.start));
  return longest.length ? [...new Set(longest.map(({ product }) => product))] : shortReference(text, products);
}

function questionType(text) {
  if (allergy.test(text)) return 'allergy';
  if (origin.test(text)) return ingredients.test(text) ? 'both' : 'origin';
  return ingredients.test(text) ? 'ingredients' : null;
}

export function menuQuestion(text, products, followup) {
  const type = questionType(text);
  if (type) return {
    type, products: mentionedProducts(text, products),
    alsoOrders: /담아|주문(?:해|할|도)|추가해|넣어\s*줘|\badd\b|\bplace my order\b|注文して|加入|下单/iu.test(text),
  };
  if (!['origin', 'ingredients', 'both'].includes(followup)) return null;
  const query = compact(text.trim().replace(/(?:이요|요|です|ですか|请)[.!?？。！]*$/u, '').replace(/라떼/g, '라테'));
  const exact = products.filter((p) => aliases(p).includes(query));
  const choices = exact.length ? exact : shortReference(query, products, true);
  return choices.length ? { type: followup, products: choices } : null;
}

export function informationReply(question, language, demo = false) {
  if (!isLanguage(language)) language = 'ko';
  const t = (key, values) => tr(language, key, values);
  const reply = (answer, pending = null) => ({ reply: question.alsoOrders ? answer + ' ' + t('infoOrderSeparately') : answer, pending });
  if (question.type === 'allergy') return reply(t('infoAllergy'));
  if (question.products.length !== 1) return reply(t('infoWhich'), question.type);
  const [product] = question.products;
  const records = product.information || {};
  const fields = question.type === 'both' ? ['origin', 'ingredients'] : [question.type];
  const parts = [productName(product, language) + '.'];
  if (demo) parts.push(t('infoExample'));
  for (const field of fields) {
    const key = field === 'origin' ? 'originLabel' : 'ingredientsLabel';
    const source = records[language]?.[field] ? language : Object.keys(records).find((id) => records[id]?.[field]);
    parts.push(source ? t('infoValue', { field: t(key), value: records[source][field] }) : t('infoMissing', { field: t(key) }));
    if (source && language !== source) parts.push(t('infoOriginal', { language: languages.find((l) => l.id === source).label }));
  }
  return reply(parts.join(' '));
}
