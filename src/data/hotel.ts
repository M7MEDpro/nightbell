import type { Fact, Kind, KindId } from './types.ts'

export const KINDS: Kind[] = [
  { id: 'snug', name: 'Snug', line: 'Under the eaves', about: 'A small double at the top of the house, with a reading lamp and the sound of the sea.', price: 96, weekend: 112, sleeps: 2, dogs: false, rooms: [12, 14] },
  { id: 'garden', name: 'Garden double', line: 'Ground floor, own door out', about: 'Opens straight onto the garden and the path to the beach. The easiest room with a dog.', price: 118, weekend: 134, sleeps: 2, dogs: true, rooms: [1, 2, 3] },
  { id: 'twin', name: 'Twin', line: 'Two beds, morning sun', about: 'Two full-size single beds and a balcony that gets the sun until noon.', price: 124, weekend: 140, sleeps: 2, dogs: false, rooms: [4, 5] },
  { id: 'sea', name: 'Sea double', line: 'Balcony over the bay', about: 'A writing desk at the window and the whole bay outside it. Dogs are welcome here too.', price: 158, weekend: 178, sleeps: 2, dogs: true, rooms: [7, 8, 9] },
  { id: 'blue', name: 'The Blue Room', line: 'The largest, with a king bed', about: 'The old drawing room, with its first plaster ceiling and a bath under the window.', price: 176, weekend: 198, sleeps: 2, dogs: false, rooms: [6] },
  { id: 'family', name: 'Family room', line: 'A king bed and two singles', about: 'Space for four, a table to draw at, and blackout curtains that work.', price: 189, weekend: 212, sleeps: 4, dogs: false, rooms: [10, 11] },
]
export const kindOf = (id: KindId) => KINDS.find((k) => k.id === id)!
export const DOG = 12

/** What the assistant knows. The team edits this list, and nothing else is ever said as a fact. */
export const FACTS: Fact[] = [
  { id: 'check-in', question: 'What time is check-in?', answer: 'Your room is ready from 3 pm. Come earlier if you like and leave your bags with us.' },
  { id: 'check-out', question: 'What time is check-out?', answer: 'Check-out is by 11 am.' },
  { id: 'late', question: 'Can we arrive late at night?', answer: 'You can arrive at any hour. After 10 pm the front door opens with a code, and we send it to you on the afternoon you arrive.' },
  { id: 'breakfast', question: 'Is breakfast included?', answer: 'Breakfast is included with every room. It is served from 7.30 to 10 am, and there are vegan and gluten-free plates.' },
  { id: 'dinner', question: 'Do you serve dinner?', answer: 'The kitchen is open for dinner from Wednesday to Sunday, 6 to 9 pm. It helps to book a table when you arrive.' },
  { id: 'parking', question: 'Is there parking?', answer: 'Parking is free, behind the house, and there is a space for every room.' },
  { id: 'dogs', question: 'Can we bring a dog?', answer: 'Dogs are welcome in the Garden doubles and the Sea doubles, for £12 a night. There are towels for sandy paws by the back door.' },
  { id: 'beach', question: 'How far is the beach?', answer: 'Four minutes on foot, over the dunes from the garden gate.' },
  { id: 'train', question: 'How do we get there by train?', answer: 'The nearest station is ten minutes away by taxi. Tell us your train and we will have one waiting.' },
  { id: 'wifi', question: 'Is there wifi?', answer: 'There is free wifi, and it reaches every room.' },
  { id: 'children', question: 'Are children welcome?', answer: 'Children are very welcome. Under-twos stay free, and we have two cots and three high chairs.' },
  { id: 'cancel', question: 'What if we need to cancel?', answer: 'Cancelling is free until 2 pm the day before you arrive. You can do it here, with your booking reference.' },
  { id: 'pay', question: 'How do we pay?', answer: 'You pay when you leave, by card or cash. We take no deposit.' },
  { id: 'access', question: 'Is there step-free access?', answer: 'The Garden doubles are step-free from the car park, and room 1 has a level shower with a seat. There is no lift to the upper floors.' },
]
