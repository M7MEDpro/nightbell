-- Made by scripts/seed.mjs. Change src/data/hotel.ts and run it again.
insert into kinds (id, name, price, weekend, sleeps, dogs) values
  ('snug', 'Snug', 96, 112, 2, false),
  ('garden', 'Garden double', 118, 134, 2, true),
  ('twin', 'Twin', 124, 140, 2, false),
  ('sea', 'Sea double', 158, 178, 2, true),
  ('blue', 'The Blue Room', 176, 198, 2, false),
  ('family', 'Family room', 189, 212, 4, false);
insert into rooms (number, kind) values (12, 'snug'), (14, 'snug'), (1, 'garden'), (2, 'garden'), (3, 'garden'), (4, 'twin'), (5, 'twin'), (7, 'sea'), (8, 'sea'), (9, 'sea'), (6, 'blue'), (10, 'family'), (11, 'family');
insert into facts (id, question, answer) values
  ('check-in', 'What time is check-in?', 'Your room is ready from 3 pm. Come earlier if you like and leave your bags with us.'),
  ('check-out', 'What time is check-out?', 'Check-out is by 11 am.'),
  ('late', 'Can we arrive late at night?', 'You can arrive at any hour. After 10 pm the front door opens with a code, and we send it to you on the afternoon you arrive.'),
  ('breakfast', 'Is breakfast included?', 'Breakfast is included with every room. It is served from 7.30 to 10 am, and there are vegan and gluten-free plates.'),
  ('dinner', 'Do you serve dinner?', 'The kitchen is open for dinner from Wednesday to Sunday, 6 to 9 pm. It helps to book a table when you arrive.'),
  ('parking', 'Is there parking?', 'Parking is free, behind the house, and there is a space for every room.'),
  ('dogs', 'Can we bring a dog?', 'Dogs are welcome in the Garden doubles and the Sea doubles, for £12 a night. There are towels for sandy paws by the back door.'),
  ('beach', 'How far is the beach?', 'Four minutes on foot, over the dunes from the garden gate.'),
  ('train', 'How do we get there by train?', 'The nearest station is ten minutes away by taxi. Tell us your train and we will have one waiting.'),
  ('wifi', 'Is there wifi?', 'There is free wifi, and it reaches every room.'),
  ('children', 'Are children welcome?', 'Children are very welcome. Under-twos stay free, and we have two cots and three high chairs.'),
  ('cancel', 'What if we need to cancel?', 'Cancelling is free until 2 pm the day before you arrive. You can do it here, with your booking reference.'),
  ('pay', 'How do we pay?', 'You pay when you leave, by card or cash. We take no deposit.'),
  ('access', 'Is there step-free access?', 'The Garden doubles are step-free from the car park, and room 1 has a level shower with a seat. There is no lift to the upper floors.');
