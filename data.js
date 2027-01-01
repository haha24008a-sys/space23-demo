// Space 23 content. The only file to edit for shop facts, menu and events.
const CONFIG = {
  // Empty = demo mode. Put the cafe's WhatsApp number here (e.g. '6591234567') and
  // pre-orders open as a WhatsApp message to the cafe.
  whatsapp: '',
  address: '393 Jalan Besar, Singapore 209005',
  mrt: 'Bendemeer MRT, 9 min walk',
  instagram: 'https://instagram.com/space23sg',
  maps: 'https://www.google.com/maps/search/?api=1&query=Space+23+393+Jalan+Besar+Singapore+209005',
  grab: '', // paste the cafe's own GrabFood link; the button stays hidden until then
  rating: { stars: 4.8, count: 624, asOf: 'December 2026' },
};

// price: number, or null = "ask in store". from: true = "from $x". asOf = where/when the price was public.
// parts: only what has been said publicly, not a full ingredient list. more: extra photos. opts: [label, price] choices.
const CATS = [
  { id: 'brunch', name: 'Brunch', mood: 'Wake up slowly.' },
  { id: 'mains', name: 'Mains', mood: 'For the properly hungry.' },
  { id: 'sweet', name: 'Sweet', mood: 'Go on, then.' },
  { id: 'pastry', name: 'Bakes', mood: 'One for now, one for the bag.' },
  { id: 'fried', name: 'Fries', mood: 'You could share.' },
  { id: 'drinks', name: 'Drinks', mood: 'Coffee first.' },
];
const MENU = [
  { id: 'big-breakfast', cat: 'brunch', name: 'Big breakfast', price: 32, desc: 'Sausages, soft scrambled eggs, roasted mushroom, shokupan and salad.', img: 'big-breakfast', asOf: 'Google 2026', parts: ['Sausages', 'Soft scrambled eggs', 'Roasted mushroom', 'Shokupan', 'Salad'] },
  { id: 'mushroom-toast', cat: 'brunch', name: 'Mushroom toast', price: 25, desc: 'Mushrooms and scrambled eggs on toast, with salad.', img: 'mushroom-toast', asOf: 'Google 2026', parts: ['Mushrooms', 'Scrambled eggs', 'Toast', 'Salad'] },
  { id: 'chicken-sando', cat: 'brunch', name: 'Chicken scrambled sando', price: 28.5, desc: 'Chicken and scrambled eggs.', img: null, asOf: 'Google 2026', parts: ['Chicken', 'Scrambled eggs'] },
  { id: 'crab-scrambled', cat: 'brunch', name: 'Crab scrambled', price: 22, desc: 'Crab claw meat, soft scrambled eggs, tobiko and furikake on house-baked shokupan.', img: 'crab-scrambled', asOf: 'FZINE 2025', parts: ['Crab claw meat', 'Soft scrambled eggs', 'Tobiko', 'Furikake', 'House-baked shokupan'] },
  { id: 'croissant-egg', cat: 'brunch', name: 'Croissant with scrambled eggs', price: 12, desc: 'Butter croissant, soft scrambled eggs, side salad.', img: 'croissant-egg', asOf: 'Daniel Food Diary 2025', parts: ['Butter croissant', 'Soft scrambled eggs', 'Side salad'] },
  { id: 'mentaiko-donburi', cat: 'mains', name: 'Salmon mentaiko donburi', price: 21, from: true, desc: 'Torched salmon with mentaiko mayo, short-grain rice, miso corn and tamago.', img: 'mentaiko-donburi', asOf: 'Eatbook 2026', parts: ['Torched salmon', 'Mentaiko mayo', 'Short-grain rice', 'Miso corn', 'Tamago'] },
  { id: 'salmon-soba', cat: 'mains', name: 'Salmon soba', price: 21, desc: 'Miso salmon, pickled shimeji, pickled cucumber and nori.', img: 'salmon-soba', asOf: 'HungryGoWhere 2026', parts: ['Miso salmon', 'Soba', 'Pickled shimeji', 'Pickled cucumber', 'Nori'], more: ['soba-hands'] },
  { id: 'blueberry-pancakes', cat: 'sweet', name: 'Blueberry pancakes', price: 21, desc: 'Thick, made to order, with lemon chantilly, organic maple syrup and butter.', img: 'blueberry-pancakes', asOf: 'HungryGoWhere 2026', pancake: true, parts: ['Blueberries', 'Lemon chantilly', 'Organic maple syrup', 'Butter'], more: ['blueberries', 'pancakes-cut'] },
  { id: 'french-toast', cat: 'sweet', name: 'Shokupan French toast', price: 16, desc: 'House-baked shokupan with blueberries.', img: 'french-toast', asOf: 'Daniel Food Diary 2025', parts: ['House-baked shokupan', 'Blueberries'] },
  { id: 'lemon-drizzle', cat: 'pastry', name: 'Lemon drizzle cake', price: 7.5, from: true, desc: 'Baked in-house. A bestseller.', img: 'lemon-drizzle', more: ['lemon-table'], asOf: 'Eatbook 2026', parts: ['Lemon'] },
  { id: 'brownie', cat: 'pastry', name: '70% Valrhona brownie', price: 7, desc: 'Dark chocolate and sea salt.', img: 'brownie', more: ['brownie-table'], asOf: 'Daniel Food Diary 2025', parts: ['70% Valrhona dark chocolate', 'Sea salt'] },
  { id: 'banana-bread', cat: 'pastry', name: 'Banana bread', price: 6, desc: 'A thick slice.', img: 'banana-bread', asOf: 'FZINE 2025', parts: ['Banana'] },
  { id: 'madeleines', cat: 'pastry', name: 'Madeleine', price: 3.5, desc: 'Bourbon maple rum, or orange and tea.', img: 'madeleines', asOf: 'Daniel Food Diary 2025', opts: [['Bourbon maple rum', 3.5], ['Orange and tea', 3.5]] },
  { id: 'croissant', cat: 'pastry', name: 'Butter croissant', price: null, desc: 'Laminated and glossy.', img: 'croissant', asOf: null, parts: ['Butter'] },
  { id: 'ham-cheese', cat: 'pastry', name: 'Ham and cheese croissant', price: null, desc: 'Ham and melted cheese in a laminated croissant.', img: 'ham-cheese-croissant', asOf: null, parts: ['Ham', 'Cheese', 'Laminated croissant'] },
  { id: 'curly-fries', cat: 'fried', name: "Chef's guilty pleasure", price: null, desc: 'Curly fries, burger sauce, pickle relish and dill pickle.', img: 'curly-fries', asOf: null, parts: ['Curly fries', 'Burger sauce', 'Pickle relish', 'Dill pickle'] },
  { id: 'black', cat: 'drinks', name: 'Black coffee', price: 5, desc: 'Hot $5, iced $6.', img: 'black-coffee', asOf: 'Daniel Food Diary 2025', parts: ['Coffee'], opts: [['Hot', 5], ['Iced', 6]] },
  { id: 'white', cat: 'drinks', name: 'White coffee', price: 6, desc: 'Hot $6, iced $7.', img: 'latte-table', asOf: 'Daniel Food Diary 2025', parts: ['Coffee', 'Milk'], opts: [['Hot', 6], ['Iced', 7]] },
  { id: 'piccolo', cat: 'drinks', name: 'Piccolo', price: 5.5, desc: 'Short and strong, with a little milk.', img: null, asOf: 'Eatbook 2026', parts: ['Coffee', 'Milk'] },
  { id: 'iced-matcha', cat: 'drinks', name: 'Iced matcha latte', price: 8.5, from: true, desc: 'Matcha and milk over ice.', img: 'iced-matcha', asOf: 'Eatbook 2026', parts: ['Matcha', 'Milk', 'Ice'] },
  { id: 'espresso-tonic', cat: 'drinks', name: 'Espresso tonic', price: 8, desc: 'Espresso over tonic and ice.', img: null, asOf: 'Daniel Food Diary 2025', parts: ['Espresso', 'Tonic', 'Ice'] },
];

// Everything below is what the owner changes from the dashboard.
const DEFAULTS = {
  // index = day of week, 0 = Sunday. null = closed.
  hours: [['09:00', '18:00'], null, ['10:00', '17:00'], ['10:00', '17:00'], ['10:00', '17:00'], ['10:00', '17:00'], ['09:00', '18:00']],
  special: [{ date: '2027-01-01', label: "New Year's Day", hours: ['09:00', '18:00'] }],
  soldOut: [],
  pancakeWait: 30,
  otherWait: 15, // minutes the kitchen needs for everything else, for the cafe to confirm
  notice: '',
  events: [
    { id: 'dopa', title: 'DOPA gelato Christmas pop-up', when: 'December 2026', past: true, desc: 'The nut-based gelateria served at Space 23 over Christmas.' },
    { id: 'birkenstock', title: 'Birkenstock collaboration', when: '2025', past: true, desc: 'A collaboration at the cafe.' },
  ],
  orders: [],
};
